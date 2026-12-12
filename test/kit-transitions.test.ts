import { afterEach, describe, expect, it, vi } from "vitest";
import { PANEL_ENTER_MS, SECTION_MS } from "../src/core";
import { reveal, windowFade } from "../src/svelte/kit/transitions";

describe("kit transitions", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("skips motion and layout reads when reduced motion is requested", () => {
    const matchMedia = vi.fn(() => ({ matches: true }));
    vi.stubGlobal("window", { matchMedia });
    for (const transition of [reveal, windowFade]) {
      expect(transition({} as Element).duration).toBe(0);
    }
    expect(matchMedia).toHaveBeenCalledWith("(prefers-reduced-motion: reduce)");
  });

  it("animates the track and its padding together, including intermediate heights", () => {
    vi.stubGlobal("getComputedStyle", () => ({
      display: "block", height: "52px", opacity: "1",
      paddingTop: "4px", paddingBottom: "4px",
      marginTop: "0px", marginBottom: "0px",
      borderTopWidth: "0px", borderBottomWidth: "0px",
    }));
    const node = {} as Element;
    const transition = reveal(node);
    expect(transition.duration).toBe(SECTION_MS);
    if (!("css" in transition) || !transition.css) throw new Error("Expected a height transition");
    expect(transition.css(0.5, 0.5)).toMatch(/height:\s*26px/);
    expect(transition.css(0.5, 0.5)).toMatch(/padding-top:\s*2px/);
    expect(windowFade(node).duration).toBe(PANEL_ENTER_MS);
  });
});
