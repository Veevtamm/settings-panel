import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AXIS_POINTS_MAX,
  AXIS_POINTS_MIN,
  AXIS_X0,
  AXIS_X1,
  insertAxisMid,
  moveAxisPoint,
  removeAxisBest,
  sampleAxisX,
  setAxisPointCount,
  type AxisHandle,
  type AxisPoint,
} from "../src/lib/axis-curve";
import { evalNumberExpression } from "../src/lib/eval-number-expression";
import { hexWithAlpha, normalizeHex } from "../src/lib/hex";
import { PlayheadClock } from "../src/lib/playhead";
import {
  evenClipStarts,
  layoutClips,
  shiftClipGroup,
  spaceClipStarts,
  staggerSpan,
  type LaidClip,
} from "../src/lib/player-clips";
import { placeSelectOverlay, SELECT_LIST_MAX_PX } from "../src/lib/select-overlay";
import { SPRING_PRESET_GROUPS, SPRING_REST, springSettleMs, springValue, type SpringConfig } from "../src/lib/spring";
import { clampNumber } from "../src/lib/utils";
import {
  PANEL_DOCK_GAP,
  PANEL_MAGNET_PX,
  PANEL_WIDTH_MAX,
  clampPanelPos,
  shouldMagnetPanel,
} from "../src/settings-panel/chrome";
import { dockBottomInsetPx, NEW_PANEL_W_MIN } from "../src/settings-panel/kit-chrome";

/**
 * Finite stand-in for the two leftover lines of the tweet:
 * every fixed bug becomes a property, and every implicit invariant is
 * either checked on its stated domain or kept as a named counterexample.
 * This is a finite search, not a proof assistant.
 */

class Clock extends PlayheadClock {
  protected drive() {}
  protected spanMs() {
    return 800;
  }
  protected canPlay() {
    return true;
  }
}

let frames: FrameRequestCallback[] = [];
let now = 0;

function frame(timestamp: number) {
  const pending = frames;
  frames = [];
  for (const callback of pending) callback(timestamp);
}

beforeEach(() => {
  frames = [];
  now = 1000;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {
    frames = [];
  });
  vi.spyOn(performance, "now").mockImplementation(() => now);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function lcg(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function fail(sample: unknown): undefined {
  expect(sample).toBeUndefined();
  return undefined;
}

function firstBad<T>(cases: readonly T[], holds: (item: T) => boolean) {
  return cases.find((item) => !holds(item));
}

describe("playhead: a frame timestamp before play() does not kill the run", () => {
  const starts = [0, 0.25, 0.5, 0.9, 1];
  const early = [-80, -4, 0];

  it("keeps q and playing for every start and both directions", () => {
    const bad = firstBad(starts, (q) => {
      for (const direction of [1, -1] as const) {
        for (const delta of early) {
          const player = new Clock("property");
          player.seek(q);
          player.play(direction);
          const parked = player.getState();
          frame(now + delta);
          const next = player.getState();
          if (next.q !== parked.q || next.playing !== true) return false;
        }
      }
      return true;
    });
    fail(bad);
  });

  it("caps one frame at 48ms and stays inside [0, 1]", () => {
    const jumps = [1, 16, 48, 400, 10_000];
    const bad = firstBad(starts, (q) => {
      for (const direction of [1, -1] as const) {
        for (const delta of jumps) {
          const player = new Clock("property");
          player.seek(q);
          player.play(direction);
          const parked = player.getState().q;
          frame(now + delta);
          const next = player.getState().q;
          const step = (48 / 800) * direction;
          const toward = direction > 0 ? next >= parked - 1e-9 : next <= parked + 1e-9;
          const bounded = Math.abs(next - parked) <= Math.abs(step) + 1e-9;
          if (next < -1e-9 || next > 1 + 1e-9 || !toward || !bounded) return false;
        }
      }
      return true;
    });
    fail(bad);
  });
});

describe("dropdown overlay stays inside the viewport", () => {
  const cap = SELECT_LIST_MAX_PX;
  const inset = 8;

  it("never grows past the cap or the room on the chosen side", () => {
    const cases: { top: number; bottom: number; viewport: number }[] = [];
    for (let viewport = 80; viewport <= 900; viewport += 70) {
      for (let top = -40; top <= viewport + 40; top += 35) {
        for (const height of [0, 24, 80]) {
          cases.push({ top, bottom: top + height, viewport });
        }
      }
    }
    const bad = firstBad(cases, ({ top, bottom, viewport }) => {
      const place = placeSelectOverlay(top, bottom, viewport);
      const spaceBelow = viewport - bottom - inset;
      const spaceAbove = top - inset;
      if (place.listMaxPx < 0 || place.listMaxPx > cap) return false;
      if (spaceBelow >= cap && place.side !== "below") return false;
      if (spaceBelow >= cap && place.listMaxPx !== cap) return false;
      const room = place.side === "below" ? spaceBelow : spaceAbove;
      if (place.listMaxPx !== Math.max(0, Math.min(cap, room))) return false;
      if (place.side === "below") {
        const listBottom = bottom + place.listMaxPx;
        if (room > 0 && listBottom > viewport - inset + 1e-9) return false;
      } else {
        const listTop = bottom - place.listMaxPx;
        if (room > 0 && listTop < inset - 1e-9) return false;
      }
      return true;
    });
    fail(bad);
  });
});

describe("panel magnet is the 28px slot, and the bar only when overlapping", () => {
  const docked = { x: 100, y: 100 };
  const bar = { x: 80, y: 80, w: 200, h: 44 };

  it("snaps inside 28px and ignores the bar for chrome windows", () => {
    const rand = lcg(7);
    const cases = Array.from({ length: 200 }, () => {
      const x = docked.x + (rand() * 80 - 40);
      const y = docked.y + (rand() * 80 - 40);
      return { x, y, w: 296, h: 200 };
    });
    const bad = firstBad(cases, (panel) => {
      const dist = Math.hypot(panel.x - docked.x, panel.y - docked.y);
      const scene = shouldMagnetPanel(panel, docked, bar, true);
      const chrome = shouldMagnetPanel(panel, docked, bar, false);
      if (dist < PANEL_MAGNET_PX && (!scene || !chrome)) return false;
      if (dist >= PANEL_MAGNET_PX && chrome) return false;
      return true;
    });
    fail(bad);
  });

  it("does not stick while sliding parallel, 8px off the bar", () => {
    const panel = { x: bar.x + bar.w + PANEL_DOCK_GAP, y: bar.y, w: 296, h: 44 };
    expect(Math.hypot(panel.x - 900, panel.y - 900)).toBeGreaterThan(PANEL_MAGNET_PX);
    expect(shouldMagnetPanel(panel, { x: 900, y: 900 }, bar, true)).toBe(false);
  });
});

describe("a detached window clears the page bar only where the bar crosses it", () => {
  const bar = { left: 400, top: 740, width: 200, height: 36 };

  it("stays at 12 beside the bar and lifts only over it", () => {
    expect(dockBottomInsetPx(800, null)).toBe(12);
    expect(dockBottomInsetPx(800, { ...bar, width: 0 })).toBe(12);
    expect(dockBottomInsetPx(800, bar, { left: 0, right: 400 })).toBe(12);
    expect(dockBottomInsetPx(800, bar, { left: 600, right: 800 })).toBe(12);
    expect(dockBottomInsetPx(800, bar, { left: 390, right: 410 })).toBe(800 - 740 + 8);
    expect(dockBottomInsetPx(800, { ...bar, top: 795 })).toBe(12);
  });
});

describe("a corner drag cannot leave a kit window under 296", () => {
  it("clamps every finite width into [296, 560]", () => {
    const widths = [-100, 0, 295, 296, 348, 560, 900, 10_000];
    const bad = firstBad(widths, (width) => {
      const next = clampNumber(width, NEW_PANEL_W_MIN, PANEL_WIDTH_MAX);
      return next >= NEW_PANEL_W_MIN && next <= PANEL_WIDTH_MAX;
    });
    fail(bad);
  });
});

describe("spring settle is the same millisecond as a 1ms scan", () => {
  function scanSettle(config: SpringConfig) {
    let last = 0;
    for (let ms = 0; ms <= 10_000; ms += 1) {
      if (Math.abs(1 - springValue(config, ms / 1000)) > SPRING_REST) last = ms;
    }
    return last + 1;
  }

  const presets = SPRING_PRESET_GROUPS.flatMap((group) => group.presets);
  const rand = lcg(42);
  const randoms: SpringConfig[] = Array.from({ length: 12 }, () => ({
    stiffness: 1 + rand() * 999,
    damping: rand() * 100,
    mass: 0.1 + rand() * 9.9,
  }));

  it("matches the scan on presets and on the panel ranges", () => {
    const bad = firstBad([...presets, ...randoms], (config) => {
      return springSettleMs(config) === scanSettle(config);
    });
    if (bad) {
      expect({ config: bad, got: springSettleMs(bad), scan: scanSettle(bad) }).toBeNull();
    }
  });
});

describe("clip layout", () => {
  it("packs clips end to end and keeps an explicit start", () => {
    const rand = lcg(3);
    const bad = firstBad(Array.from({ length: 40 }, () => {
      return Array.from({ length: 1 + Math.floor(rand() * 5) }, () => {
        const packed = rand() < 0.5;
        return {
          duration: rand() * 400 - 20,
          start: packed ? undefined : rand() * 500,
        };
      });
    }), (segments) => {
      const laid = layoutClips(segments);
      let cursor = 0;
      return laid.every((clip, index) => {
        const duration = Math.max(0, segments[index]!.duration);
        const packed = segments[index]!.start == null;
        const start = packed ? cursor : Math.max(0, segments[index]!.start ?? 0);
        if (packed) cursor += duration;
        return clip.duration === duration && clip.start === start && clip.end === start + duration && clip.packed === packed;
      });
    });
    fail(bad);
  });

  it("shifts a group by one delta and stops at 0 and the ceiling", () => {
    const layout: LaidClip[] = [
      { start: 100, duration: 80, end: 180, packed: false },
      { start: 300, duration: 40, end: 340, packed: false },
      { start: 0, duration: 50, end: 50, packed: true },
    ];
    const origins = new Map([[0, 100], [1, 300]]);
    const bad = firstBad([-500, -100, -1, 0, 1, 40, 400, 2000], (delta) => {
      const next = shiftClipGroup(layout, origins, delta, 1000);
      const moved = delta === 0 ? 0 : next[0]!.start - 100;
      if (next[1]!.start - 300 !== moved) return false;
      if (next[2]!.start !== 0) return false;
      return next.every((clip) => clip.start >= -1e-9 && clip.end <= 1000 + 1e-9);
    });
    fail(bad);
  });

  it("stagger span is one line plus the offsets of the rest", () => {
    expect(staggerSpan(200)).toBe(200);
    expect(staggerSpan(200, { count: 1, step: 40 })).toBe(200);
    expect(staggerSpan(200, { count: 4, step: 40 })).toBe(200 + 3 * 40);
  });
});

describe("axis curve", () => {
  const line: AxisPoint[] = [[0, 0], [0.5, 1], [1, 0]];
  const corners: AxisHandle[] = [[0, 0], [0, 0], [0, 0]];

  it("a corner axis is the polyline between knots", () => {
    const bad = firstBad(Array.from({ length: 21 }, (_, i) => i / 20), (t) => {
      const sample = sampleAxisX(line, corners, t, 1);
      const expected = t <= 0.5 ? t / 0.5 : (1 - t) / 0.5;
      return Math.abs(sample - expected) < 1e-9;
    });
    fail(bad);
  });

  it("keeps knot order and the point count inside 2..12", () => {
    let pts: AxisPoint[] = [[0, 0], [1, 1]];
    let handles: AxisHandle[] = [null, null];
    for (let n = 3; n <= AXIS_POINTS_MAX; n += 1) {
      const next = setAxisPointCount(pts, handles, n, 1);
      pts = next.pts;
      handles = next.handles;
      expect(pts).toHaveLength(n);
      for (let i = 1; i < pts.length; i += 1) {
        expect(pts[i]![0]).toBeGreaterThan(pts[i - 1]![0]);
      }
    }
    expect(insertAxisMid(pts, handles, 1)).toBeNull();
    const back = setAxisPointCount(pts, handles, AXIS_POINTS_MIN, 1);
    expect(back.pts).toHaveLength(AXIS_POINTS_MIN);
    expect(removeAxisBest(back.pts, back.handles)).toBeNull();
  });

  it("leaves an endpoint's t where it was and clamps x", () => {
    const pts: AxisPoint[] = [[0, 0], [0.4, 0.2], [1, 1]];
    const handles: AxisHandle[] = [null, null, null];
    const end = moveAxisPoint(pts, handles, 2, 0.2, 9);
    expect(end.pts[2]![0]).toBe(1);
    expect(end.pts[2]![1]).toBe(AXIS_X1);
    const mid = moveAxisPoint(pts, handles, 1, 0.99, -4);
    expect(mid.pts[1]![0]).toBeLessThan(pts[2]![0]);
    expect(mid.pts[1]![0]).toBeGreaterThan(pts[0]![0]);
    expect(mid.pts[1]![1]).toBe(AXIS_X0);
  });
});

describe("number fields and hex", () => {
  type Ast =
    | { n: number }
    | { op: "+" | "-" | "*" | "/"; left: Ast; right: Ast };

  function treeValue(ast: Ast): number {
    if ("n" in ast) return ast.n;
    const left = treeValue(ast.left);
    const right = treeValue(ast.right);
    if (ast.op === "+") return left + right;
    if (ast.op === "-") return left - right;
    if (ast.op === "*") return left * right;
    return left / right;
  }

  function printTree(ast: Ast): string {
    if ("n" in ast) return String(ast.n);
    return `(${printTree(ast.left)}${ast.op}${printTree(ast.right)})`;
  }

  it("evaluates parenthesized arithmetic to six decimals", () => {
    const trees: Ast[] = [
      { n: 700 },
      { op: "/", left: { n: 700 }, right: { n: 2 } },
      { op: "*", left: { op: "+", left: { n: 3 }, right: { n: 1 } }, right: { n: 20 } },
      { op: "-", left: { n: 10 }, right: { op: "*", left: { n: 2 }, right: { n: 3 } } },
      { op: "+", left: { n: 0.5 }, right: { n: 0.25 } },
    ];
    const bad = firstBad(trees, (ast) => {
      const exact = treeValue(ast);
      const got = evalNumberExpression(printTree(ast), 0);
      return got != null && Math.abs(got - Number(exact.toFixed(6))) < 1e-9;
    });
    fail(bad);
  });

  it("treats a leading plus as relative and rejects junk", () => {
    expect(evalNumberExpression("+50", 20)).toBe(70);
    expect(evalNumberExpression("+50-20", 10)).toBe(40);
    expect(evalNumberExpression("0,5", 0)).toBe(0.5);
    for (const raw of ["", "1+", "()", "abc", "1/0", "1+2x"]) {
      expect(evalNumberExpression(raw, 10)).toBeNull();
    }
  });

  it("normalizes hex and leaves a second pass unchanged", () => {
    const inputs = ["#abc", "#ABC", "#a1b2c3", "  #fff  ", "red", "#12", "#gg0000", ""];
    const bad = firstBad(inputs, (raw) => {
      const once = normalizeHex(raw, "#000000");
      return normalizeHex(once, "#111111") === once && /^#[0-9A-F]{6}$/.test(once);
    });
    fail(bad);
    expect(normalizeHex("#abc", "#000000")).toBe("#AABBCC");
    expect(hexWithAlpha("#FFFFFF", 2)).toBe("rgba(255, 255, 255, 1)");
    expect(hexWithAlpha("#FFFFFF", -1)).toBe("rgba(255, 255, 255, 0)");
  });
});

describe("counterexamples to the unbounded reading", () => {
  it("clampNumber does not pull NaN into the range", () => {
    expect(Number.isNaN(clampNumber(Number.NaN, 0, 1))).toBe(true);
  });

  it("clampNumber returns max when the bounds are reversed", () => {
    expect(clampNumber(5, 10, 0)).toBe(0);
  });

  it("sampleAxisX extrapolates once t passes the last knot", () => {
    const pts: AxisPoint[] = [[0, 0], [0.5, 1]];
    expect(sampleAxisX(pts, [null, null], 1, 1)).toBe(2);
  });

  it("spaceClipStarts gives up the gap so the later clip stays inside the ceiling", () => {
    const layout: LaidClip[] = [
      { start: 30, duration: 10, end: 40, packed: false },
      { start: 40, duration: 90, end: 130, packed: false },
    ];
    const next = spaceClipStarts(layout, [0, 1], 40, 100);
    expect(next[0]!.start).toBe(30);
    expect(next[1]!.start).toBe(10);
    expect(next[1]!.start).toBeLessThan(next[0]!.start);
    expect(next[1]!.end).toBeLessThanOrEqual(100);
  });

  it("even spacing pulls a long clip back past the earlier one", () => {
    const layout: LaidClip[] = [
      { start: 40, duration: 10, end: 50, packed: false },
      { start: 40, duration: 90, end: 130, packed: false },
    ];
    const next = evenClipStarts(layout, [0, 1], 10, 100);
    expect(next[0]!.start).toBe(40);
    expect(next[1]!.start).toBe(10);
    expect(next[1]!.end).toBeLessThanOrEqual(100);
  });
});

describe("a parked panel stays inside the inset", () => {
  it("clamps a finite box that fits", () => {
    const rand = lcg(11);
    const bad = firstBad(Array.from({ length: 40 }, () => ({
      x: rand() * 2000 - 400,
      y: rand() * 2000 - 400,
      w: 296,
      h: 200,
      vw: 800,
      vh: 600,
    })), ({ x, y, w, h, vw, vh }) => {
      const next = clampPanelPos(x, y, w, h, vw, vh);
      return next.x >= 12 && next.y >= 12 && next.x + w <= vw - 12 && next.y + h <= vh - 12;
    });
    fail(bad);
  });
});
