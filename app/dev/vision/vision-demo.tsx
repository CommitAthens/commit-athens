"use client";

import { useEffect, useRef, useState } from "react";
import { auntScore } from "@/lib/vision/aunt";
import { createFaceScanner, startCamera, type FaceResult } from "@/lib/vision/browser";

function draw(canvas: HTMLCanvasElement, source: CanvasImageSource, width: number, height: number, faces: FaceResult[]) {
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not draw the camera or photo preview.");

  context.drawImage(source, 0, 0, width, height);
  context.strokeStyle = "#BFE3FF";
  context.lineWidth = Math.max(2, width / 240);
  faces.forEach(({ box }, index) => {
    context.strokeRect(box.x * width, box.y * height, box.w * width, box.h * height);
    context.fillStyle = "#FFF9F2";
    context.font = `bold ${Math.max(14, width / 36)}px sans-serif`;
    context.fillText(String(index + 1), box.x * width + 4, box.y * height + 20);
  });
}

export default function VisionDemo() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stopRef = useRef<() => void>(() => {});
  const [camera, setCamera] = useState(false);
  const [preview, setPreview] = useState(false);
  const [faces, setFaces] = useState<FaceResult[]>([]);
  const [status, setStatus] = useState("");

  useEffect(() => () => stopRef.current(), []);

  function begin() {
    stopRef.current();
    setFaces([]);
    setPreview(false);
    setStatus("Loading scanner…");
  }

  function showFaces(found: FaceResult[]) {
    setFaces(found);
    setPreview(true);
    setStatus(found.length ? "" : "No faces detected.");
  }

  async function toggleCamera() {
    if (camera) {
      stopRef.current();
      setCamera(false);
      setStatus("");
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    begin();
    setCamera(true);
    const video = document.createElement("video");
    let stopped = false;
    let frameId = 0;
    let stopCamera: (() => void) | undefined;
    let closeScanner: (() => void) | undefined;
    const stop = () => {
      stopped = true;
      cancelAnimationFrame(frameId);
      stopCamera?.();
      closeScanner?.();
    };
    stopRef.current = stop;

    function fail(error: unknown) {
      if (stopped) return;
      stop();
      setCamera(false);
      setStatus(error instanceof Error ? error.message : "Camera scan failed.");
    }

    try {
      stopCamera = await startCamera(video);
      if (stopped) {
        stopCamera();
        return;
      }

      const scanner = await createFaceScanner({ maxFaces: 4 });
      closeScanner = scanner.close;
      if (stopped) {
        closeScanner();
        return;
      }

      let lastTime = -1;
      function scan(timestamp: number) {
        if (stopped) return;
        try {
          if (canvas && video.readyState >= 2 && video.currentTime !== lastTime) {
            lastTime = video.currentTime;
            const found = scanner.scanVideoFrame(video, timestamp);
            draw(canvas, video, video.videoWidth, video.videoHeight, found);
            showFaces(found);
          }
          frameId = requestAnimationFrame(scan);
        } catch (error) {
          fail(error);
        }
      }
      frameId = requestAnimationFrame(scan);
    } catch (error) {
      fail(error);
    }
  }

  async function scanPhoto(file: File) {
    const canvas = canvasRef.current;
    if (!canvas) return;

    begin();
    setCamera(false);
    let stopped = false;
    stopRef.current = () => { stopped = true; };

    try {
      const photo = await createImageBitmap(file);
      try {
        if (stopped) return;
        const scanner = await createFaceScanner({ maxFaces: 4 });
        try {
          if (stopped) return;
          const found = scanner.scanImage(photo);
          draw(canvas, photo, photo.width, photo.height, found);
          showFaces(found);
        } finally {
          scanner.close();
        }
      } finally {
        photo.close();
      }
    } catch (error) {
      if (!stopped) setStatus(error instanceof Error ? error.message : "Photo scan failed.");
    }
  }

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="text-xl font-semibold">Face scanner</h1>
      <button type="button" className="rounded border px-3 py-2" onClick={toggleCamera}>
        {camera ? "Stop camera" : "Start camera"}
      </button>
      <label className="block">
        Upload a photo
        <input
          className="block w-full"
          type="file"
          accept="image/*"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void scanPhoto(file);
          }}
        />
      </label>
      <p role="status">{status}</p>
      <canvas ref={canvasRef} hidden={!preview} className="max-w-full" aria-label="Preview with numbered face boxes" />
      {faces.map(({ persona }, index) => (
        <section key={index}>
          <h2 className="font-semibold">Face {index + 1}</h2>
          <pre className="overflow-auto text-sm">
            {JSON.stringify({ persona, auntScore: auntScore(persona) }, null, 2)}
          </pre>
        </section>
      ))}
    </main>
  );
}
