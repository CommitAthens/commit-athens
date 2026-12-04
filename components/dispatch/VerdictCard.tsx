"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import type { Item, Persona, Verdict } from "@/types";
import { speak } from "./playback";

export function VerdictCard({ item, persona, respect, narrate = false }: {
  item: Item; persona: Persona; respect: boolean; narrate?: boolean;
}) {
  const key = JSON.stringify([item.id, persona, respect]);
  const [result, setResult] = useState<{ key: string; verdict?: Verdict }>();
  const [playError, setPlayError] = useState(false);
  const playback = useRef<AbortController | null>(null);
  const itemId = item.id;

  useEffect(() => {
    let active = true;
    void api.verdict({ itemId, persona, ceremony: "dispatch", respectMode: respect }).then(
      (verdict) => { if (active) setResult({ key, verdict }); },
      () => { if (active) setResult({ key }); },
    );
    return () => {
      active = false;
      playback.current?.abort();
      playback.current = null;
    };
  }, [itemId, key, persona, respect]);

  const verdict = result?.key === key ? result.verdict : undefined;

  function listen(text: string) {
    playback.current?.abort();
    const controller = new AbortController();
    playback.current = controller;
    setPlayError(false);
    void speak(text, respect, controller.signal).catch(() => {
      if (!controller.signal.aborted) setPlayError(true);
    });
  }

  return (
    <article className="chunky rounded-[var(--radius-m)] bg-white p-5 text-ink">
      <p className="hud text-ink-soft">{narrate ? "Soil verdict" : "Casket verdict"}</p>
      <div aria-live="polite">
        {verdict ? (
          <>
            <h3 className="mt-1 text-2xl">{verdict.headline}</h3>
            <p className="mt-2 text-ink-soft">{verdict.tastingNote}</p>
            <p className="mt-2 hud text-ink-soft">{verdict.badge}</p>
          </>
        ) : <p>{result?.key === key ? "The verdict is unavailable." : "Preparing your verdict…"}</p>}
      </div>
      {narrate && verdict && (
        <button type="button" className="chunky mt-4 rounded-full bg-dispatch px-4 py-2" onClick={() => listen(verdict.tastingNote)}>
          Listen to soil verdict
        </button>
      )}
      {playError && verdict && <p role="status">Speech playback is unavailable.</p>}
    </article>
  );
}
