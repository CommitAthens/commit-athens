import { endWishPhase } from "@/lib/game";
import { handle, readToken } from "@/lib/http";
import { getStore } from "@/lib/store";

/** Host only: end Phase 1 now. */
export async function POST(_request: Request, ctx: RouteContext<"/api/rooms/[code]/end-phase">) {
  return handle(async () => {
    const { code } = await ctx.params;
    const room = await endWishPhase(getStore(), code, await readToken());
    return { phase: room.phase };
  });
}
