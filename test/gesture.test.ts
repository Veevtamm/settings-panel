import { describe, expect, it } from "vitest";
import { projectPoint, rubberBand } from "../src/settings-panel/gesture";

describe("rubberBand", () => {
  it("follows the pointer inside the bounds", () => {
    expect(rubberBand(40, 12, 200)).toBe(40);
  });

  it("moves a fraction of the overflow past either edge", () => {
    expect(rubberBand(2, 12, 200)).toBe(10);
    expect(rubberBand(220, 12, 200)).toBe(204);
  });
});

describe("projectPoint", () => {
  it("coasts in the flick direction", () => {
    const next = projectPoint(10, 20, 1000, 0, 0.16);
    expect(next.x).toBeCloseTo(170);
    expect(next.y).toBe(20);
  });
});
