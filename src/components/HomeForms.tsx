"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/client";
import { CODE_LENGTH, NAME_MAX } from "@/lib/config";
import { NameField } from "./NameField";

export function HomeForms() {
  const router = useRouter();
  const [hostName, setHostName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [joinName, setJoinName] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState<{ form: "create" | "join"; message: string } | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy("create");
    setError(null);
    try {
      const { code } = await api<{ code: string }>("/api/rooms", { name: hostName });
      router.push(`/room/${code}`);
    } catch (err) {
      setError({ form: "create", message: errorMessage(err) });
      setBusy(null);
    }
  }

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setBusy("join");
    setError(null);
    try {
      const code = joinCode.trim().toUpperCase();
      await api(`/api/rooms/${encodeURIComponent(code)}/join`, { name: joinName });
      router.push(`/room/${code}`);
    } catch (err) {
      setError({ form: "join", message: errorMessage(err) });
      setBusy(null);
    }
  }

  return (
    <div className="stack">
      <form className="card" onSubmit={join}>
        <h2>Join a room</h2>
        <label className="field">
          <span>Room code</span>
          <input
            className="code-input"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            maxLength={CODE_LENGTH}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            placeholder="ABCDE"
            required
          />
        </label>
        <NameField value={joinName} onChange={setJoinName} />
        {error?.form === "join" && <p className="error">{error.message}</p>}
        <button className="btn primary" disabled={busy !== null}>
          {busy === "join" ? "Joining…" : "Join"}
        </button>
      </form>

      <form className="card" onSubmit={create}>
        <h2>Host a new room</h2>
        <p className="muted">You&apos;ll get a code to share. Keep this screen open until the game ends.</p>
        <NameField value={hostName} onChange={setHostName} />
        {error?.form === "create" && <p className="error">{error.message}</p>}
        <button className="btn" disabled={busy !== null}>
          {busy === "create" ? "Creating…" : "Create room"}
        </button>
      </form>
      <p className="muted small center">Names can be up to {NAME_MAX} characters.</p>
    </div>
  );
}
