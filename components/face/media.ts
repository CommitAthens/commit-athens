"use client";

import { useEffect, useRef } from "react";
import { api, playBlob } from "@/lib/client/api";
import { getBus } from "@/lib/client/store";
import { untag } from "@/components/voice";

export async function loadPhoto(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

export function usePlayback() {
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    let respect = getBus().getState().respectMode;
    const unsubscribe = getBus().subscribe((state) => {
      if (state.respectMode !== respect) active.current?.abort();
      respect = state.respectMode;
    });
    return () => {
      unsubscribe();
      active.current?.abort();
    };
  }, []);
  return {
    stop: () => active.current?.abort(),
    begin: () => {
      active.current?.abort();
      active.current = new AbortController();
      return active.current.signal;
    },
  };
}

export async function playAudio(blob: Blob, signal: AbortSignal) {
  if (signal.aborted) return;
  const playback = playBlob(blob);
  signal.addEventListener("abort", playback.stop, { once: true });
  await playback;
  signal.removeEventListener("abort", playback.stop);
}

export async function say(text: string, pitch: number, signal: AbortSignal) {
  if (signal.aborted) return;
  if (!("speechSynthesis" in window)) throw new Error("Speech playback is unavailable in this browser.");
  const speech = window.speechSynthesis;
  const line = new SpeechSynthesisUtterance(untag(text));
  line.lang = "en";
  line.pitch = pitch;
  await new Promise<void>((resolve, reject) => {
    const stop = () => {
      speech.cancel();
      resolve();
    };
    const finish = () => signal.removeEventListener("abort", stop);
    signal.addEventListener("abort", stop, { once: true });
    line.onend = () => { finish(); resolve(); };
    line.onerror = ({ error }) => {
      finish();
      if (signal.aborted || error === "interrupted" || error === "canceled") resolve();
      else reject(new Error("Speech could not play. Try the playback button."));
    };
    speech.speak(line);
  });
}

export async function playVoice(
  text: string,
  voiceId: string | undefined,
  pitch: number,
  signal: AbortSignal,
) {
  if (signal.aborted) return;
  const { respectMode } = getBus().getState();
  const audio = await api.tts({ text: respectMode ? untag(text) : text, voiceId, respectMode }).catch(() => null);
  if (!audio || audio.mode === "stub") await say(text, respectMode ? 0.95 : pitch, signal);
  else await playAudio(audio.blob, signal);
}
