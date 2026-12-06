// One-off latency probe for candidate models through the Rork AI proxy.
// Run: cd web && bun --env-file=.env scripts/dev/probe-models.ts
const base = `${process.env.EXPO_PUBLIC_TOOLKIT_URL}/v2/vercel`;
const key = process.env.EXPO_PUBLIC_RORK_TOOLKIT_SECRET_KEY!;
const H = { authorization: `Bearer ${key}`, "content-type": "application/json" };
const sys = `You are Kostas, a wry Athenian flea-market vendor selling an umbrella. Reply ONLY with JSON {"intent":"counter_offer|ask_price|complaint|accept|walk_away|small_talk","offer":number|null,"quantity":number,"line":"one short spoken sentence quoting 24 euros"}.`;
const user = `Customer says: "That handle's scratched. I'll give you twelve."`;
async function chat(model: string) {
  const t = performance.now();
  const r = await fetch(`${base}/v1/chat/completions`, { method: "POST", headers: H, body: JSON.stringify({ model, messages: [{ role: "system", content: sys }, { role: "user", content: user }], max_tokens: 200, temperature: 0.7 }) });
  const j: any = await r.json().catch(() => ({}));
  console.log("LLM", model, r.status, Math.round(performance.now() - t) + "ms", JSON.stringify(j.choices?.[0]?.message?.content ?? j).slice(0, 220));
}
async function tts(model: string, voice: string) {
  const t = performance.now();
  const r = await fetch(`${base}/v4/ai/speech-model`, { method: "POST", headers: { ...H, "ai-model-id": model, "ai-gateway-protocol-version": "0.0.1" }, body: JSON.stringify({ text: "Twenty-four euros, my friend. And for that, it keeps you dry all winter.", voice }) });
  const j: any = await r.json().catch(() => ({}));
  const audio: string | undefined = typeof j.audio === "string" ? j.audio : j.audio?.base64;
  console.log("TTS", model, r.status, Math.round(performance.now() - t) + "ms", "keys=" + Object.keys(j).join(","), audio ? `bytes=${Math.round(audio.length * 0.75)}` : JSON.stringify(j).slice(0, 300), "meta=" + JSON.stringify(j.providerMetadata ?? null).slice(0, 200));
  return audio;
}
async function stt(model: string, audio: string, mediaType: string) {
  const t = performance.now();
  const r = await fetch(`${base}/v4/ai/transcription-model`, { method: "POST", headers: { ...H, "ai-model-id": model, "ai-gateway-protocol-version": "0.0.1" }, body: JSON.stringify({ audio, mediaType }) });
  const j: any = await r.json().catch(() => ({}));
  console.log("STT", model, r.status, Math.round(performance.now() - t) + "ms", JSON.stringify(j.text ?? j).slice(0, 160), "segments=" + (j.segments?.length ?? 0));
}
const which = process.argv[2] ?? "all";
if (which === "all" || which === "llm") {
  for (const m of ["anthropic/claude-haiku-5.5", "openai/gpt-6-luna", "openai/gpt-6-luna-fast", "google/gemini-3.8-flash", "meta/muse-ember", "deepseek/deepseek-v4.1-flash-1017"]) await chat(m).catch((e) => console.log("LLM", m, "ERR", String(e)));
}
if (which === "all" || which === "audio") {
  let sample: string | undefined;
  for (const [m, v] of [["elevenlabs/eleven-v4-turbo", "JBFqnCBsd6RMkjVDRZzb"], ["elevenlabs/eleven-flash-v2.5", "JBFqnCBsd6RMkjVDRZzb"], ["elevenlabs/eleven-v3-conversational", "JBFqnCBsd6RMkjVDRZzb"]] as const) {
    const a = await tts(m, v).catch((e) => (console.log("TTS", m, "ERR", String(e)), undefined));
    sample ??= a;
  }
  if (sample) {
    const bytes = Buffer.from(sample, "base64");
    console.log("magic", bytes.subarray(0, 4).toString("hex"));
    for (const m of ["elevenlabs/scribe-v2", "microsoft/mai-transcribe-2.5", "spacexai/grok-stt", "openai/gpt-4o-mini-transcribe"]) await stt(m, sample, "audio/mpeg").catch((e) => console.log("STT", m, "ERR", String(e)));
  }
}
