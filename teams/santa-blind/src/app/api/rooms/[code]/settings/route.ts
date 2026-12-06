import { updateSettings } from "@/lib/game";
import { handle, readJson, readToken } from "@/lib/http";
import { getStore } from "@/lib/store";

/** Host only, lobby only: timer settings. Body: { timerEnabled?, phaseSeconds? } */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/settings">) {
  return handle(async () => {
    const { code } = await ctx.params;
    const body = await readJson(request);
    return { settings: await updateSettings(getStore(), code, await readToken(), body) };
  });
}
