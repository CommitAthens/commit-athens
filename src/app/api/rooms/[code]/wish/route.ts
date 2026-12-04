import { saveWish } from "@/lib/game";
import { handle, readJson, readToken } from "@/lib/http";
import { getStore } from "@/lib/store";

/** Save the caller's wish (a draft, or done). Body: { text, done } */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/wish">) {
  return handle(async () => {
    const { code } = await ctx.params;
    const body = await readJson(request);
    const room = await saveWish(getStore(), code, await readToken(), body);
    return { phase: room.phase };
  });
}
