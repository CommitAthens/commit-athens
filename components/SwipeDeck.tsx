"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Item } from "@/types";
import { CEREMONY_COLORS } from "./theme";
import { CrossIcon, HeartIcon } from "./icons";
import { swipeDecision, swipeRotation, type SwipeDecision } from "./swipe";

type Props = {
  items: Item[];
  onLike?: (item: Item) => void;
  onPass?: (item: Item) => void;
  onEmpty?: () => void;
  emptyText?: string;
  likeLabel?: string;
  passLabel?: string;
  showBlurb?: boolean;
  tintOf?: (item: Item) => string;
};

export function SwipeDeck({ items, onLike, onPass, onEmpty, emptyText = "That's everyone. Excellent taste.", likeLabel = "Book", passLabel = "Pass", showBlurb = true, tintOf }: Props) {
  const [index, setIndex] = useState(0);
  const [dx, setDx] = useState(0);
  const startX = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);

  const current = items[index];
  const next = items[index + 1];

  function decide(decision: SwipeDecision) {
    if (!current || !decision) return;
    if (decision === "like") onLike?.(current);
    else onPass?.(current);
    setDx(0);
    const nextIndex = index + 1;
    setIndex(nextIndex);
    if (nextIndex >= items.length) onEmpty?.();
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    startX.current = e.clientX;
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (startX.current !== null) setDx(e.clientX - startX.current);
  }
  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    if (startX.current === null) return;
    const delta = e.clientX - startX.current;
    startX.current = null;
    setDragging(false);
    const decision = swipeDecision(delta);
    if (decision) decide(decision);
    else setDx(0);
  }
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") e.preventDefault();
    if (e.key === "ArrowRight") decide("like");
    if (e.key === "ArrowLeft") decide("pass");
  }

  if (!current) {
    return (
      <p className="py-16 text-center font-display text-2xl text-ink-soft">
        {emptyText}
      </p>
    );
  }


  const likeAlpha = Math.max(0, Math.min(1, dx / 100));
  const passAlpha = Math.max(0, Math.min(1, -dx / 100));

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative h-[26rem] w-full">
        {next && <Card showBlurb={showBlurb} item={next} tint={tintOf?.(next)} className="translate-y-3 scale-95 opacity-70" />}
        <div
          role="group"
          aria-roledescription="swipe card"
          aria-label={current.name}
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            startX.current = null;
            setDragging(false);
            setDx(0);
          }}
          onKeyDown={onKeyDown}
          style={{
            transform: `translateX(${dx}px) rotate(${swipeRotation(dx)}deg)`,
            transition: !dragging ? "transform 420ms var(--ease-pop)" : "none",
            touchAction: "pan-y",
          }}
          className="absolute inset-0 cursor-grab rounded-[var(--radius-l)] active:cursor-grabbing"
        >
          <Card showBlurb={showBlurb} item={current} tint={tintOf?.(current)} />
          <span
            aria-hidden="true"
            className="chunky absolute left-6 top-8 rounded-[var(--radius-s)] bg-gold px-4 py-1 font-display text-3xl text-ink"
            style={{ opacity: likeAlpha, transform: `rotate(-12deg) scale(${0.8 + likeAlpha * 0.2})` }}
          >
            {likeLabel}
          </span>
          <span
            aria-hidden="true"
            className="chunky absolute right-6 top-8 rounded-[var(--radius-s)] bg-white px-4 py-1 font-display text-3xl text-ink"
            style={{ opacity: passAlpha, transform: `rotate(12deg) scale(${0.8 + passAlpha * 0.2})` }}
          >
            {passLabel}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-5">
        <button type="button" onClick={() => decide("pass")} className="chunky grid h-16 w-16 place-items-center rounded-full bg-white" aria-label={passLabel}><CrossIcon /></button>
        <span className="hud tabular-nums text-ink-soft" aria-live="polite">
          {index + 1} / {items.length}
        </span>
        <button type="button" onClick={() => decide("like")} className="chunky grid h-16 w-16 place-items-center rounded-full bg-gold" aria-label={likeLabel}><HeartIcon /></button>
      </div>
    </div>
  );
}

function Card({ item, tint, showBlurb, className = "" }: { item: Item; showBlurb: boolean; tint?: string; className?: string }) {
  return (
    <article className={`chunky absolute inset-0 flex flex-col overflow-hidden rounded-[var(--radius-l)] bg-white ${className}`}>
      <div className="relative grid h-3/5 w-full place-items-center overflow-hidden" style={{ background: tint ?? CEREMONY_COLORS[item.category] }}>
        {item.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.image} alt="" className="h-full w-full object-cover" draggable={false} />
        ) : (
          <span className="select-none font-display text-[9rem] leading-none text-ink/85" aria-hidden="true">
            {item.name.replace(/^The /, "").charAt(0)}
          </span>
        )}
        {item.price !== undefined && (
          <span className="absolute bottom-3 right-3 rounded-full bg-ink px-3 py-1 text-sm font-medium tabular-nums text-paper">
            €{item.price.toLocaleString("en-US")}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-5">
        <h3 className="text-2xl leading-tight text-ink">{item.name}</h3>
        {showBlurb && <p className="text-ink-soft">{item.blurb}</p>}
      </div>
    </article>
  );
}