import { mkdir, stat, writeFile } from "node:fs/promises";
import { registerHooks } from "node:module";
import { dirname, extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import nextEnv from "@next/env";
import { cacheKey } from "../lib/ai/audio.ts";
import { respectful } from "../lib/ai/tags.ts";
import { speechPrompt } from "../lib/ai/dialogue.ts";
import { ttsModel } from "../lib/ai/elevenlabs.ts";
import { eulogyPrompt } from "../lib/ai/eulogy.ts";
import { verdictPrompt } from "../lib/ai/verdict.ts";

const root = new URL("../", import.meta.url);
const rootPath = fileURLToPath(root);
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    const target = specifier.startsWith("@/")
      ? new URL(`${specifier.slice(2)}.ts`, root).href
      : specifier;
    const extensionlessImport = context.parentURL?.endsWith(".ts") &&
      specifier.startsWith(".") && !extname(specifier);
    return nextResolve(extensionlessImport ? `${target}.ts` : target, context);
  },
});
const { itemById } = await import("../data/index.ts");
const { demoSteps } = await import("../data/demo.ts");
const { describeVoice, voiceCacheKey } = await import("../lib/ai/voices.ts");
hooks.deregister();

function cacheTarget({ route, body }) {
  switch (route) {
    case "/api/verdict": {
      const item = itemById(body.itemId);
      if (!item) throw new Error(`Unknown demo item: ${body.itemId}`);
      const { smile, elegance, drama, energy, ageBand } = body.persona;
      const prompt = verdictPrompt(item, { smile, elegance, drama, energy, ageBand }, body.ceremony, body.respectMode);
      return ["verdict", cacheKey([item.id, prompt.system, prompt.user]), "json"];
    }
    case "/api/tts": {
      const speech = body.respectMode ? respectful(body.text) : body.text;
      const voiceId = body.voiceId ?? process.env.ELEVENLABS_VOICE_ID ?? "";
      return ["tts", cacheKey([speech, voiceId, ttsModel()]), "mp3"];
    }
    case "/api/music":
    case "/api/sfx":
      return [route.slice(5), cacheKey([body.prompt.trim(), String(body.seconds)]), "mp3"];
    case "/api/dialogue": {
      const prompt = speechPrompt(body.keywords, body.style, body.respectMode);
      return ["dialogue", cacheKey([prompt.system, prompt.user]), body.format === "audio" ? "mp3" : "json"];
    }
    case "/api/eulogy": {
      if (body.respectMode) return null;
      const prompt = eulogyPrompt(body.name, body.facts, body.style, false);
      return ["eulogy", cacheKey([prompt.system, prompt.user]), "txt"];
    }
    case "/api/voice-design":
      return ["voices", voiceCacheKey(body.purpose, describeVoice(body.persona, body.purpose)), "json"];
    default:
      throw new Error(`Unsupported demo route: ${route}`);
  }
}

async function fileExists(path) {
  try {
    return (await stat(path)).isFile();
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

async function getRecording(base, { route, body }, extension) {
  const response = await fetch(new URL(route, base), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  if (!extension) {
    const { text } = await response.json();
    if (typeof text !== "string" || !text.trim()) throw new Error("Missing Respect Mode eulogy");
    return;
  }

  if (extension === "mp3") {
    const mode = response.headers.get("x-ai-mode");
    const audio = Buffer.from(await response.arrayBuffer());
    if (mode !== "live" || !response.headers.get("content-type")?.startsWith("audio/mpeg") || !audio.length) {
      throw new Error(`Expected live MP3 (received ${mode ?? "unknown"} mode)`);
    }
    return audio;
  }

  const result = await response.json();
  const mode = response.headers.get("x-ai-mode") ?? result.mode;
  if (mode !== "live") throw new Error(`Expected live output (received ${mode ?? "unknown"} mode)`);
  return extension === "txt" ? `${result.text}\n` : `${JSON.stringify(result, null, 2)}\n`;
}

async function main() {
  const { values } = parseArgs({
    options: {
      base: { type: "string", default: "http://localhost:3000" },
      "dry-run": { type: "boolean" },
      record: { type: "boolean" },
      force: { type: "boolean" },
    },
  });
  if (values["dry-run"] && values.record) throw new Error("Choose either --dry-run or --record");

  const base = new URL(values.base);
  nextEnv.loadEnvConfig(rootPath);
  const rows = [];

  for (const step of demoSteps) {
    for (const call of step.calls) {
      const target = cacheTarget(call);
      const path = target && join(rootPath, "public", "cache", target[0], `${target[1]}.${target[2]}`);
      const row = {
        step: step.id,
        route: call.route,
        respect: call.body.respectMode ?? "",
        cache: path ? relative(rootPath, path) : "— (Respect Mode bypasses cache)",
        status: "dry-run",
      };
      rows.push(row);
      if (!values.record) continue;

      try {
        if (path && !values.force && await fileExists(path)) {
          row.status = "skipped";
          continue;
        }
        const data = await getRecording(base, call, target?.[2]);
        if (path) {
          await mkdir(dirname(path), { recursive: true });
          await writeFile(path, data, { flag: values.force ? "w" : "wx" });
        }
        row.status = path ? "recorded" : "verified";
      } catch (error) {
        row.status = `failed: ${error.message}`;
        process.exitCode = 1;
      }
    }
  }

  console.table(rows);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
