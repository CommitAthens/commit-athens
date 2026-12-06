import { FIRST_MESSAGE, POLYCHRONIS_PROMPT } from "../lib/agent/prompt.ts";
import { clientTools } from "../lib/agent/tools.ts";

try {
  process.loadEnvFile(".env.local");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
const agentId = process.env.ELEVENLABS_AGENT_ID?.trim();
const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim();
const ttsModel = process.env.ELEVENLABS_AGENT_TTS_MODEL?.trim() || "eleven_v4_turbo";
const agentPath = agentId ? `/agents/${encodeURIComponent(agentId)}` : "/agents/create";
const agentMethod = agentId ? "PATCH" : "POST";
const toolPayloads = Object.values(clientTools).map((tool) => ({
  tool_config: { ...tool, type: "client", expects_response: true },
}));

function agentPayload(toolIds) {
  return {
    ...(!agentId && { name: "Polychronis", platform_settings: { auth: { enable_auth: true } } }),
    conversation_config: {
      agent: {
        first_message: FIRST_MESSAGE,
        prompt: { prompt: POLYCHRONIS_PROMPT, tool_ids: toolIds },
        dynamic_variables: { dynamic_variable_placeholders: { respect_mode: "false" } },
      },
      tts: { voice_id: voiceId || "<ELEVENLABS_VOICE_ID>", model_id: ttsModel },
    },
  };
}

async function request(method, path, body) {
  const response = await fetch(`https://api.elevenlabs.io/v1/convai${path}`, {
    method,
    headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`${method} ${path} returned HTTP ${response.status}`);
  return response.json();
}

async function listAgentTools() {
  const tools = new Map();
  const params = new URLSearchParams({ used_by_agent_id: agentId, page_size: "100" });
  while (true) {
    const page = await request("GET", `/tools?${params}`);
    for (const { id, tool_config: config } of page.tools) {
      if (config.type === "client") tools.set(config.name, id);
    }
    if (!page.has_more || !page.next_cursor) return tools;
    params.set("cursor", page.next_cursor);
  }
}

async function setup() {
  if (!apiKey) {
    console.log("ELEVENLABS_API_KEY is unset. Planned requests (tool IDs resolve during setup):");
    console.log(JSON.stringify({
      tools: toolPayloads.map((body) => ({
        method: "POST",
        path: "/v1/convai/tools",
        body,
      })),
      agent: {
        method: agentMethod,
        path: `/v1/convai${agentPath}`,
        body: agentPayload(toolPayloads.map(({ tool_config }) => `<tool ID for ${tool_config.name}>`)),
      },
    }, null, 2));
    return;
  }
  if (!voiceId) throw new Error("Set ELEVENLABS_VOICE_ID before running live setup.");

  const existingTools = agentId ? await listAgentTools() : new Map();
  const toolIds = [];
  for (const body of toolPayloads) {
    const existingId = existingTools.get(body.tool_config.name);
    const tool = existingId
      ? await request("PATCH", `/tools/${encodeURIComponent(existingId)}`, body)
      : await request("POST", "/tools", body);
    if (!tool.id) throw new Error(`The API did not return an ID for ${body.tool_config.name}`);
    toolIds.push(tool.id);
  }

  const agent = await request(agentMethod, agentPath, agentPayload(toolIds));
  if (!agent.agent_id) throw new Error("The API did not return an agent ID.");
  console.log(`ELEVENLABS_AGENT_ID=${agent.agent_id}`);
}

try {
  await setup();
} catch (error) {
  console.error(`Agent setup failed: ${error.message}`);
  process.exitCode = 1;
}
