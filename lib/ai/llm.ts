import Anthropic from "@anthropic-ai/sdk";

const verdictSchema = {
  type: "object",
  properties: {
    headline: { type: "string" },
    tastingNote: { type: "string" },
    badge: { type: "string" },
  },
  required: ["headline", "tastingNote", "badge"],
  additionalProperties: false,
};

export async function generateVerdict({ system, user }: { system: string; user: string }): Promise<unknown> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("Anthropic API key is missing");

  const client = new Anthropic({ apiKey, timeout: 8_000, maxRetries: 0 });
  const result = await client.beta.messages.create({
    model: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
    system,
    messages: [{ role: "user", content: user }],
    max_tokens: 512,
    output_config: {
      effort: "low",
      format: { type: "json_schema", schema: verdictSchema },
    },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  }, { signal: AbortSignal.timeout(8_000) });

  if (result.stop_reason !== "end_turn") return null;
  const output = result.content.find((block) => block.type === "text");
  return output ? JSON.parse(output.text) : null;
}
