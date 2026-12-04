import { viewRoom } from "@/lib/lobby";
import { handle, readToken } from "@/lib/http";
import { getStore } from "@/lib/store";

/** The caller's view of the room. Polled by the room page; also marks the caller online. */
export async function GET(_request: Request, ctx: RouteContext<"/api/rooms/[code]">) {
  return handle(async () => {
    const { code } = await ctx.params;
    return viewRoom(getStore(), code, await readToken());
  });
}
