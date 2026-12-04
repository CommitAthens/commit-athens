import { setReveal } from "@/lib/game";
import { handle, readJson, readToken } from "@/lib/http";
import { getStore } from "@/lib/store";

/** Host only: move the reveal to a step. Body: { index } */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/reveal">) {
  return handle(async () => {
    const { code } = await ctx.params;
    const body = await readJson(request);
    const room = await setReveal(getStore(), code, await readToken(), body);
    return { revealIndex: room.revealIndex };
  });
}
