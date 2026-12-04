"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage, isApiError } from "@/lib/client";
import { POLL_INTERVAL_MS } from "@/lib/config";
import type { RoomView } from "@/lib/types";
import { GivePhase } from "./room/GivePhase";
import { Lobby } from "./room/Lobby";
import { RevealPhase } from "./room/RevealPhase";
import { WishPhase } from "./room/WishPhase";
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
      {view.phase === "lobby" && (
        <Lobby
          view={view}
          busy={busy}
          onStart={() => act("start")}
          onRemove={(id) => act("remove", { playerId: id })}
          onSettings={(settings) => act("settings", settings)}
        />
      )}
      {view.phase === "wish" && (
        <WishPhase
          view={view}
          busy={busy}
          onChanged={refresh}
          onEndPhase={() => act("end-phase", { phase: "wish" })}
        />
      )}
      {view.phase === "give" && (
        <GivePhase
          view={view}
          busy={busy}
          onChanged={refresh}
          onEndPhase={() => act("end-phase", { phase: "give" })}
        />
      )}
      {view.phase === "done" && (
        <RevealPhase
          view={view}
          busy={busy}
          onStep={(index) => act("reveal", { index })}
          onRestart={() => act("restart")}
        />
      )}
      {error && <p className="error center">{error}</p>}
      {view.phase === "done" && view.reveal && view.reveal.index >= view.reveal.total && (
        <button
          className="btn ghost"
          onClick={() => {
            router.push("/");
            router.refresh();
          }}
        >
          Start a new game
        </button>
      )}
      {view.phase === "lobby" && (
        <button className="btn ghost" onClick={leave} disabled={busy}>
          {view.youAreHost ? "Close room" : "Leave room"}
        </button>
      )}
    </div>
  );
}
