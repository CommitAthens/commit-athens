import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { HomeForms } from "@/components/HomeForms";
import { readToken } from "@/lib/http";
import { currentSession } from "@/lib/lobby";
import { getStore } from "@/lib/store";

export default function Home() {
  return (
    <>
      <header className="hero">
        <h1>🎅 Santa Blind</h1>
        <p>Wish for a gift. Then guess what everyone else would want.</p>
      </header>
      <Suspense fallback={<p className="muted center">Loading…</p>}>
        <HomeGate />
      </Suspense>
    </>
  );
}

/** A player who is still in a room always goes straight back to it. */
async function HomeGate() {
  await connection(); // per-request: reads the session from the store
  const current = await currentSession(getStore(), await readToken());
  if (current) redirect(`/room/${current.room.code}`);
  return <HomeForms />;
}
