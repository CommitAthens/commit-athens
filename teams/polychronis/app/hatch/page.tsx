"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { getBus } from "@/lib/client/store";
import { loadPhoto, playVoice, usePlayback } from "@/components/face/media";
import { useScanner } from "@/components/face/useScanner";
import { resemblance } from "@/lib/vision/resemblance";
import { babyAt30Lines, grandpaVerdicts } from "@/data/hatch";
import { PhotoSlot } from "@/components/PhotoSlot";
import { Dialogue } from "@/components/Dialogue";
import { Confetti, useGame, useRespect } from "@/components/game";

export default function HatchPage() {
  const respect = useRespect();
  const { unlock } = useGame();
  const [names, setNames] = useState<[string, string]>(["Yiannis", "Kostas"]);
  const [baby, setBaby] = useState("Baby");
  const [result, setResult] = useState<ReturnType<typeof resemblance> | null>(null);
  const [round, setRound] = useState(0);

  const [photos, setPhotos] = useState<[string | null, string | null, string | null]>([null, null, null]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [voiceId, setVoiceId] = useState<string>();
  const getScanner = useScanner();
  const { begin, stop } = usePlayback();

  function clearResult() {
    stop();
    setResult(null);
    setVoiceId(undefined);
    setError("");
  }

  function setPhoto(index: number, url: string | null) {
    clearResult();
    setPhotos((previous) => {
      const next = [...previous] as typeof photos;
      next[index] = url;
      return next;
    });
  }

  async function fight() {
    const [babyPhoto, firstPhoto, secondPhoto] = photos;
    if (!babyPhoto || !firstPhoto || !secondPhoto) return;
    const signal = begin();
    const clearBusy = () => setBusy(false);
    signal.addEventListener("abort", clearBusy, { once: true });
    setBusy(true);
    setError("");
    setResult(null);
    setVoiceId(undefined);

    try {
      const [scanner, ...images] = await Promise.all([
        getScanner(), loadPhoto(babyPhoto), loadPhoto(firstPhoto), loadPhoto(secondPhoto),
      ]);
      if (signal.aborted) return;
      const [child, first, second] = images.map((image) => scanner.scanImage(image)[0]?.persona);
      if (!child || !first || !second) {
        setError(`No face found in ${!child ? "the baby photo" : !first ? "the first grandpa photo" : "the second grandpa photo"}. Try a clear portrait.`);
        return;
      }

      const comparison = resemblance(child, [first, second]);
      const nextRound = round + 1;
      const winner = names[comparison.winner];
      setResult(comparison);
      setRound(nextRound);
      if (!getBus().getState().respectMode) {
        unlock({ id: "grandpa", title: "Name settled", detail: "Ended a forty-year family debate." });
      }
      const voice = await api.voiceDesign({ persona: child, purpose: "baby30" });
      if (signal.aborted) return;
      setVoiceId(voice.voiceId);
      const calm = getBus().getState().respectMode;
      const verdict = grandpaVerdicts[nextRound % grandpaVerdicts.length].replace("{winner}", `Pappou ${winner}`);
      const thanks = babyAt30Lines[nextRound % babyAt30Lines.length].replace(/Grandpa/g, `Pappou ${winner}`);
      setBusy(false);
      await playVoice(calm ? `The baby most resembles Pappou ${winner}.` : verdict, undefined, 1, signal);
      await playVoice(calm ? `Thank you, Pappou ${winner}, for the name.` : thanks, voice.voiceId, 1.12, signal);
    } catch {
      if (!signal.aborted) setError("The photos or voice could not be processed. Please try again.");
    } finally {
      signal.removeEventListener("abort", clearBusy);
      if (!signal.aborted) setBusy(false);
    }
  }

  const winner = result ? names[result.winner] : "";
  const verdict = result ? grandpaVerdicts[round % grandpaVerdicts.length].replace("{winner}", `Pappou ${winner}`) : "";
  const thanks = result ? babyAt30Lines[round % babyAt30Lines.length].replace(/Grandpa/g, `Pappou ${winner}`) : "";

  return (
    <main className="anim-rise mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6">
      <section className="holo chunky rounded-[var(--radius-l)] bg-white px-5 pb-6 pt-5">
        <p className="hud text-ink-soft">Hatch, the baptism</p>
        <h1 className="shine mt-1 text-[2.6rem] leading-[1.02]">{respect ? "Who does the baby resemble" : "Grandpa versus grandpa"}</h1>
        <p className="mt-2 text-ink-soft">{respect ? "A gentle family comparison." : "The winner names the baby. The other grandpa gets first pick of the sweets"}</p>
      </section>

      <section aria-label="The contenders" className="relative">
        <div className="flex justify-center">
          <PhotoSlot label={baby} fill="bg-paper-deep" size="lg" disabled={busy} onPhoto={(url) => setPhoto(0, url)} />
        </div>
        <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <Fighter name={names[0]} score={result?.scores[0]} won={result?.winner === 0} side="left" disabled={busy} onPhoto={(url) => setPhoto(1, url)} />
          <span
            key={round}
            className="font-display text-6xl text-match-deep"
            style={{ animation: "stamp-in 500ms var(--ease-pop) both" }}
            aria-hidden="true"
          >
            {respect ? "&" : "VS"}
          </span>
          <Fighter name={names[1]} score={result?.scores[1]} won={result?.winner === 1} side="right" disabled={busy} onPhoto={(url) => setPhoto(2, url)} />
        </div>
        {result && !respect && <Confetti key={round} />}
      </section>

      <div className="grid grid-cols-3 gap-2">
        {[0, 1].map((k) => (
          <label key={k} className="flex flex-col gap-1">
            <span className="hud text-ink-soft">Pappou {k + 1}</span>
            <input
              disabled={busy}
              value={names[k]}
              onChange={(e) => {
                clearResult();
                const name = e.target.value;
                setNames((n) => k === 0 ? [name, n[1]] : [n[0], name]);
              }}
              className="chunky w-full rounded-[var(--radius-s)] bg-white px-3 py-2 text-ink"
            />
          </label>
        ))}
        <label className="flex flex-col gap-1">
          <span className="hud text-ink-soft">Baby</span>
          <input disabled={busy} value={baby} onChange={(e) => { clearResult(); setBaby(e.target.value); }} className="chunky w-full rounded-[var(--radius-s)] bg-white px-3 py-2 text-ink" />
        </label>
      </div>

      <button type="button" onClick={() => void fight()} disabled={busy || photos.some((photo) => !photo)} className="chunky rounded-full bg-gold px-6 py-4 text-lg font-medium text-ink disabled:opacity-50">
        {busy ? "Comparing photos" : result ? (respect ? "Compare again" : "Rematch") : respect ? "Compare faces" : "Compare faces"}
      </button>

      {error && <p role="alert" className="text-ink">{error}</p>}
      {result && (
        <div key={round} className="anim-pop flex flex-col gap-8">
          <Dialogue
            tone="hatch"
            lines={[
              { text: `[gasps] ${verdict}`, respect: `The baby most resembles Pappou ${winner}. A lovely family likeness.` },
            ]}
          />
          <section className="chunky relative rounded-[var(--radius-m)] bg-white p-4 pt-5 text-ink">
            <h2 className="hud chunky absolute -top-4 left-4 rounded-full bg-gold px-3 py-1">{baby}, age 30</h2>
            <p>{respect ? `Thank you, Pappou ${winner}, for the name.` : thanks}</p>
            <button type="button" disabled={!voiceId} className="chunky mt-3 rounded-full bg-paper px-4 py-2 disabled:opacity-50" onClick={() => {
              const line = respect ? `Thank you, Pappou ${winner}, for the name.` : thanks;
              void playVoice(line, voiceId, 1.12, begin()).catch(() => setError("The voice preview could not play."));
            }}>Hear {baby} at 30</button>
          </section>
        </div>
      )}
    </main>
  );
}

function Fighter({ name, score, won, side, disabled, onPhoto }: {
  name: string;
  score?: number;
  won?: boolean;
  side: "left" | "right";
  disabled: boolean;
  onPhoto: (url: string | null) => void;
}) {
  const respect = useRespect();
  return (
    <div className={`flex flex-col gap-2 ${side === "right" ? "items-end text-right" : ""}`}>
      <PhotoSlot label={`Pappou ${name}`} fill={side === "left" ? "bg-hatch" : "bg-match"} disabled={disabled} onPhoto={onPhoto} />
      <div className="w-full">
        <div className="hud flex justify-between text-ink-soft">
          <span>Likeness</span>
          <span className="tabular-nums">{score === undefined ? "?" : Math.round(score * 100)}</span>
        </div>
        <div className="mt-1 h-4 overflow-hidden rounded-full border-2 border-ink bg-white">
          <span
            className={`block h-full w-full ${won ? "bg-gold" : "bg-hatch-deep"} ${side === "right" ? "origin-right" : "origin-left"}`}
            style={{ transform: `scaleX(${score ?? 0})`, transition: "transform 900ms var(--ease-pop)" }}
          />
        </div>
        {won && !respect && (
          <p className="mt-1 font-display text-lg text-ink" style={{ animation: "stamp-in 500ms var(--ease-pop) 400ms both" }}>
            {respect ? "Closest resemblance" : "Wins the name"}
          </p>
        )}
      </div>
    </div>
  );
}
