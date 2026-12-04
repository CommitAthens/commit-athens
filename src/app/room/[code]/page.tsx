import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { JoinForm } from "@/components/JoinForm";
import { RoomClient } from "@/components/RoomClient";
import { readToken } from "@/lib/http";
import { currentSession, initialView, isFinished } from "@/lib/lobby";
import { getStore } from "@/lib/store";
import { normalizeCode } from "@/lib/text";

export default function RoomPage({ params }: PageProps<"/room/[code]">) {
  return (
    <Suspense fallback={<p className="muted center">Loading room…</p>}>
      <Room params={params} />
    </Suspense>
  );
}

async function Room({ params }: { params: Promise<{ code: string }> }) {
  await connection(); // per-request: reads the session and room from the store
  const raw = (await params).code;
  const code = normalizeCode(raw);
  if (!code) return <Notice title="Room not found" body="That doesn't look like a room code." />;
  if (code !== raw) redirect(`/room/${code}`);

  const store = getStore();
  const current = await currentSession(store, await readToken());

  // Already seated here: this is how a refreshed or reopened page gets back in.
  if (current?.room.code === code) {
    return <RoomClient initial={await initialView(store, current.session, current.room)} />;
  }

  // Seated in another game still in play. A finished game doesn't stop you joining this one.
  if (current && !isFinished(current.room)) {
    return (
      <Notice
        title={`You're in room ${current.room.code}`}
        body="You can only be in one room at a time."
        action={{ href: `/room/${current.room.code}`, label: `Back to room ${current.room.code}` }}
      />
    );
  }

  const room = await store.getRoom(code);
  if (!room) return <Notice title="Room not found" body="It may have closed or expired." />;
  if (room.phase !== "lobby") {
    return <Notice title="This game has already started" body="New players can't join a game in progress." />;
  }
  return <JoinForm code={code} />;
}

function Notice({
  title,
  body,
  action = { href: "/", label: "Go to the start page" },
}: {
  title: string;
  body: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="card center">
      <h2>{title}</h2>
      <p className="muted">{body}</p>
      <Link className="btn" href={action.href}>
        {action.label}
      </Link>
    </div>
  );
}
