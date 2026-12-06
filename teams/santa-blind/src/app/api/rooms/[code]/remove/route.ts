import { removePlayer } from "@/lib/lobby";
import { handle, readJson, readToken } from "@/lib/http";
import { getStore } from "@/lib/store";

/** Host only, lobby only: remove a player. Body: { playerId } */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/remove">) {
  return handle(async () => {
    const { code } = await ctx.params;
    const { playerId } = await readJson(request);
    await removePlayer(getStore(), code, await readToken(), playerId);
    return { ok: true };
  });
}
