"use client";

import { useEffect, useRef } from "react";
import { createFaceScanner, type FaceScanner } from "@/lib/vision/browser";

export function useScanner(maxFaces = 1) {
  const pending = useRef<Promise<FaceScanner> | null>(null);

  useEffect(() => () => {
    const scanner = pending.current;
    pending.current = null;
    void scanner?.then((ready) => ready.close(), () => {});
  }, []);

  return () => {
    pending.current ??= createFaceScanner({ maxFaces }).catch((error: unknown) => {
      pending.current = null;
      throw error;
    });
    return pending.current;
  };
}
