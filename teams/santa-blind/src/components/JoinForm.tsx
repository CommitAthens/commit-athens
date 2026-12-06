"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/client";
import { NameField } from "./NameField";

/** Shown to someone who opens an invite link for a room they're not in yet. */
export function JoinForm({ code }: { code: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`/api/rooms/${code}/join`, { name });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={join}>
      <p className="muted center">You&apos;re invited to room</p>
      <p className="room-code">{code}</p>
      <NameField value={name} onChange={setName} autoFocus />
      {error && <p className="error">{error}</p>}
      <button className="btn primary" disabled={busy}>
        {busy ? "Joining…" : "Join"}
      </button>
      <Link className="btn ghost small back" href="/">
        Not this room?
      </Link>
    </form>
  );
}
