import { demoSteps } from "@/data/demo";
import { stripAudioTags } from "@/lib/ai/tags";
import { api, playBlob, type AiMode } from "@/lib/client/api";
import type { Verdict } from "@/types";

export type DemoStep = (typeof demoSteps)[number];
export type Output =
  | { kind: "verdict"; verdict: Verdict }
  | { kind: "script"; lines: Awaited<ReturnType<typeof api.dialogueJson>>["lines"] }
  | { kind: "eulogy" | "text"; text: string };

type AudioResult = Awaited<ReturnType<typeof api.tts>>;

const respectfulLines: Record<string, string[]> = {
  hatch: [
    "The baby shares a resemblance with Grandpa Nikos.",
    "Grandpa Nikos, thank you for passing down your name.",
  ],
  match: ["Wishing you and your family a joyful celebration together."],
};

async function untilStopped(
  done: Promise<void>,
  stop: () => void,
  signal: AbortSignal,
) {
  if (signal.aborted) {
    stop();
    return;
  }
  signal.addEventListener("abort", stop, { once: true });
  try {
    await done;
  } finally {
    signal.removeEventListener("abort", stop);
  }
}

async function speak(text: string, signal: AbortSignal) {
  if (signal.aborted || !("speechSynthesis" in window)) return;
  const utterance = new SpeechSynthesisUtterance(stripAudioTags(text));
  utterance.lang = "en";
  let finish!: () => void;
  const done = new Promise<void>((resolve) => {
    finish = resolve;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
  });
  const synth = window.speechSynthesis;
  synth.speak(utterance);
  await untilStopped(done, () => {
    synth.cancel();
    finish();
  }, signal);
}

function startMusic(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  audio.volume = 0.18;
  audio.loop = true;
  const stop = () => {
    audio.pause();
    URL.revokeObjectURL(url);
  };
  void audio.play().catch(stop);
  return stop;
}

export async function runStep(
  step: DemoStep,
  respectMode: boolean,
  signal: AbortSignal,
  onMode: (mode: AiMode) => void,
  show: (output: Output) => void,
) {
  async function answer<T extends { mode: AiMode }>(response: Promise<T>) {
    const result = await response;
    signal.throwIfAborted();
    onMode(result.mode);
    return result;
  }

  async function play(result: AudioResult, text?: string) {
    signal.throwIfAborted();
    if (result.mode === "stub") {
      if (text) await speak(text, signal);
      return;
    }
    const playback = playBlob(result.blob);
    await untilStopped(playback, playback.stop, signal);
  }

  let script = "";
  let speechIndex = 0;
  let eulogy: Awaited<ReturnType<typeof api.eulogy>> | undefined;

  async function playEulogy(tribute: NonNullable<typeof eulogy>, music: AudioResult) {
    const narration = await answer(api.tts({ text: tribute.text, respectMode }));
    const stop = music.mode === "stub" ? undefined : startMusic(music.blob);
    try {
      await play(narration, tribute.text);
    } finally {
      stop?.();
    }
  }

  for (const { route, body } of step.calls) {
    signal.throwIfAborted();
    switch (route) {
      case "/api/voice-design": {
        const voice = await answer(api.voiceDesign(body));
        if (voice.previewUrl && voice.mode !== "stub") {
          const preview = await fetch(voice.previewUrl, { signal });
          await play({ blob: await preview.blob(), mode: voice.mode });
        }
        break;
      }
      case "/api/verdict": {
        const verdict = await answer(api.verdict({ ...body, respectMode }));
        show({ kind: "verdict", verdict });
        break;
      }
      case "/api/tts": {
        const text = (respectMode && respectfulLines[step.id]?.[speechIndex]) || body.text;
        speechIndex += 1;
        show({ kind: "text", text });
        await play(await answer(api.tts({ ...body, text, respectMode })), text);
        break;
      }
      case "/api/dialogue": {
        const request = { ...body, keywords: [...body.keywords], respectMode };
        if (body.format === "json") {
          const { lines } = await answer(api.dialogueJson(request));
          script = lines.map(({ text }) => text).join(" ");
          show({ kind: "script", lines });
        } else {
          await play(await answer(api.dialogueAudio(request)), script);
        }
        break;
      }
      case "/api/eulogy":
        eulogy = await answer(api.eulogy({ ...body, facts: [...body.facts], respectMode }));
        show({ kind: "eulogy", text: eulogy.text });
        break;
      case "/api/music": {
        const music = await answer(api.music({
          ...body,
          prompt: respectMode && eulogy ? eulogy.musicPrompt : body.prompt,
        }));
        if (eulogy) {
          await playEulogy(eulogy, music);
          eulogy = undefined;
        } else {
          await play(music);
        }
        break;
      }
      case "/api/sfx":
        await play(await answer(api.sfx(body)));
        break;
    }
  }

  if (eulogy) {
    const music = await answer(api.music({ prompt: eulogy.musicPrompt, seconds: 20 }));
    await playEulogy(eulogy, music);
  }
  if (!step.calls.length) show({ kind: "text", text: "Many years." });
}
