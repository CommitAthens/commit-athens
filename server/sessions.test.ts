import { describe, expect, it } from "vitest";
import { MODEL_URL, PROCESSING_MS } from "../src/shared/types.ts";
import { createSessionStore } from "./sessions.ts";

const FRAME = "data:image/jpeg;base64,AAAA";

describe("session store", () => {
  it("goes waiting -> processing -> ready after PROCESSING_MS", () => {
    const store = createSessionStore();
    const s = store.create(0);
    expect(s.status).toBe("waiting");

    const up = store.upload(s.id, [FRAME], 1000);
    expect(typeof up === "object" && up?.status).toBe("processing");
    expect(store.get(s.id, 1000 + PROCESSING_MS - 1)?.modelUrl).toBeNull();

    const ready = store.get(s.id, 1000 + PROCESSING_MS);
    expect(ready?.status).toBe("ready");
    expect(ready?.modelUrl).toBe(MODEL_URL);
  });

  it("rejects unknown sessions and bad frames", () => {
    const store = createSessionStore();
    const s = store.create();
    expect(store.upload("nope", [FRAME])).toBeNull();
    expect(store.upload(s.id, "x")).toMatch(/array/);
    expect(store.upload(s.id, ["javascript:alert(1)"])).toMatch(/data URLs/);
    expect(store.upload(s.id, Array(9).fill(FRAME))).toMatch(/at most/);
  });
});
