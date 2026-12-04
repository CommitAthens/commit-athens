"use client";

import type { FaceLandmarkerResult, NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { Persona } from "../../types";
import { personaFromLandmarks } from "./persona";

export type FaceResult = {
  persona: Persona;
  box: { x: number; y: number; w: number; h: number };
  landmarks: NormalizedLandmark[];
  blendshapes: Record<string, number>;
};

export type FaceScanner = {
  scanImage(img: HTMLImageElement | HTMLCanvasElement | ImageBitmap): FaceResult[];
  scanVideoFrame(video: HTMLVideoElement, timestampMs: number): FaceResult[];
  close(): void;
};

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function parseFaces(result: FaceLandmarkerResult, width: number, height: number): FaceResult[] {
  return result.faceLandmarks.map((landmarks, index) => {
    const blendshapes = Object.fromEntries(
      (result.faceBlendshapes[index]?.categories ?? []).map(
        ({ categoryName, score }) => [categoryName, score],
      ),
    );
    const xs = landmarks.map(({ x }) => x);
    const ys = landmarks.map(({ y }) => y);
    const x = clamp(Math.min(...xs));
    const y = clamp(Math.min(...ys));

    return {
      persona: personaFromLandmarks(
        landmarks.map(({ x, y, z }) => ({ x: x * width, y: y * height, z })),
        blendshapes,
      ),
      box: { x, y, w: clamp(Math.max(...xs)) - x, h: clamp(Math.max(...ys)) - y },
      landmarks,
      blendshapes,
    };
  });
}

export async function createFaceScanner(opts?: { maxFaces?: number }): Promise<FaceScanner> {
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks("/models/wasm");
  // Both entry points scan independent snapshots and can share one graph.
  const scanner = await FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: "/models/face_landmarker.task" },
    numFaces: opts?.maxFaces ?? 1,
    outputFaceBlendshapes: true,
    runningMode: "IMAGE",
  });
  let closed = false;
  return {
    scanImage: (img) => {
      const width = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
      const height = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
      return parseFaces(scanner.detect(img), width, height);
    },
    scanVideoFrame: (frame) => parseFaces(scanner.detect(frame), frame.videoWidth, frame.videoHeight),
    close: () => {
      if (closed) return;
      closed = true;
      scanner.close();
    },
  };
}

export async function startCamera(video: HTMLVideoElement): Promise<() => void> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera access requires a supported browser on HTTPS or localhost.");
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: "user" },
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "NotAllowedError" || error.name === "PermissionDeniedError")) {
      throw new Error("Camera permission was denied. Allow camera access in your browser and try again.");
    }
    throw error;
  }

  const stop = () => {
    for (const track of stream.getTracks()) track.stop();
    if (video.srcObject === stream) video.srcObject = null;
  };

  try {
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
    return stop;
  } catch (error) {
    stop();
    throw error;
  }
}
