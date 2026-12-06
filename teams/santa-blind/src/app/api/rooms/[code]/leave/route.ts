import { leaveRoom } from "@/lib/lobby";
import { clearToken, handle, readToken } from "@/lib/http";
import { getStore } from "@/lib/store";

/** Leave the lobby. If the host leaves, the room closes. */
export async function POST(_request: Request, ctx: RouteContext<"/api/rooms/[code]/leave">) {
  return handle(async () => {
    const { code } = await ctx.params;
    const result = await leaveRoom(getStore(), code, await readToken());
    await clearToken();
    return result;
  });
}
