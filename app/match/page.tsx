"use client";

import { useEffect, useRef, useState } from "react";
import type { Persona } from "@/types";
import { auntMinutes, auntScore } from "@/lib/vision/aunt";
import { auntLines } from "@/data/match";
import { Dialogue } from "@/components/Dialogue";
import { useGame, useRespect } from "@/components/game";

// TODO(F4): boxes and personas come from MediaPipe Face Landmarker. Until then three guests are
// placed where a wedding photo usually has them, with fixed personas, and scored by the real auntScore.
const GUESTS: { x: number; y: number; s: number; persona: Persona }[] = [
  { x: 14, y: 30, s: 24, persona: { smile: 0.3, elegance: 0.7, drama: 0.95, energy: 0.8, ageBand: "60s" } },
  { x: 52, y: 22, s: 20, persona: { smile: 0.8, elegance: 0.5, drama: 0.3, energy: 0.6, ageBand: "30s" } },
  { x: 70, y: 44, s: 22, persona: { smile: 0.55, elegance: 0.6, drama: 0.6, energy: 0.4, ageBand: "50s" } },
];

export default function MatchPage() {
  const respect = useRespect();
  const { unlock } = useGame();
  const video = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [scanned, setScanned] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  useEffect(() => {
    if (video.current && stream) video.current.srcObject = stream;
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, [stream]);

  async function camera() {
    setError(null);
    try {
      setStream(await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }));
    } catch {
      setError("No camera here. Add a photo of the room instead.");
    }
  }

  function scan() {
    setScanned(false);
    setScanning(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setScanning(false);
      setScanned(true);
      unlock({ id: "aunt", title: "Aunt spotted", detail: "Saw her before she saw you." });
    }, 1800);
  }

  const scores = GUESTS.map((g) => auntScore(g.persona));
  const top = scores.indexOf(Math.max(...scores));

  return (
    <main className="anim-rise mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6">
      <section className="holo chunky rounded-[var(--radius-l)] bg-white px-5 pb-6 pt-5">
        <p className="hud text-ink-soft">Match, the wedding</p>
        <h1 className="shine mt-1 text-[2.6rem] leading-[1.02]">{respect ? "Welcome every guest." : "The Aunt Detector."}</h1>
        <p className="mt-2 text-ink-soft">{respect ? "See who has arrived." : "Point it at the room. Know who will ask before they ask."}</p>
      </section>

      <section aria-label="Viewfinder" className="chunky relative aspect-[3/4] overflow-hidden sm:aspect-[4/3] rounded-[var(--radius-l)] bg-match-deep [container-type:size]">
        {stream ? (
          <video ref={video} autoPlay playsInline muted className="absolute inset-0 h-full w-full object-cover" />
        ) : photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="The room" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 grid place-items-center bg-match">
            <div className="grid grid-cols-6 gap-3 opacity-50" aria-hidden="true">
              {Array.from({ length: 36 }, (_, k) => (
                <span key={k} className="h-6 w-6 rounded-full bg-match-deep/40" style={{ animation: `float ${3 + (k % 5)}s ease-in-out ${k * 0.1}s infinite` }} />
              ))}
            </div>
          </div>
        )}

        {/* the HUD */}
        <div className="pointer-events-none absolute inset-3 rounded-[calc(var(--radius-l)-0.75rem)] border-2 border-paper/80" />
        <span className="hud absolute left-5 top-5 rounded-full bg-paper px-3 py-1 text-ink">
          {scanning ? "scanning" : scanned ? `${GUESTS.length} guests` : "ready"}
        </span>
        {scanning && (
          <span
            className="absolute inset-x-3 top-3 block h-1 rounded-full bg-gold"
            style={{ ["--scan" as string]: "calc(100cqh - 1.5rem)", animation: "scanline 900ms ease-in-out infinite alternate", boxShadow: "0 0 24px 6px var(--color-gold)" }}
          />
        )}

        {scanned &&
          GUESTS.map((g, k) => {
            const isAunt = k === top;
            return (
              <div
                key={k}
                className="absolute"
                style={{ left: `${g.x}%`, top: `${g.y}%`, width: `${g.s}%`, aspectRatio: "1", animation: `pop-in 500ms var(--ease-pop) ${k * 160}ms both` }}
              >
                <span className={`absolute inset-0 rounded-[var(--radius-s)] border-[3px] ${isAunt ? "border-gold" : "border-paper"}`} />
                {isAunt && <span className="absolute inset-0 rounded-[var(--radius-s)] border-[3px] border-gold" style={{ animation: "pulse-ring 1.4s var(--ease-lift) infinite" }} />}
                <span className={`hud absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 ${isAunt ? "bg-gold text-ink" : "bg-paper text-ink"}`}>
                  {respect ? "Guest" : isAunt ? `Aunt ${Math.round(scores[k] * 100)}%` : `${Math.round(scores[k] * 100)}%`}
                </span>
              </div>
            );
          })}
      </section>

      {error && <p role="alert" className="text-match-deep">{error}</p>}

      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={camera} className="chunky rounded-full bg-white px-4 py-3 text-ink">
          {stream ? "Camera on" : "Use camera"}
        </button>
        <label className="chunky cursor-pointer rounded-full bg-white px-4 py-3 text-center text-ink focus-within:outline focus-within:outline-[2.5px] focus-within:outline-offset-[3px] focus-within:outline-dispatch-deep">
          Add a photo
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setStream(null);
              setPhoto(URL.createObjectURL(f));
            }}
          />
        </label>
      </div>
      <p className="-mt-3 text-sm text-ink-soft">Faces are read on this phone. Nothing is uploaded.</p>

      <button type="button" onClick={scan} disabled={scanning} className="chunky rounded-full bg-gold px-6 py-4 text-lg font-medium text-ink">
        {respect ? "Look around the room" : scanning ? "Scanning for aunts" : "Scan the room"}
      </button>

      {scanned && (
        <div className="anim-pop flex flex-col gap-6">
          {!respect && (
            <dl className="chunky grid grid-cols-2 gap-3 rounded-[var(--radius-m)] bg-white p-4">
              <div>
                <dt className="hud text-ink-soft">Aunt score</dt>
                <dd className="font-display text-4xl tabular-nums text-ink">{Math.round(scores[top] * 100)}</dd>
              </div>
              <div>
                <dt className="hud text-ink-soft">Minutes until she asks</dt>
                <dd className="font-display text-4xl tabular-nums text-match-deep">{auntMinutes(scores[top])}</dd>
              </div>
            </dl>
          )}
          <Dialogue
            tone="match"
            speaker={respect ? "Polychronis" : "Aunt Voula"}
            lines={auntLines.slice(0, 3).map((l) => ({ text: l, respect: "Everyone is here. Enjoy the celebration." }))}
          />
        </div>
      )}
    </main>
  );
}
