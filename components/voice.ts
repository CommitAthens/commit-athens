"use client";

// Polychronis's voice. Tries the backend TTS route (ElevenLabs v4, B5); when it is not there yet
// or AI_MODE is stub, falls back to the browser's own speech so the demo still talks offline.
// TODO(B5): /api/tts lands on the backend track.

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

export function speak(text: string, respectMode: boolean, events: SpeakEvents = {}): SpeakHandle {
  let stopped = false;
  let audio: HTMLAudioElement | null = null;
  let blobUrl: string | null = null;
  let finished = false;
  let resolveDone: () => void = () => {};
  const done = new Promise<void>((r) => (resolveDone = r));
  const finish = () => {
    if (finished) return;
    finished = true;
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    events.onEnd?.();
    resolveDone();
  };

  const fallback = () => {
    if (stopped || typeof window === "undefined" || !("speechSynthesis" in window)) return finish();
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
    // cancel() fires onerror on the utterance it cuts off; that one belongs to an earlier speak()
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  };

  fetch("/api/tts", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text, respectMode }),
  })
    .then(async (r) => {
      // stub mode answers with a silent clip; speak with the browser instead so the demo is never mute
      if (!r.ok || r.headers.get("x-ai-mode") === "stub" || !(r.headers.get("content-type") ?? "").startsWith("audio")) throw new Error("no tts");
      blobUrl = URL.createObjectURL(await r.blob());
      if (stopped) return finish();
      audio = new Audio(blobUrl);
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
      stopped = true;
      audio?.pause();
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
      finish();
    },
    done,
  };
}
