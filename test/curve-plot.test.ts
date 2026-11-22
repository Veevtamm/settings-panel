import { describe, expect, it } from "vitest";
import { curveScale, curveValueAt } from "../src/settings-panel/curve-plot";

function plotted(value: number, other: number) {
  const { yMax, ySpan } = curveScale(value, other);
  return (yMax - value) / ySpan;
}

describe("curveValueAt", () => {
  it("lands back on the pointer when the scale grows with the handle", () => {
    for (const other of [0.2, 1, 1.4]) {
      for (const py of [0.08, 0.2, 0.5, 0.85, 0.95]) {
        const value = curveValueAt(py, other);
        if (value <= -1 || value >= 2) continue;
        expect(plotted(value, other)).toBeCloseTo(py, 5);
      }
    }
  });

  it("stays inside the value range", () => {
    expect(curveValueAt(-0.2, 1)).toBe(2);
    expect(curveValueAt(1.2, 1)).toBe(-1);
  });
});
