import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = decodeURIComponent(new URL("..", import.meta.url).pathname);

describe("unified Svelte /kit coverage", () => {
  it("showcases all kit atoms, organisms, and live SettingsPanel scene", () => {
    const kitSource = readFileSync(
      join(root, "playground/svelte-kit/KitApp.svelte"),
      "utf8",
    );
    const requiredComponents = [
      "PanelIcon",
      "Row",
      "ValueField",
      "NumberStepper",
      "Track",
      "Switch",
      "Segment",
      "AnchorPick",
      "Menu",
      "FloatingMenu",
      "Section",
      "Sortable",
      "ColorPicker",
      "MotionWindow",
      "AxisEditor",
      "GapChips",
      "SkipCells",
      "StrokeJoin",
      "TextField",
      "PairField",
      "SettingsTimeline",
      "SettingsPanel",
    ];
    const missing = requiredComponents.filter((name) => !kitSource.includes(name));
    expect(missing).toEqual([]);
  });
});
