"use client";

import { useState, type FormEvent } from "react";
import { untag } from "@/components/voice";
import { playAudio, say, usePlayback } from "@/components/face/media";
import { api } from "@/lib/client/api";
import { useBusState } from "@/lib/client/store";
import type { Line, SpeechStyle } from "@/lib/ai/dialogue";

const SPEAKERS = { bestman: "Best man", aunt: "Aunt", uncle: "Uncle" };
const PITCH = { bestman: 1, aunt: 1.28, uncle: 0.76 };

export function BestManSpeech() {
  const { respectMode } = useBusState();
  return <SpeechForm key={String(respectMode)} respectMode={respectMode} />;
}

function SpeechForm({ respectMode }: { respectMode: boolean }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  const { begin, stop } = usePlayback();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const keywords = form.getAll("keyword").map((word) => String(word).trim());
    if (keywords.some((word) => !word)) {
      setError("Enter three keywords.");
      return;
    }
    const style = respectMode ? "touching" : form.get("style") as SpeechStyle;
    const request = { keywords, style, respectMode };
    const signal = begin();
    setBusy(true);
    setPlaying(false);
    setLines([]);
    setError("");
    try {
      const speech = await api.dialogueJson(request);
      if (signal.aborted) return;
      setLines(speech.lines);
      setBusy(false);
      setPlaying(true);
      const audio = await api.dialogueAudio(request);
      if (audio.mode === "stub") {
        for (const line of speech.lines) await say(line.text, PITCH[line.speaker], signal);
      } else {
        await playAudio(audio.blob, signal);
      }
    } catch {
      if (!signal.aborted) setError("The speech or its audio could not load. Please try again.");
    } finally {
      if (!signal.aborted) {
        setBusy(false);
        setPlaying(false);
      }
    }
  }

  return (
    <section className="chunky flex flex-col gap-4 rounded-[var(--radius-l)] bg-match p-5 text-ink">
      <h2 className="text-3xl">Best man speech</h2>
      <form className="flex flex-col gap-3" onSubmit={(event) => void submit(event)}>
        {[1, 2, 3].map((number) => (
          <label key={number} className="flex flex-col gap-1">
            <span className="hud text-ink-soft">Keyword {number}</span>
            <input name="keyword" required maxLength={20} className="chunky rounded-[var(--radius-s)] bg-white px-3 py-2" />
          </label>
        ))}
        {!respectMode && (
          <label className="flex flex-col gap-1">
            <span className="hud text-ink-soft">Style</span>
            <select name="style" className="chunky rounded-[var(--radius-s)] bg-white px-3 py-2">
              <option value="touching">Touching</option>
              <option value="standup">Stand-up</option>
              <option value="uncle-after-four-tsipouro">Uncle after four tsipouro</option>
            </select>
          </label>
        )}
        <button disabled={busy} className="chunky rounded-full bg-gold px-4 py-3">
          {busy ? "Writing the speech" : "Generate and play speech"}
        </button>
      </form>
      {playing && <button type="button" onClick={() => { stop(); setPlaying(false); }} className="chunky self-start rounded-full bg-paper px-4 py-2">Stop speech</button>}
      {error && <p role="alert">{error}</p>}
      {lines.length > 0 && (
        <ol className="chunky space-y-3 rounded-[var(--radius-m)] bg-white p-4">
          {lines.map((line, index) => (
            <li key={index}><p className="hud text-ink-soft">{SPEAKERS[line.speaker]}</p>{untag(line.text)}</li>
          ))}
        </ol>
      )}
    </section>
  );
}
