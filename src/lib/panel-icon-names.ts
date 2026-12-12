import {
  LUCIDE_GLYPHS,
  LUCIDE_ICON_NAMES,
  type LucideIconName,
} from "../lucide-glyphs";
import { isPanelGlyph, PANEL_GLYPH_NAMES, type PanelGlyphName } from "./panel-glyphs";

// Keep SF Symbol keys in stored sectionIcons and existing scene schemas readable.
const LEGACY_SF_KEYS = {
  beziercurve: "spline",
  function: "function-square",
  "circle.hexagongrid": "hexagon",
  "chevron.up": "chevron-up",
  aspectratio: "proportions",
  ratio: "proportions",
  photo: "image",
  elements: "layout-grid",
  doc: "file",
  xmark: "x",
  "doc.on.doc": "file",
  "slider.horizontal": "sliders-horizontal",
  "slider.horizontal.3": "sliders-horizontal",
  "arrow.counterclockwise": "rotate-ccw",
  "widget.small": "contrast",
  gearshape: "settings",
  trash: "trash-2",
  "square.grid.2x2": "grid-3x3",
  "rectangle.split.3x1": "columns-3",
  "switch.2": "sliders-horizontal",
  "slider.horizontal.below.rectangle": "settings-2",
  "info.square": "info",
  "align.horizontal.left": "align-start-vertical",
  "align.horizontal.center": "align-center-vertical",
  "align.horizontal.right": "align-end-vertical",
  "text.alignleft": "align-left",
  "text.aligncenter": "align-center",
  "text.alignright": "align-right",
  "text.justify": "align-justify",
  "textformat.abc": "type",
  paintpalette: "palette",
  checkmark: "check",
  "eye.slash": "eye-off",
  eyedropper: "pipette",
  "line.3.horizontal": "grip-vertical",
  "rectangle.3.group": "layout-grid",
  "rectangle.portrait": "rectangle-vertical",
  rectangle: "rectangle-horizontal",
  playpause: "circle-play",
  "backward.end": "skip-back",
  "forward.end": "skip-forward",
  "pin.slash": "pin-off",
  "arrow.down.and.line.horizontal.and.arrow.up": "list-chevrons-down-up",
  "arrow.up.and.line.horizontal.and.arrow.down": "list-chevrons-up-down",
  "pointer.arrow.ipad.slash": "mouse-pointer-click",
  "pointer.arrow.ipad": "mouse-pointer-click",
  "pointer.arrow.rays": "mouse-pointer-click",
  "pointer.arrow.ipad.rays": "mouse-pointer-click",
  "sun.max": "sun",
} as const satisfies Record<string, LucideIconName>;

type ResolvedPanelIcon = PanelGlyphName | LucideIconName;
export type PanelIconName = ResolvedPanelIcon | keyof typeof LEGACY_SF_KEYS;

export const PANEL_ICON_NAMES: PanelIconName[] = [
  ...new Set([...LUCIDE_ICON_NAMES, ...PANEL_GLYPH_NAMES]),
];

export function resolvePanelIcon(name: string): ResolvedPanelIcon | undefined {
  if (isPanelGlyph(name)) return name;
  if (Object.hasOwn(LUCIDE_GLYPHS, name)) return name as LucideIconName;
  if (Object.hasOwn(LEGACY_SF_KEYS, name)) {
    return LEGACY_SF_KEYS[name as keyof typeof LEGACY_SF_KEYS];
  }
  return undefined;
}

export function isPanelIconName(value: unknown): value is PanelIconName {
  return typeof value === "string" && resolvePanelIcon(value) != null;
}
