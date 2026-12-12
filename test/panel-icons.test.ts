import { describe, expect, it } from "vitest";
import { LUCIDE_ICON_NAMES } from "../src/lucide-glyphs";
import { PANEL_GLYPHS, PANEL_GLYPH_NAMES, type PanelGlyph } from "../src/lib/panel-glyphs";
import { PANEL_ICON_NAMES, resolvePanelIcon } from "../src/lib/panel-icon-names";
import { parsePanelSettingsObject } from "../src/lib/panel-theme-core";

describe("panel icons", () => {
  it("lists each name once, including all existing Lucide keys", () => {
    const names = new Set([...LUCIDE_ICON_NAMES, ...PANEL_GLYPH_NAMES]);
    expect(PANEL_ICON_NAMES).toHaveLength(names.size);
    expect(new Set(PANEL_ICON_NAMES)).toEqual(names);
    for (const name of names) expect(resolvePanelIcon(name)).toBe(name);
  });

  it("provides native drawings for panel actions", () => {
    expect(PANEL_GLYPH_NAMES).toEqual(expect.arrayContaining([
      "settings", "sliders-horizontal", "timeline", "spline", "waypoints",
      "palette", "rotate-ccw", "copy", "link", "search",
      "scrub", "scrub-range", "clips", "rows-3", "replay", "repeat",
      "from-start", "from-center", "from-end", "pages", "publish", "external-link",
    ]));
    for (const name of PANEL_GLYPH_NAMES) {
      const { line, solid }: PanelGlyph = PANEL_GLYPHS[name];
      expect(line || solid, name).toBeTruthy();
      for (const path of [line, solid]) {
        if (path) expect(path, name).toMatch(/^M[MLHVQCTASZmlhvqctasz\d., -]+$/);
      }
    }
  });

  it("reads native, legacy and additional icons in saved settings", () => {
    const { sectionIcons } = parsePanelSettingsObject(JSON.stringify({
      sectionIcons: {
        scene: "slider.horizontal.3",
        motion: "beziercurve",
        date: "calendar",
        other: "bookmark",
        missing: "unknown",
        invalid: "constructor",
      },
    }));
    expect(sectionIcons).toEqual({
      scene: "sliders-horizontal",
      motion: "spline",
      date: "calendar",
      other: "bookmark",
    });
  });
});
