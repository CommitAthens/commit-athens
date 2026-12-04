import type { Expression } from "./types";

// The facecam. Frames from the camera are read here, in the browser, by an on-device face model, and are never
// uploaded or stored. The only thing that leaves this module is a one-word label for the current expression.
// The model's runtime files are downloaded (nothing is sent with that request but the request itself).
const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm";
const MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

export type CamState = "off" | "starting" | "on" | "denied" | "unavailable";

interface Landmarker {
  detectForVideo(video: HTMLVideoElement, ts: number): { faceBlendshapes?: { categories: { categoryName: string; score: number }[] }[] };
  close(): void;
}

let modelPromise: Promise<Landmarker | null> | null = null;
function loadModel(): Promise<Landmarker | null> {
  modelPromise ??= (async () => {
    try {
      const vision = await import("@mediapipe/tasks-vision");
      const files = await vision.FilesetResolver.forVisionTasks(WASM);
      const make = (delegate: "GPU" | "CPU") =>
        vision.FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true });
      try {
        return (await make("GPU")) as unknown as Landmarker;
      } catch {
        return (await make("CPU")) as unknown as Landmarker;
      }
    } catch {
      modelPromise = null;
      return null;
    }
  })();
  return modelPromise;
}

export function classify(shapes: Record<string, number>): Expression {
  const avg = (a: string, b: string) => ((shapes[a] ?? 0) + (shapes[b] ?? 0)) / 2;
  const smile = avg("mouthSmileLeft", "mouthSmileRight");
  const browUp = Math.max(shapes.browInnerUp ?? 0, avg("browOuterUpLeft", "browOuterUpRight"));
  const browDown = avg("browDownLeft", "browDownRight");
  const frown = avg("mouthFrownLeft", "mouthFrownRight");
  if (smile > 0.42) return "smiling";
  if (browDown > 0.38 || frown > 0.3) return "frowning";
  if (browUp > 0.48) return "raised";
  return "neutral";
}

export class Facecam {
  state: CamState = "off";
  /** null while no face is in view or the face model has not loaded. */
  label: Expression | null = null;
  modelReady = false;
  private stream: MediaStream | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private recent: Expression[] = [];
  private run = 0;

  constructor(private onChange: () => void) {}

  private set(state: CamState) {
    this.state = state;
    this.onChange();
  }

  async start(video: HTMLVideoElement): Promise<void> {
    if (this.state === "on" || this.state === "starting") return;
    const run = ++this.run;
    if (!navigator.mediaDevices?.getUserMedia) return this.set("unavailable");
    this.set("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 480 }, height: { ideal: 360 }, facingMode: "user" }, audio: false });
      if (run !== this.run) return stream.getTracks().forEach((t) => t.stop());
      this.stream = stream;
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      await video.play().catch(() => undefined);
      this.set("on");
    } catch (e) {
      if (run !== this.run) return;
      const name = e instanceof DOMException ? e.name : "";
      return this.set(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable");
    }
    const model = await loadModel();
    if (run !== this.run || !model) return;
    this.modelReady = true;
    this.onChange();
    let last = -1;
    this.timer = setInterval(() => {
      if (document.hidden || video.readyState < 2 || video.currentTime === last) return;
      last = video.currentTime;
      try {
        const r = model.detectForVideo(video, performance.now());
        const cats = r.faceBlendshapes?.[0]?.categories;
        let next: Expression | null = null;
        if (cats) {
          const shapes: Record<string, number> = {};
          for (const c of cats) shapes[c.categoryName] = c.score;
          this.recent.push(classify(shapes));
          if (this.recent.length > 6) this.recent.shift();
          const counts = new Map<Expression, number>();
          for (const e of this.recent) counts.set(e, (counts.get(e) ?? 0) + 1);
          next = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]![0];
        } else this.recent = [];
        if (next !== this.label) {
          this.label = next;
          this.onChange();
        }
      } catch {
        /* a dropped frame is fine */
      }
    }, 125);
  }

  stop(video?: HTMLVideoElement | null) {
    this.run++;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (video) video.srcObject = null;
    this.label = null;
    this.recent = [];
    this.set("off");
  }
}
