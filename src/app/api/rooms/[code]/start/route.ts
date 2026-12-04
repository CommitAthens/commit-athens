import { startGame } from "@/lib/lobby";
import { handle, readToken } from "@/lib/http";
import { getStore } from "@/lib/store";

/** Host only: lock the room and begin Phase 1. */
export async function POST(_request: Request, ctx: RouteContext<"/api/rooms/[code]/start">) {
  return handle(async () => {
    const { code } = await ctx.params;
    const room = await startGame(getStore(), code, await readToken());
    return { phase: room.phase };
  });
}
