import { cubicOut } from "svelte/easing";
import { fade, slide } from "svelte/transition";
import { getPrefersReducedMotion, PANEL_ENTER_MS, SECTION_MS } from "../../core";

// Bidirectional transitions keep their progress when a disclosure is toggled again.
export function reveal(node: Element) {
  if (getPrefersReducedMotion()) return { duration: 0 };
  return slide(node, { duration: SECTION_MS, easing: cubicOut });
}

export function windowFade(node: Element) {
  if (getPrefersReducedMotion()) return { duration: 0 };
  return fade(node, { duration: PANEL_ENTER_MS, easing: cubicOut });
}
