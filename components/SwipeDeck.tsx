"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Item } from "@/types";
import { CEREMONY_COLORS } from "./theme";
import { swipeDecision, swipeRotation, type SwipeDecision } from "./swipe";

type Props = {
  items: Item[];
  onLike?: (item: Item) => void;
  onPass?: (item: Item) => void;
  onEmpty?: () => void;
  emptyText?: string;
};

export function SwipeDeck({ items, onLike, onPass, onEmpty, emptyText = "That's everyone. Excellent taste." }: Props) {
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
  function onPointerUp() {
    startX.current = null;
    setDragging(false);
    const decision = swipeDecision(dx);
    if (decision) decide(decision);
    else setDx(0);
  }
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "ArrowRight") decide("like");
    if (e.key === "ArrowLeft") decide("pass");
  }

  if (!current) {
    return (
      <p data-testid="swipe-empty" className="py-16 text-center text-slate-600">
        {emptyText}
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative h-[420px] w-full">
        {next && <Card item={next} className="scale-95 opacity-60" />}
        <div
          role="group"
          aria-roledescription="swipe card"
          aria-label={current.name}
          tabIndex={0}
          data-testid="swipe-card"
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
            transition: !dragging ? "transform 200ms ease-out" : "none",
            touchAction: "pan-y",
          }}
          className="absolute inset-0 cursor-grab focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
        >
          <Card item={current} />
        </div>
      </div>
      <div className="flex gap-6">
        <button
          type="button"
          onClick={() => decide("pass")}
          className="rounded-full bg-white px-6 py-3 text-slate-700 shadow"
        >
          Pass
        </button>
        <button
          type="button"
          onClick={() => decide("like")}
          className="rounded-full px-6 py-3 text-slate-800 shadow"
          style={{ backgroundColor: CEREMONY_COLORS[current.category] }}
        >
          Like
        </button>
      </div>
      <p className="text-xs text-slate-500" aria-live="polite">
        {index + 1} of {items.length}
      </p>
    </div>
  );
}

function Card({ item, className = "" }: { item: Item; className?: string }) {
  return (
    <article
      className={`absolute inset-0 flex flex-col overflow-hidden rounded-3xl bg-white shadow-md ${className}`}
    >
      <div className="h-2/3 w-full" style={{ backgroundColor: CEREMONY_COLORS[item.category] }}>
        {item.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.image} alt="" className="h-full w-full object-cover" draggable={false} />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-serif text-lg text-slate-800">{item.name}</h3>
          {item.price !== undefined && (
            <span className="text-sm text-slate-600">β‚¬{item.price.toLocaleString("en-US")}</span>
          )}
        </div>
        <p className="text-sm text-slate-600">{item.blurb}</p>
      </div>
    </article>
  );
}
