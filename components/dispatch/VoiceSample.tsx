"use client";

import { useEffect, useRef, useState } from "react";
import { api, type AiMode } from "@/lib/client/api";

type Voice = { voiceId: string; mode: AiMode };

export function VoiceSample({ voice, onVoice }: { voice?: Voice; onVoice: (voice?: Voice) => void }) {
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const recording = useRef<AbortController | null>(null);

  useEffect(() => () => recording.current?.abort(), []);

  async function record() {
    if (!consent || recording.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setStatus("Microphone recording is unavailable. You can use the default voice.");
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    recording.current = controller;
    setBusy(true);
    setStatus("Waiting for microphone access…");
    onVoice(undefined);

    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (signal.aborted) return;
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const started = performance.now();

      const sample = await new Promise<{ blob: Blob; durationMs: number }>((resolve, reject) => {
        const stop = () => { if (recorder.state === "recording") recorder.stop(); };
        recorder.ondataavailable = ({ data }) => { if (data.size) chunks.push(data); };
        recorder.onerror = () => {
          clearTimeout(timer);
          reject(new Error("Recording failed."));
        };
        recorder.onstop = () => {
          clearTimeout(timer);
          const type = recorder.mimeType || chunks[0]?.type;
          resolve({ blob: new Blob(chunks, { type }), durationMs: performance.now() - started });
        };
        signal.addEventListener("abort", stop, { once: true });
        recorder.start();
        const timer = setTimeout(stop, 30_000);
        setStatus("Recording for 30 seconds. Speak at your normal pace.");
      });
      stream.getTracks().forEach((track) => track.stop());
      if (signal.aborted) return;
      setStatus("Preparing your voice…");
      const result = await api.clone(sample.blob, sample.durationMs);
      if (signal.aborted) return;
      onVoice(result);
      setStatus(result.mode === "stub"
        ? "Sample accepted. Preview audio uses the browser voice in stub mode."
        : "Your voice is ready.");
    } catch (error) {
      if (!signal.aborted) {
        setStatus(error instanceof Error && error.name === "NotAllowedError"
          ? "Microphone permission was denied. You can use the default voice."
          : "The voice sample could not be prepared. You can retry or use the default voice.");
      }
    } finally {
      stream?.getTracks().forEach((track) => track.stop());
      if (recording.current === controller) {
        recording.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 font-display text-xl">Use my own voice</legend>
      <label className="flex items-start gap-2">
        <input type="checkbox" className="mt-1" checked={consent} onChange={(event) => {
          setConsent(event.target.checked);
          if (!event.target.checked) {
            recording.current?.abort();
            recording.current = null;
            onVoice(undefined);
            setBusy(false);
            setStatus("");
          }
        }} />
        <span>I consent to sending my recording for voice cloning.</span>
      </label>
      <button type="button" disabled={!consent || busy} onClick={() => void record()} className="chunky self-start rounded-full bg-dispatch px-4 py-2 disabled:opacity-50">
        {voice ? "Record again" : "Record 30 seconds"}
      </button>
      <p role="status" className="text-sm text-ink-soft">{status}</p>
    </fieldset>
  );
}
