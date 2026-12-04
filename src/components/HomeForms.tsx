"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/client";
import { CODE_LENGTH } from "@/lib/config";
import { normalizeCode } from "@/lib/text";
import { NameField } from "./NameField";

type Mode = "choose" | "join" | "host";

/**
 * The landing page: pick Join or Host.
 * Join asks only for the code, then opens the room's name prompt (the same screen a
 * QR code or invite link opens). Host asks for a name and creates the room.
 */
export function HomeForms() {
  const [mode, setMode] = useState<Mode>("choose");

  if (mode === "join") return <JoinWithCode onBack={() => setMode("choose")} />;
  if (mode === "host") return <HostRoom onBack={() => setMode("choose")} />;
  return (
    <div className="stack">
      <button className="btn primary big choice" onClick={() => setMode("join")}>
        Join a game
      </button>
      <button className="btn big choice" onClick={() => setMode("host")}>
        Host a game
      </button>
    </div>
  );
}

function JoinWithCode({ onBack }: { onBack: () => void }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [going, setGoing] = useState(false);

  function go(raw: string) {
    const normalized = normalizeCode(raw);
    if (!normalized) {
      setError("Room codes are 5 letters and numbers.");
      return;
    }
    setGoing(true);
    router.push(`/room/${normalized}`);
  }

  return (
    <form
      className="card"
      onSubmit={(e) => {
        e.preventDefault();
        go(code);
      }}
    >
      <h2>Join a game</h2>
      <label className="field">
        <span>Room code</span>
        <input
          className="code-input"
          value={code}
          onChange={(e) => {
            const next = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH);
            setCode(next);
            setError(null);
            // Go as soon as a full, valid code is typed.
            if (next.length === CODE_LENGTH && normalizeCode(next)) go(next);
          }}
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="ABCDE"
          autoFocus
          required
        />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="btn primary" disabled={going || code.length < CODE_LENGTH}>
        {going ? "Opening…" : "Continue"}
      </button>
      <button type="button" className="btn ghost small back" onClick={onBack}>
        ← Back
      </button>
    </form>
  );
}

function HostRoom({ onBack }: { onBack: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { code } = await api<{ code: string }>("/api/rooms", { name });
      router.push(`/room/${code}`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={create}>
      <h2>Host a game</h2>
      <NameField value={name} onChange={setName} autoFocus />
      {error && <p className="error">{error}</p>}
      <button className="btn primary" disabled={busy}>
        {busy ? "Creating…" : "Create room"}
      </button>
      <p className="muted small">You&apos;ll get a code and a QR code to share. Keep this screen open until the game ends.</p>
      <button type="button" className="btn ghost small back" onClick={onBack}>
        ← Back
      </button>
    </form>
  );
}
