import { saveGifts } from "@/lib/game";
import { handle, readJson, readToken } from "@/lib/http";
import { getStore } from "@/lib/store";

/** Save gifts the caller gives (drafts, or done). Body: { gifts: { [playerId]: text }, done } */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/gifts">) {
  return handle(async () => {
    const { code } = await ctx.params;
    const body = await readJson(request);
    const room = await saveGifts(getStore(), code, await readToken(), body);
    return { phase: room.phase };
  });
}
