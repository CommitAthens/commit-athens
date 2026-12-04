import { endGivePhase, endWishPhase } from "@/lib/game";
import { handle, readJson, readToken } from "@/lib/http";
import { getStore } from "@/lib/store";

/**
 * Host only: end the current phase now. Body: { phase: "wish" | "give" } names the
 * phase being ended, so a double tap can't end Phase 2 by accident. Defaults to "wish".
 */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/end-phase">) {
  return handle(async () => {
    const { code } = await ctx.params;
    const { phase } = await readJson(request);
    const end = phase === "give" ? endGivePhase : endWishPhase;
    const room = await end(getStore(), code, await readToken());
    return { phase: room.phase };
  });
}
