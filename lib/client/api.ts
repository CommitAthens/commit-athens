"use client";

import type { Ceremony, Item, Persona, Verdict } from "@/types";

/** Which source answered: live (ElevenLabs/Claude), cached (public/cache) or stub (offline fake). */
export type AiMode = "live" | "cached" | "stub";

async function postJson<T>(url: string, body: unknown): Promise<T & { mode: AiMode }> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `${url} failed (${res.status})`);
  return { mode: (res.headers.get("x-ai-mode") as AiMode) ?? "stub", ...(data as T) };
}

async function postAudio(url: string, body: unknown): Promise<{ blob: Blob; mode: AiMode }> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${url} failed (${res.status})`);
  return { blob: await res.blob(), mode: (res.headers.get("x-ai-mode") as AiMode) ?? "stub" };
}

export const api = {
  verdict: (b: { persona: Persona; itemId: string; ceremony: Ceremony; respectMode?: boolean }) =>
    postJson<Verdict>("/api/verdict", b),
  tts: (b: { text: string; voiceId?: string; respectMode?: boolean }) => postAudio("/api/tts", b),
  sfx: (b: { prompt: string; seconds?: number }) => postAudio("/api/sfx", b),
  music: (b: { prompt: string; seconds?: number }) => postAudio("/api/music", b),
  voiceDesign: (b: { persona: Persona; purpose?: "face" | "aunt" | "baby30" }) =>
    postJson<{ voiceId: string; previewUrl: string | null; description: string }>("/api/voice-design", b),
  dialogueJson: (b: {
    keywords: string[];
    style: "touching" | "standup" | "uncle-after-four-tsipouro";
    respectMode?: boolean;
  }) =>
    postJson<{ lines: { speaker: "bestman" | "aunt" | "uncle"; text: string }[] }>("/api/dialogue", {
      ...b,
      format: "json",
    }),
  dialogueAudio: (b: {
    keywords: string[];
    style: "touching" | "standup" | "uncle-after-four-tsipouro";
    respectMode?: boolean;
  }) => postAudio("/api/dialogue", { ...b, format: "audio" }),
  eulogy: (b: {
    name: string;
    facts: [string, string, string];
    style: "heartfelt" | "roast-lite" | "greek-epic";
    persona?: Persona;
    respectMode?: boolean;
  }) => postJson<{ text: string; musicPrompt: string }>("/api/eulogy", b),
  /** Opt-in only: call this after the user ticked a consent box. The sample goes to ElevenLabs, nowhere else. */
  clone: async (sample: Blob, durationMs?: number) => {
    const form = new FormData();
    form.set("consent", "yes");
    form.set("sample", sample, sample.type.includes("wav") ? "sample.wav" : "sample.webm");
    if (durationMs) form.set("durationMs", String(Math.round(durationMs)));
    const res = await fetch("/api/clone", { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as { error?: string }).error ?? `clone failed (${res.status})`);
    return data as { voiceId: string; mode: AiMode };
  },
  agentToken: async () => {
    const res = await fetch("/api/agent-token");
    return (await res.json()) as { mode: AiMode; token: string | null; signedUrl?: string };
  },
};

/** Play an audio blob; resolves when it ends. Returns a stop function on the promise. */
export function playBlob(blob: Blob): Promise<void> & { stop: () => void } {
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  let finish: () => void = () => {};
  const done = new Promise<void>((resolve) => {
    finish = () => {
      URL.revokeObjectURL(url);
      resolve();
    };
    audio.onended = finish;
    audio.onerror = finish;
  }) as Promise<void> & { stop: () => void };
  done.stop = () => {
    audio.pause();
    finish();
  };
  void audio.play().catch(finish);
  return done;
}

export type { Item };
