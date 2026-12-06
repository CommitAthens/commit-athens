"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, type AiMode } from "@/lib/client/api";
import { stripAudioTags } from "@/lib/ai/tags";
import type { Persona } from "@/types";
import { prepareMusic, speak } from "./playback";
import { VoiceSample } from "./VoiceSample";

const FIELD = "chunky w-full rounded-[var(--radius-s)] bg-paper px-3 py-2";
const STYLES = [
  ["heartfelt", "Heartfelt"],
  ["roast-lite", "Lighthearted"],
  ["greek-epic", "Greek epic"],
] as const;

export function SendOff({ persona, respect }: { persona: Persona; respect: boolean }) {
  const [voice, setVoice] = useState<{ voiceId: string; mode: AiMode }>();
  const [result, setResult] = useState<{ text: string; musicPrompt: string; respect: boolean }>();
  const [pending, setPending] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const name = value("name");
    const facts: [string, string, string] = [value("fact1"), value("fact2"), value("fact3")];
    const style = STYLES.find(([id]) => id === value("style"))?.[0] ?? "heartfelt";
    if (!name || facts.some((fact) => !fact)) {
      setError("Enter a name and three facts.");
      return;
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setError("");
    setPending(respect);
    setResult(undefined);
    try {
      const eulogy = await api.eulogy({ name, facts, style, persona, respectMode: respect });
      if (!controller.signal.aborted) setResult({ ...eulogy, respect });
    } catch {
      if (!controller.signal.aborted) setError("The eulogy could not be prepared. Please try again.");
    } finally {
      if (!controller.signal.aborted) setPending(null);
    }
  }

  return (
    <section className="chunky flex flex-col gap-5 rounded-[var(--radius-l)] bg-white p-5 text-ink">
      <h3 className="text-3xl">{respect ? "Eulogy and music" : "Your send-off"}</h3>
      <form className="flex flex-col gap-3" onSubmit={(event) => void generate(event)}>
        <label className="grid gap-1">
          Name
          <input name="name" required maxLength={40} className={FIELD} />
        </label>
        {[1, 2, 3].map((number) => (
          <label key={number} className="grid gap-1">
            Fact {number}
            <input name={`fact${number}`} required maxLength={80} className={FIELD} />
          </label>
        ))}
        <label className="grid gap-1">
          Style
          <select key={String(respect)} name="style" className={FIELD}>
            {(respect ? STYLES.slice(0, 1) : STYLES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <button type="submit" className="chunky self-start rounded-full bg-gold px-4 py-2">
          {pending === respect ? "Preparing eulogy…" : "Generate eulogy"}
        </button>
        {error && <p role="status">{error}</p>}
      </form>
      <VoiceSample voice={voice} onVoice={setVoice} />
      {result?.respect === respect && <SendOffPlayer key={voice?.voiceId} {...result} voiceId={voice?.voiceId} />}
    </section>
  );
}

function SendOffPlayer({ text, musicPrompt, respect, voiceId }: {
  text: string; musicPrompt: string; respect: boolean; voiceId?: string;
}) {
  const active = useRef<AbortController | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => () => active.current?.abort(), []);

  function stop() {
    active.current?.abort();
    active.current = null;
    setPlaying(false);
  }

  async function play() {
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setPlaying(true);
    setError(false);
    let context: AudioContext | undefined;
    try {
      if (typeof AudioContext !== "undefined") {
        context = new AudioContext();
        const audio = context;
        signal.addEventListener("abort", () => { void audio.close().catch(() => {}); }, { once: true });
        void audio.resume().catch(() => {});
      }
      const startMusic = context ? await prepareMusic(context, musicPrompt, respect) : undefined;
      if (!signal.aborted) await speak(text, respect, signal, startMusic, voiceId);
    } catch {
      if (!signal.aborted) setError(true);
    } finally {
      if (context && context.state !== "closed") void context.close().catch(() => {});
      if (active.current === controller) {
        active.current = null;
        setPlaying(false);
      }
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="whitespace-pre-line text-ink-soft" aria-live="polite">{stripAudioTags(text)}</p>
      <button type="button" className="chunky self-start rounded-full bg-dispatch px-4 py-2" onClick={playing ? stop : () => void play()}>
        {playing ? "Stop playback" : "Play eulogy with music"}
      </button>
      {error && <p role="status">Playback is unavailable. Please try again.</p>}
    </div>
  );
}
