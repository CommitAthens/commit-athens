"use client";

import { api } from "@/lib/client/api";

export type SpeakHandle = { stop: () => void; done: Promise<void> };
export type SpeakEvents = { onWord?: (index: number) => void; onStart?: () => void; onEnd?: () => void };

/** Strip ElevenLabs audio tags such as [gasps] for anything read aloud by the fallback. */
export function untag(text: string): string {
  return text.replace(/\[[^\]]*\]\s*/g, "").replace(/\s+/g, " ").trim();
}

/** The audio tags in a line, in order, for showing what the voice will act. */
export function tagsOf(text: string): string[] {
  return Array.from(text.matchAll(/\[([^\]]+)\]/g), (m) => m[1]);
}

export function speak(
  text: string,
  respectMode: boolean,
  events: SpeakEvents = {},
  { voiceId }: { voiceId?: string } = {},
): SpeakHandle {
  let finished = false;
  let url: string | null = null;
  let utterance: SpeechSynthesisUtterance | null = null;
  let audio: HTMLAudioElement | null = null;
  let resolveDone: () => void = () => {};
  const done = new Promise<void>((r) => (resolveDone = r));
  const finish = () => {
    if (finished) return;
    finished = true;
    if (url) URL.revokeObjectURL(url);
    resolveDone();
    events.onEnd?.();
  };

  const fallback = () => {
    if (finished || typeof window === "undefined" || !("speechSynthesis" in window)) return finish();
    const u = new SpeechSynthesisUtterance(untag(text));
    const voices = window.speechSynthesis.getVoices();
    u.voice = voices.find((v) => /el-GR/i.test(v.lang)) ?? voices.find((v) => /en-GB/i.test(v.lang)) ?? null;
    u.rate = respectMode ? 0.88 : 1.02;
    u.pitch = respectMode ? 0.9 : 1.05;
    let w = 0;
    u.onstart = () => events.onStart?.();
    u.onboundary = (e) => {
      if (e.name === "word" || e.name === undefined) events.onWord?.(w++);
    };
    u.onend = finish;
    u.onerror = finish;
    window.speechSynthesis.cancel();
    utterance = u;
    window.speechSynthesis.speak(u);
  };

  api.tts({ text: respectMode ? untag(text) : text, respectMode, voiceId })
    .then(async ({ blob, mode }) => {
      if (finished) return;
      if (mode === "stub" || !blob.type.startsWith("audio/")) return fallback();
      url = URL.createObjectURL(blob);
      audio = new Audio(url);
      audio.onplay = () => events.onStart?.();
      audio.onended = finish;
      audio.onerror = finish;
      const words = untag(text).split(" ").length;
      audio.ontimeupdate = () => {
        if (audio && audio.duration) events.onWord?.(Math.floor((audio.currentTime / audio.duration) * words));
      };
      await audio.play();
    })
    .catch(fallback);

  return {
    stop: () => {
      if (finished) return;
      audio?.pause();
      finish();
      if (utterance) window.speechSynthesis.cancel();
    },
    done,
  };
}
