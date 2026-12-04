"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

export type ChatMessage = { id: string; role: "polychronis" | "user"; text: string };

type Props = {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  listening?: boolean;
  onMicToggle?: () => void;
  audioSrc?: string | null;
  thinking?: boolean;
};

/** Strip ElevenLabs audio tags like [gasps] from text meant for reading. */
export function stripAudioTags(text: string): string {
  return text.replace(/\[[^\]]*\]\s*/g, "").trim();
}

export function PolychronisPanel({
  messages,
  onSend,
  listening = false,
  onMicToggle,
  audioSrc,
  thinking = false,
}: Props) {
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [messages.length, thinking]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onSend(text);
    setDraft("");
  }

  return (
    <section aria-label="Polychronis" className="flex flex-col gap-3 rounded-3xl bg-white/80 p-4 shadow-sm">
      <ol role="log" aria-live="polite" className="flex max-h-72 flex-col gap-2 overflow-y-auto">
        {messages.map((m) => (
          <li
            key={m.id}
            data-role={m.role}
            className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
              m.role === "polychronis"
                ? "self-start rounded-bl-sm bg-[#F7D6E0]/60 text-slate-800"
                : "self-end rounded-br-sm bg-[#BFE3FF]/70 text-slate-800"
            }`}
          >
            {m.role === "polychronis" ? stripAudioTags(m.text) : m.text}
          </li>
        ))}
        {thinking && (
          <li data-testid="thinking" className="self-start px-3 py-2 text-sm text-slate-500">
            Polychronis is composing…
          </li>
        )}
        <li ref={endRef} aria-hidden="true" />
      </ol>

      {audioSrc && <audio data-testid="panel-audio" src={audioSrc} autoPlay controls className="w-full" />}

      <form onSubmit={submit} className="flex items-center gap-2">
        {onMicToggle && (
          <button
            type="button"
            onClick={onMicToggle}
            aria-pressed={listening}
            aria-label={listening ? "Stop talking" : "Talk to Polychronis"}
            className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-full shadow ${
              listening ? "bg-[#D9CCF2]" : "bg-[#FFF9F2]"
            }`}
          >
            {listening && <span className="absolute inset-0 animate-ping rounded-full bg-[#D9CCF2]/60" />}
            <svg aria-hidden="true" viewBox="0 0 24 24" className="relative h-5 w-5 fill-slate-700">
              <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z" />
            </svg>
          </button>
        )}
        <label className="sr-only" htmlFor="polychronis-input">
          Message Polychronis
        </label>
        <input
          id="polychronis-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask Polychronis…"
          className="min-w-0 flex-1 rounded-full bg-[#FFF9F2] px-4 py-2.5 text-sm text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
        />
        <button type="submit" className="rounded-full bg-[#F7D6E0] px-4 py-2.5 text-sm text-slate-800 shadow">
          Send
        </button>
      </form>
    </section>
  );
}
