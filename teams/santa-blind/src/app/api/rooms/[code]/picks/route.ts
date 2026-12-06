import { savePicks } from "@/lib/game";
import { handle, readJson, readToken } from "@/lib/http";
import { getStore } from "@/lib/store";

/** Save the caller's Phase 2 answers (drafts, or done). Body: { picks: { [playerId]: giftId }, done } */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/picks">) {
  return handle(async () => {
    const { code } = await ctx.params;
    const body = await readJson(request);
    const room = await savePicks(getStore(), code, await readToken(), body);
    return { phase: room.phase };
  });
}
