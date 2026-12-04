"use client";

import { useEffect, useRef, useState } from "react";
import { auntScore } from "@/lib/vision/aunt";
import { createFaceScanner, startCamera, type FaceResult } from "@/lib/vision/browser";

async function decodePhoto(file: File): Promise<ImageBitmap | HTMLCanvasElement> {
  try {
    return await createImageBitmap(file);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();

      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not draw the uploaded photo.");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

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
  const scannerRef = useRef<ReturnType<typeof createFaceScanner> | null>(null);
  const [camera, setCamera] = useState(false);
  const [preview, setPreview] = useState(false);
  const [faces, setFaces] = useState<FaceResult[]>([]);
  const [status, setStatus] = useState("");

  useEffect(() => () => {
    stopRef.current();
    const pending = scannerRef.current;
    scannerRef.current = null;
    void pending?.then((scanner) => scanner.close(), () => {});
  }, []);

  function getScanner() {
    if (scannerRef.current) return scannerRef.current;
    const pending = createFaceScanner({ maxFaces: 4 }).catch((error: unknown) => {
      if (scannerRef.current === pending) scannerRef.current = null;
      throw error;
    });
    scannerRef.current = pending;
    return pending;
  }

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
    const stop = () => {
      stopped = true;
      cancelAnimationFrame(frameId);
      stopCamera?.();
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

      const scanner = await getScanner();
      if (stopped) return;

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
      const photo = await decodePhoto(file);
      try {
        if (stopped) return;
        const scanner = await getScanner();
        if (stopped) return;
        const found = scanner.scanImage(photo);
        draw(canvas, photo, photo.width, photo.height, found);
        showFaces(found);
      } finally {
        if ("close" in photo) photo.close();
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
