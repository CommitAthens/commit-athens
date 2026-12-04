import { createRoom } from "@/lib/lobby";
import { handle, rateLimit, readJson, readToken, writeToken } from "@/lib/http";
import { getStore } from "@/lib/store";

/** Create a room. The caller becomes its host. Body: { name } */
export async function POST(request: Request) {
  return handle(async () => {
    await rateLimit("create");
    const { name } = await readJson(request);
    const { room, session } = await createRoom(getStore(), name, await readToken());
    await writeToken(session.token);
    return { code: room.code };
  });
}
