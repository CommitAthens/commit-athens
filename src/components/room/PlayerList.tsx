"use client";

import type { RoomView } from "@/lib/types";

/**
 * The room's players. `showDone` adds a ✅ / ✍️ status per player (Phases 1 and 2);
 * `onRemove` adds the host's Remove buttons (lobby).
 */
export function PlayerList({
  view,
  showDone = false,
  pendingLabel = "Still writing",
  onRemove,
}: {
  view: RoomView;
  showDone?: boolean;
  /** Screen-reader text for players who aren't done yet. */
  pendingLabel?: string;
  onRemove?: (id: string) => void;
}) {
  return (
    <ul className="players">
      {view.players.map((p) => (
        <li key={p.id}>
          <span className={`dot ${p.online ? "on" : "off"}`} title={p.online ? "Online" : "Away"} />
          <span className="name">{p.name}</span>
          {p.isHost && <span className="tag">host</span>}
          {p.id === view.youId && <span className="tag you">you</span>}
          {showDone && (
            <span className="status" aria-label={p.done ? "Done" : pendingLabel}>
              {p.done ? "✅" : "✍️"}
            </span>
          )}
          {onRemove && p.id !== view.youId && (
            <button
              className="link"
              onClick={() => confirm(`Remove ${p.name} from the room?`) && onRemove(p.id)}
            >
              Remove
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
