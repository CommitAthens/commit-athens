import { api } from "@/lib/client/api";
import { untag } from "../voice";

export async function speak(
  text: string,
  respectMode: boolean,
  signal: AbortSignal,
  onStart?: () => void,
  voiceId?: string,
) {
  const cleanText = respectMode ? untag(text) : text;
  const response = await api.tts({ text: cleanText, respectMode, voiceId }).catch(() => null);
  if (signal.aborted) return;

  if (response && response.mode !== "stub") {
    const url = URL.createObjectURL(response.blob);
    const audio = new Audio(url);
    try {
      await new Promise<void>((resolve, reject) => {
        signal.addEventListener("abort", () => { audio.pause(); resolve(); }, { once: true });
        audio.onplaying = () => onStart?.();
        audio.onended = () => resolve();
        audio.onerror = () => reject(new Error("Audio is unavailable."));
        void audio.play().catch(reject);
      });
      return;
    } catch {
      // Browser speech also covers unavailable or blocked server audio.
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  if (signal.aborted) return;
  if (!("speechSynthesis" in window)) throw new Error("Speech playback is unavailable.");
  await new Promise<void>((resolve, reject) => {
    const utterance = new SpeechSynthesisUtterance(untag(cleanText));
    utterance.lang = "en";
    utterance.rate = respectMode ? 0.88 : 1;
    utterance.onstart = () => onStart?.();
    utterance.onend = () => resolve();
    utterance.onerror = () => reject(new Error("Speech playback is unavailable."));
    signal.addEventListener("abort", () => {
      window.speechSynthesis.cancel();
      resolve();
    }, { once: true });
    window.speechSynthesis.speak(utterance);
  });
}

export async function prepareMusic(context: AudioContext, prompt: string, respect: boolean) {
  const response = await api.music({ prompt, seconds: 20 }).catch(() => null);
  const buffer = response && response.mode !== "stub"
    ? await context.decodeAudioData(await response.blob.arrayBuffer()).catch(() => null)
    : null;

  return () => {
    if (context.state === "closed") return;
    if (buffer) {
      const source = context.createBufferSource();
      const volume = context.createGain();
      volume.gain.value = 0.16;
      source.buffer = buffer;
      source.connect(volume).connect(context.destination);
      source.start();
      return;
    }

    // The stub endpoint returns silence. Play a quiet local instrumental instead.
    const notes = respect ? [60, 67, 64, 67, 57, 64, 62, 60] : [60, 64, 67, 72, 69, 65, 67, 60];
    notes.forEach((note, index) => {
      const start = context.currentTime + 2.5 * index;
      const tone = context.createOscillator();
      const gain = context.createGain();
      tone.type = "sine";
      tone.frequency.value = 440 * 2 ** ((note - 69) / 12);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.035, start + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 2.4);
      tone.connect(gain).connect(context.destination);
      tone.start(start);
      tone.stop(start + 2.5);
    });
  };
}
