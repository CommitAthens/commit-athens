"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage, isApiError } from "@/lib/client";
import { POLL_INTERVAL_MS } from "@/lib/config";
import type { RoomView } from "@/lib/types";
import { useWakeLock } from "./useWakeLock";

type Gone = { title: string; body: string };

export function RoomClient({ initial }: { initial: RoomView }) {
  const router = useRouter();
  const [view, setView] = useState(initial);
  const [gone, setGone] = useState<Gone | null>(null);
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  useWakeLock(!gone);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      setView(await api<RoomView>(`/api/rooms/${initial.code}`));
      setOffline(false);
    } catch (err) {
      if (isApiError(err) && err.error === "room_not_found") {
        setGone({ title: "The room has closed", body: "The host closed it, or it expired." });
      } else if (isApiError(err) && err.error === "not_in_room") {
        setGone({ title: "You're no longer in this room", body: "The host removed you from the lobby." });
      } else {
        setOffline(true);
      }
    } finally {
      inFlight.current = false;
    }
  }, [initial.code]);

  // Poll while the page is open, and catch up immediately when the phone wakes up
  // or the tab comes back into view.
  useEffect(() => {
    if (gone) return;
    const id = setInterval(refresh, POLL_INTERVAL_MS);
    const wake = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    window.addEventListener("pageshow", wake);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("pageshow", wake);
    };
  }, [refresh, gone]);

  async function act(path: string, body: unknown = {}) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/rooms/${view.code}/${path}`, body);
      await refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    const msg = view.youAreHost
      ? "Close this room? Everyone in it will be sent out."
      : "Leave this room?";
    if (!confirm(msg)) return;
    setBusy(true);
    try {
      await api(`/api/rooms/${view.code}/leave`, {});
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  if (gone) {
    return (
      <div className="card center">
        <h2>{gone.title}</h2>
        <p className="muted">{gone.body}</p>
        <button
          className="btn"
          onClick={() => {
            router.push("/");
            router.refresh();
          }}
        >
          Go to the start page
        </button>
      </div>
    );
  }

  return (
    <div className="stack">
      {offline && <p className="banner">Reconnecting…</p>}
      {view.phase === "lobby" ? (
        <Lobby view={view} busy={busy} onStart={() => act("start")} onRemove={(id) => act("remove", { playerId: id })} />
      ) : (
        <Started view={view} />
      )}
      {error && <p className="error center">{error}</p>}
      {view.phase === "lobby" && (
        <button className="btn ghost" onClick={leave} disabled={busy}>
          {view.youAreHost ? "Close room" : "Leave room"}
        </button>
      )}
    </div>
  );
}

function Lobby({
  view,
  busy,
  onStart,
  onRemove,
}: {
  view: RoomView;
  busy: boolean;
  onStart: () => void;
  onRemove: (playerId: string) => void;
}) {
  const missing = Math.max(0, view.minPlayers - view.players.length);
  return (
    <>
      <InviteCard code={view.code} />
      <section className="card">
        <h2>
          Players <span className="count">{view.players.length}</span>
        </h2>
        <PlayerList view={view} onRemove={view.youAreHost ? onRemove : undefined} />
      </section>
      {view.youAreHost ? (
        <section className="card">
          <p className="muted">
            {missing > 0
              ? `Waiting for at least ${missing} more ${missing === 1 ? "player" : "players"}.`
              : "Start once everybody is in. Nobody can join after the game starts."}
          </p>
          <button className="btn primary big" onClick={onStart} disabled={!view.canStart || busy}>
            Start game
          </button>
        </section>
      ) : (
        <p className="muted center">Waiting for the host to start the game…</p>
      )}
    </>
  );
}

function InviteCard({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${window.location.origin}/room/${code}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Santa Blind", text: `Join my Santa Blind room: ${code}`, url });
        return;
      } catch {
        // Cancelled or unsupported: fall back to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked; the code on screen is enough.
    }
  }

  return (
    <section className="card center">
      <p className="muted">Room code</p>
      <p className="room-code" aria-label={`Room code ${code.split("").join(" ")}`}>
        {code}
      </p>
      <button className="btn ghost small" onClick={share}>
        {copied ? "Link copied ✓" : "Share invite link"}
      </button>
    </section>
  );
}

function PlayerList({ view, onRemove }: { view: RoomView; onRemove?: (id: string) => void }) {
  return (
    <ul className="players">
      {view.players.map((p) => (
        <li key={p.id}>
          <span className={`dot ${p.online ? "on" : "off"}`} title={p.online ? "Online" : "Away"} />
          <span className="name">{p.name}</span>
          {p.isHost && <span className="tag">host</span>}
          {p.id === view.youId && <span className="tag you">you</span>}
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

/** Placeholder until Phase 1 (Wish) is built. */
function Started({ view }: { view: RoomView }) {
  return (
    <>
      <section className="card center">
        <h2>🎁 The game has started</h2>
        <p className="muted">
          Room {view.code} is locked. Phase 1 (Wish) arrives in the next milestone. You can lock your
          phone or refresh; you&apos;ll come straight back here.
        </p>
      </section>
      <section className="card">
        <h2>
          Players <span className="count">{view.players.length}</span>
        </h2>
        <PlayerList view={view} />
      </section>
    </>
  );
}
