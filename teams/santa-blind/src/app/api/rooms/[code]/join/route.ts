import { joinRoom } from "@/lib/lobby";
import { handle, rateLimit, readJson, readToken, writeToken } from "@/lib/http";
import { getStore } from "@/lib/store";

/** Join a room that hasn't started yet. Body: { name } */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/join">) {
  return handle(async () => {
    await rateLimit("join");
    const { code } = await ctx.params;
    const { name } = await readJson(request);
    const { room, session } = await joinRoom(getStore(), code, name, await readToken());
    await writeToken(session.token);
    return { code: room.code };
  });
}
