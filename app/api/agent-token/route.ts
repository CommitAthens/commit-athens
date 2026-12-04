import { getMode } from "@/lib/ai/mode";

const headers = { "Cache-Control": "no-store" };

export async function GET() {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  const agentId = process.env.ELEVENLABS_AGENT_ID?.trim();

  if (getMode() === "live" && apiKey && agentId) {
    try {
      const url = new URL("https://api.elevenlabs.io/v1/convai/conversation/token");
      url.searchParams.set("agent_id", agentId);
      const response = await fetch(url, {
        headers: { "xi-api-key": apiKey },
        cache: "no-store",
        signal: AbortSignal.timeout(5_000),
      });

      if (response.ok) {
        const { token } = await response.json();
        if (typeof token === "string" && token.trim()) {
          return Response.json({ mode: "live", token }, { headers });
        }
      }
    } catch {
      // Continue with text chat when ElevenLabs is unavailable.
    }
  }

  return Response.json({ mode: "stub", token: null }, { headers });
}
