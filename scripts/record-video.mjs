import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import ffmpeg from "ffmpeg-static";
import { chromium } from "playwright";

const run = promisify(execFile);
const viewport = { width: 390, height: 844 };
const stepTimeout = 120_000;

async function launchBrowser() {
  try {
    return await chromium.launch({ channel: "chrome" });
  } catch (error) {
    console.warn("Chrome launch failed. Trying Playwright Chromium.", error.message.split("\n")[0]);
    await run("npx", ["playwright", "install", "chromium"]);
    return chromium.launch();
  }
}

function instrumentPlayback() {
  // Headless Chrome can leave an utterance pending when no voice is available.
  // Let working browser voices finish normally.
  const synth = window.speechSynthesis;
  if (synth) {
    const speak = synth.speak.bind(synth);
    synth.speak = (utterance) => {
      function stopStalledSpeech() {
        synth.cancel();
        utterance.dispatchEvent(new Event("error"));
      }
      let timer = setTimeout(stopStalledSpeech, 2000);
      utterance.addEventListener("start", () => {
        clearTimeout(timer);
        timer = setTimeout(stopStalledSpeech, 5000 + utterance.text.length * 100);
      }, { once: true });
      for (const event of ["end", "error"]) {
        utterance.addEventListener(event, () => clearTimeout(timer), { once: true });
      }
      speak(utterance);
    };
  }

  // Track actual blob playback, including voice previews and looping music.
  const sources = new Map();
  const active = new Map();
  const clips = [];
  const now = () => performance.timeOrigin + performance.now();
  const create = URL.createObjectURL.bind(URL);
  const revoke = URL.revokeObjectURL.bind(URL);

  URL.createObjectURL = (blob) => {
    const url = create(blob);
    if (blob instanceof Blob) sources.set(url, blob);
    return url;
  };
  URL.revokeObjectURL = (url) => {
    sources.delete(url);
    revoke(url);
  };

  function stop(audio) {
    const clip = active.get(audio);
    if (!clip) return;
    clip.end = now();
    active.delete(audio);
  }

  const NativeAudio = window.Audio;
  window.Audio = new Proxy(NativeAudio, {
    construct(Target, args) {
      const audio = new Target(...args);
      audio.addEventListener("playing", () => {
        const blob = sources.get(audio.currentSrc);
        if (!blob || active.has(audio)) return;
        const clip = {
          blob, start: now(), seek: audio.currentTime,
          volume: audio.volume, loop: audio.loop,
        };
        clips.push(clip);
        active.set(audio, clip);
      });
      for (const event of ["pause", "ended", "error", "waiting"]) {
        audio.addEventListener(event, () => stop(audio));
      }
      return audio;
    },
  });

  window.demoAudio = async () => {
    for (const audio of active.keys()) stop(audio);
    return Promise.all(clips.map(async ({ blob, ...timing }) => {
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(",")[1]);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
      return { ...timing, data };
    }));
  };
}

async function playStep(page, id, action) {
  const step = page.locator(`[data-demo-step="${id}"]`);
  const started = Date.now();
  await action(step);
  await page.waitForFunction(
    (id) => ["done", "error"].includes(
      document.querySelector(`[data-demo-step="${id}"]`)?.dataset.demoState,
    ),
    id,
    { timeout: stepTimeout },
  );
  if (await step.getAttribute("data-demo-state") === "error") {
    throw new Error(`Demo step failed: ${id}`);
  }
  const modes = (await step.getAttribute("data-demo-modes"))?.split(" ") ?? [];
  const stub = modes.includes("stub");
  console.log(`Completed ${id}${modes[0] ? ` (${modes.join(", ")})` : ""}`);
  // Offline browser voices can finish immediately. Keep those cards readable.
  await page.waitForTimeout(Math.max(1000, (stub ? 4500 : 0) - (Date.now() - started)));
  return stub;
}

async function record(directory, baseUrl, onlyStep) {
  const browser = await launchBrowser();
  try {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      recordVideo: { dir: directory, size: viewport },
    });
    try {
      await context.addInitScript(instrumentPlayback);
      const page = await context.newPage().catch(async (error) => {
        if (!error.message.includes("install ffmpeg")) throw error;
        await run("npx", ["playwright", "install", "ffmpeg"]);
        return context.newPage();
      });
      await page.goto(new URL("/demo", baseUrl).href);
      const steps = page.locator("[data-demo-step]");
      await steps.first().waitFor();
      const ids = await steps.evaluateAll((buttons) => buttons.map((button) => button.dataset.demoStep));
      if (onlyStep && !ids.includes(onlyStep)) {
        throw new Error(`Unknown step "${onlyStep}". Choose one of: ${ids.join(", ")}`);
      }

      const respect = page.getByRole("main").getByRole("switch", { name: "Respect Mode" });
      const silent = new Set();
      await page.waitForTimeout(1000);
      for (const id of onlyStep ? [onlyStep] : ids) {
        if (id === "respect-mode") {
          if (onlyStep) {
            await respect.click();
          } else if (await playStep(page, "dispatch", () => respect.click())) {
            // Changing the mode replays the selected Dispatch step.
            silent.add("dispatch");
          }
        }
        if (await playStep(page, id, (step) => step.click())) silent.add(id);
      }
      const clips = await page.evaluate(() => window.demoAudio());
      return { video: page.video(), clips, silent };
    } finally {
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

async function mux(recording, directory, output) {
  const { video, clips } = recording;
  const videoPath = await video.path();
  const inputs = ["-i", videoPath, "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"];
  const filters = [];
  // Playwright's WebM timestamps are relative to its recorder creation time.
  const { stdout: metadata } = await run(ffmpeg, [
    "-v", "error", "-i", videoPath, "-map_metadata", "0", "-f", "ffmetadata", "-",
  ]);
  const videoStart = Date.parse(metadata.match(/^creation_time=(.+)$/mi)?.[1]);
  if (clips.length && !Number.isFinite(videoStart)) {
    throw new Error("Playwright's video is missing its start timestamp.");
  }

  for (const [index, clip] of clips.entries()) {
    const file = join(directory, `clip-${index}`);
    const offset = Math.max(0, Math.round(clip.start - videoStart));
    const duration = Math.max(0.001, (clip.end - clip.start) / 1000);
    await writeFile(file, Buffer.from(clip.data, "base64"));
    if (clip.loop) inputs.push("-stream_loop", "-1");
    if (clip.seek > 0) inputs.push("-ss", String(clip.seek));
    inputs.push("-i", file);
    filters.push(`[${index + 2}:a]atrim=duration=${duration},asetpts=PTS-STARTPTS,volume=${clip.volume},adelay=${offset}:all=1[clip${index}]`);
    console.log(`Audio clip ${index + 1} starts at ${(offset / 1000).toFixed(3)}s`);
  }

  const sources = clips.map((_, index) => `[clip${index}]`).join("");
  filters.push(`[1:a]${sources}amix=inputs=${clips.length + 1}:duration=first:normalize=0[audio]`);
  const temporary = join(directory, "demo.mp4");
  await run(ffmpeg, [
    "-hide_banner", "-loglevel", "error", ...inputs,
    "-filter_complex", filters.join(";"), "-map", "0:v:0", "-map", "[audio]",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac",
    "-movflags", "+faststart", "-shortest", temporary,
  ]);
  await rename(temporary, output);
}

async function main() {
  const [option, onlyStep, ...extra] = process.argv.slice(2);
  if (option && (option !== "--step" || !onlyStep || extra.length)) {
    throw new Error("Usage: npm run demo:video -- [--step STEP_ID]");
  }
  const out = resolve("out");
  await mkdir(out, { recursive: true });
  const directory = await mkdtemp(join(out, ".recording-"));
  try {
    const recording = await record(directory, process.env.BASE_URL || "http://localhost:3000", onlyStep);
    if (recording.silent.size) {
      console.warn(`Stub audio is silent in the video for: ${[...recording.silent].join(", ")}. Re-record after B9 with AI_MODE=cached.`);
    }
    const output = join(out, onlyStep ? `polychronis-demo-${onlyStep}.mp4` : "polychronis-demo.mp4");
    await mux(recording, directory, output);
    console.log(`Wrote ${output}`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

await main().catch((error) => {
  console.error(error.stderr || error.message);
  process.exitCode = 1;
});
