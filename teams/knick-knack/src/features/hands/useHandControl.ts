import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import { useEffect, useRef, useState } from "react";
import { getObjectState, setObjectState } from "../../shared/objectState";
import { gestureFromLandmarks, smooth } from "./gesture";

// Served from public/mediapipe (copied by scripts/setup-assets.mjs on npm install).
const WASM_URL = "/mediapipe/wasm";
const LOCAL_MODEL_URL = "/mediapipe/hand_landmarker.task";
const REMOTE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

async function createLandmarker() {
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  const attempts = [
    { modelAssetPath: LOCAL_MODEL_URL, delegate: "GPU" },
    { modelAssetPath: LOCAL_MODEL_URL, delegate: "CPU" },
    { modelAssetPath: REMOTE_MODEL_URL, delegate: "GPU" },
    { modelAssetPath: REMOTE_MODEL_URL, delegate: "CPU" },
  ] as const;
  let lastError: unknown;
  for (const baseOptions of attempts) {
    try {
      return await HandLandmarker.createFromOptions(fileset, {
        baseOptions,
        runningMode: "VIDEO",
        numHands: 1,
      });
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

const ALPHA_POS = 0.35;
const ALPHA_SCALE = 0.2;

export type HandStatus = "starting" | "tracking" | "no-hand" | "unavailable";

/**
 * Starts the webcam + MediaPipe and writes the gesture into objectState every frame.
 * Returns the <video> ref (render it for a mirror preview) and a status for the UI.
 * Owner: Person 2.
 */
export function useHandControl(enabled: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<HandStatus>("starting");

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let raf = 0;
    let stream: MediaStream | null = null;
    let landmarker: HandLandmarker | null = null;
    let lastStatus: HandStatus = "starting";
    const report = (s: HandStatus) => {
      if (s !== lastStatus) {
        lastStatus = s;
        setStatus(s);
      }
    };

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 },
        });
        const video = videoRef.current;
        // Cleanup may already have run while we awaited (e.g. React StrictMode remount).
        if (cancelled || !video) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        video.srcObject = stream;
        await video.play();

        landmarker = await createLandmarker();
        if (cancelled) {
          landmarker.close();
          return;
        }

        let lastVideoTime = -1;
        const loop = () => {
          if (cancelled || !landmarker) return;
          if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
            lastVideoTime = video.currentTime;
            let result;
            try {
              result = landmarker.detectForVideo(video, performance.now());
            } catch (err) {
              console.warn(
                "[hands] detection failed, mouse fallback only",
                err,
              );
              report("unavailable");
              return;
            }
            const g = result.landmarks[0]
              ? gestureFromLandmarks(result.landmarks[0])
              : null;
            if (g) {
              const s = getObjectState();
              setObjectState(
                {
                  x: smooth(s.x, g.x, ALPHA_POS),
                  y: smooth(s.y, g.y, ALPHA_POS),
                  scale: smooth(s.scale, g.scale, ALPHA_SCALE),
                },
                "hand",
              );
              report("tracking");
            } else {
              report("no-hand"); // object stays where it was
            }
          }
          raf = requestAnimationFrame(loop);
        };
        loop();
      } catch (err) {
        console.warn(
          "[hands] hand tracking unavailable, mouse fallback only",
          err,
        );
        if (!cancelled) report("unavailable");
      }
    }
    void start();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      landmarker?.close();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [enabled]);

  return { videoRef, status };
}
