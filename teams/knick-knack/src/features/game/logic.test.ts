import { describe, expect, it } from "vitest";
import { isFit, pointsFor, randomTarget } from "./logic";

const W = 1600;
const H = 900;

describe("isFit", () => {
  const target = { x: 0.5, y: 0.5, scale: 1 };

  it("accepts an object centred on the ring at the same size", () => {
    expect(isFit({ x: 0.5, y: 0.5, scale: 1 }, target, W, H)).toBe(true);
  });

  it("rejects an object far from the ring", () => {
    expect(isFit({ x: 0.1, y: 0.1, scale: 1 }, target, W, H)).toBe(false);
  });

  it("rejects an object at the right place but much too big", () => {
    expect(isFit({ x: 0.5, y: 0.5, scale: 1.5 }, target, W, H)).toBe(false);
  });

  it("accepts small size errors within tolerance", () => {
    expect(isFit({ x: 0.5, y: 0.5, scale: 1.1 }, target, W, H)).toBe(true);
  });
});

describe("pointsFor", () => {
  it("gives the full bonus for a fast fill and only the base for a slow one", () => {
    expect(pointsFor(1)).toBe(200);
    expect(pointsFor(30)).toBe(100);
  });
});

describe("randomTarget", () => {
  it("keeps the whole ring on screen", () => {
    for (const r of [0, 0.5, 0.999]) {
      const t = randomTarget(W, H, () => r);
      const radius = t.scale * 0.12 * Math.min(W, H);
      expect(t.x * W - radius).toBeGreaterThanOrEqual(0);
      expect(t.x * W + radius).toBeLessThanOrEqual(W);
      expect(t.y * H - radius).toBeGreaterThanOrEqual(0);
      expect(t.y * H + radius).toBeLessThanOrEqual(H);
    }
  });
});
