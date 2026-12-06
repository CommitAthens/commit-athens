import { restartGame } from "@/lib/game";
import { handle, readToken } from "@/lib/http";
import { getStore } from "@/lib/store";

/** Host only, once the game is over: back to the lobby with the same players. */
export async function POST(_request: Request, ctx: RouteContext<"/api/rooms/[code]/restart">) {
  return handle(async () => {
    const { code } = await ctx.params;
    const room = await restartGame(getStore(), code, await readToken());
    return { phase: room.phase };
  });
}
