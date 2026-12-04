import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { HomeForms } from "@/components/HomeForms";
import { readToken } from "@/lib/http";
import Link from "next/link";
import { currentSession, isFinished } from "@/lib/lobby";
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

/**
 * A player whose game is still in play always goes straight back to it. Once their
 * game is finished they get the start page, free to host or join a new room, with a
 * link back to the last game's results.
 */
async function HomeGate() {
  await connection(); // per-request: reads the session from the store
  const current = await currentSession(getStore(), await readToken());
  if (current && !isFinished(current.room)) redirect(`/room/${current.room.code}`);
  return (
    <>
      <HomeForms />
      {current && (
        <p className="last-game small center">
          <Link href={`/room/${current.room.code}`}>See your last game (room {current.room.code})</Link>
        </p>
      )}
    </>
  );
}
