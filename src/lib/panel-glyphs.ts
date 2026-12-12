import type { LucideIconName } from "../lucide-glyphs";

type CustomIcon =
  | "calendar" | "gap-x" | "gap-y" | "pad-x" | "pad-y"
  | "timeline" | "scrub" | "scrub-range" | "clips" | "replay"
  | "from-start" | "from-center" | "from-end" | "pages" | "publish";

/** Native 20×20 drawings. Strokes and solid details inherit the same ink. */
export interface PanelGlyph {
  line?: string;
  solid?: string;
}

function dot(x: number, y: number, r: number) {
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
}

function box(x: number, y: number, w: number, h: number, r: number) {
  return `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}Z`;
}

const frame = box(3, 3, 14, 14, 2.5);
const landscape = box(2.5, 4.5, 15, 11, 2);
const page = "M5 15V5Q5 2.5 7.5 2.5H11L15.5 7V15Q15.5 17.5 13 17.5H7.5Q5 17.5 5 15Z";
const horizontalGrip = [5, 10, 15].map(x => dot(x, 10, 1.3)).join("");
const verticalGrip = [5, 10, 15].map(y => dot(10, y, 1.3)).join("");

export const PANEL_GLYPHS = {
  // Actions specific to the panel
  timeline: {
    line: "M5 5V17.25",
    solid: "M2 3Q2 2 3 2H7Q8 2 8 3V4L5 7L2 4Z"
      + box(8, 7, 8, 3.5, 1.25) + box(11, 12.5, 7.5, 3.5, 1.25),
  },
  scrub: { line: dot(11.75, 10, 3.5) + "M2 10H8.25M15.25 10H18" },
  "scrub-range": {
    line: "M2 10H18",
    solid: box(4, 5.25, 3, 9.5, 1.5) + box(13, 5.25, 3, 9.5, 1.5),
  },
  clips: { line: box(2, 5.5, 6, 9, 1.5) + box(11, 5.5, 7, 9, 1.5) },
  replay: {
    line: "M4 3V7H8M4 7A6.9 6.9 0 1 1 3.5 12.5",
    solid: "M8.5 7.75Q8.5 7 9.2 7.4L13 9.7Q13.6 10 13 10.4L9.2 12.7Q8.5 13.1 8.5 12.3Z",
  },
  "from-start": { line: "M3 4V16M6.5 10H17M13 6L17 10L13 14" },
  "from-center": {
    line: "M2 10H7M5 6.75L2 10L5 13.25M13 10H18M15 6.75L18 10L15 13.25",
    solid: dot(10, 10, 1.4),
  },
  "from-end": { line: "M17 4V16M13.5 10H3M7 6L3 10L7 14" },
  pages: { line: box(2.5, 3.5, 15, 13, 2.75) + "M3 8H17M8 8V16" },
  "external-link": { line: "M9 4H5Q3 4 3 6V15Q3 17 5 17H14Q16 17 16 15V11M8 12L17 3M11 3H17V9" },
  publish: {
    line: "M10 12V2.5M6.25 6.25L10 2.5L13.75 6.25M3 9V14.5Q3 17 5.5 17H14.5Q17 17 17 14.5V9",
  },

  // Dock and windows
  settings: {
    line: dot(10, 10, 3) + "M8.5 2.25H11.5L12 4.25L14 5.4L16 4.85L17.5 7.5L16 9V11L17.5 12.5L16 15.15L14 14.6L12 15.75L11.5 17.75H8.5L8 15.75L6 14.6L4 15.15L2.5 12.5L4 11V9L2.5 7.5L4 4.85L6 5.4L8 4.25Z",
  },
  "sliders-horizontal": {
    line: dot(7, 6, 2.5) + dot(13, 14, 2.5) + "M2.5 6H4.5M9.5 6H17.5M2.5 14H10.5M15.5 14H17.5",
  },
  timer: { line: dot(10, 11.5, 6) + "M8 2H12M10 11.5L13 8.5" },
  spline: { line: "M4 15.5C4 4.5 11 4.5 16 4.5", solid: dot(4, 15.5, 2.25) + dot(16, 4.5, 2.25) },
  waypoints: {
    line: "M2.5 13.5L7.5 6L12 11L17.5 4.5M2.5 17H17.5",
    solid: dot(7.5, 6, 1.9) + dot(12, 11, 1.9),
  },
  palette: {
    line: "M10 2.5C5.5 2.5 2.5 6 2.5 10S5.6 17.5 10 17.5C14 17.5 9 12.5 13.5 12.5H15C19.7 12.5 18 2.5 10 2.5Z",
    solid: dot(6, 10, 1.2) + dot(9, 6.5, 1.2) + dot(13.5, 7.5, 1.2),
  },
  "trash-2": {
    line: "M3 5H17M7.5 5V4Q7.5 2.5 9 2.5H11Q12.5 2.5 12.5 4V5M5 5L5.5 15Q5.6 17.25 8 17.25H12Q14.4 17.25 14.5 15L15 5M10 8.5V14",
  },
  copy: {
    line: box(7.25, 6.5, 10, 11.25, 2.5) + "M4 13.25Q2.75 12.75 2.75 11V5Q2.75 2.25 5.5 2.25H10Q12 2.25 12.5 3.5",
  },
  link: {
    line: "M6 8L3.75 10.25A4.25 4.25 0 0 0 9.75 16.25L12 14M8 6L10.25 3.75A4.25 4.25 0 0 1 16.25 9.75L14 12M7.25 12.75L12.75 7.25",
  },
  search: { line: dot(8.5, 8.5, 6) + "M13 13L17.5 17.5" },
  x: { line: "M5 5L15 15M15 5L5 15" },
  check: { line: "M3.25 10.5L8 15L16.75 5" },

  // Fields and navigation
  "settings-2": { line: "M3 6.5H17M3 13.5H17", solid: dot(7, 6.5, 2.5) + dot(13, 13.5, 2.5) },
  "chevron-left": { line: "M12 5.5L7.5 10L12 14.5" },
  "chevron-right": { line: "M8 5.5L12.5 10L8 14.5" },
  "chevron-up": { line: "M5.5 12L10 7.5L14.5 12" },
  "chevron-down": { line: "M5.5 8L10 12.5L14.5 8" },
  "chevrons-up-down": { line: "M6.5 7L10 3.5L13.5 7M6.5 13L10 16.5L13.5 13" },
  "list-chevrons-down-up": { line: "M5.5 3L10 7L14.5 3M5.5 17L10 13L14.5 17" },
  "list-chevrons-up-down": { line: "M5.5 7L10 3L14.5 7M5.5 13L10 17L14.5 13" },
  plus: { line: "M4 10H16M10 4V16" },
  minus: { line: "M4 10H16" },
  ellipsis: { solid: horizontalGrip },
  "ellipsis-vertical": { solid: verticalGrip },
  "grip-vertical": { solid: [5, 10, 15].map(y => dot(7.5, y, 1.25) + dot(12.5, y, 1.25)).join("") },
  "grip-horizontal": { solid: [5, 10, 15].map(x => dot(x, 7.5, 1.25) + dot(x, 12.5, 1.25)).join("") },
  info: { line: dot(10, 10, 7.5) + "M9 9.5H10V14M9 14H11.25", solid: dot(10, 6.25, 1.1) },
  calendar: { line: box(3, 4, 14, 13, 2) + "M3 8H17M6.5 2.5V5M13.5 2.5V5" },
  keyboard: { line: landscape + "M7 12.5H13", solid: dot(6, 8, 1) + dot(10, 8, 1) + dot(14, 8, 1) },
  command: { line: "M7.5 7.5V5A2.5 2.5 0 1 0 5 7.5H15A2.5 2.5 0 1 0 12.5 5V15A2.5 2.5 0 1 0 15 12.5H5A2.5 2.5 0 1 0 7.5 15Z" },
  contrast: { line: dot(10, 10, 7), solid: "M10 3A7 7 0 0 0 10 17Z" },
  sun: {
    line: "M10 2V3.5M10 16.5V18M2 10H3.5M16.5 10H18M4.25 4.25L5.5 5.5M14.5 14.5L15.75 15.75M4.25 15.75L5.5 14.5M14.5 5.5L15.75 4.25",
    solid: dot(10, 10, 3.75),
  },
  moon: { line: "M17.25 11.5A7.35 7.35 0 1 1 8.5 2.75A6.5 6.5 0 0 0 17.25 11.5Z" },
  pipette: {
    line: "M8 7L13 12M9 8L3.5 13.5L3 17L6.5 16.5L12 11",
    solid: "M9 8L13.5 3.5A2.2 2.2 0 0 1 16.5 6.5L12 11Z",
  },

  // Playback
  play: { solid: "M5 4.5Q5 2.6 6.7 3.6L16 9Q17.7 10 16 11L6.7 16.4Q5 17.4 5 15.5Z" },
  pause: { solid: box(5, 4, 3.5, 12, 1) + box(11.5, 4, 3.5, 12, 1) },
  "skip-back": { line: "M4.5 4V16", solid: "M15.5 5Q15.5 3 14 4L6.5 9Q5 10 6.5 11L14 16Q15.5 17 15.5 15Z" },
  "skip-forward": { line: "M15.5 4V16", solid: "M4.5 5Q4.5 3 6 4L13.5 9Q15 10 13.5 11L6 16Q4.5 17 4.5 15Z" },
  "rotate-ccw": { line: "M2.75 3V8H7.75M3.25 8A7 7 0 1 1 3.75 13.5" },
  repeat: {
    line: "M3 10V9Q3 5.5 6.5 5.5H15M12 2.5L15 5.5L12 8.5M17 10V11Q17 14.5 13.5 14.5H5M8 11.5L5 14.5L8 17.5",
  },
  "rows-3": {
    solid: box(2.5, 3, 10, 3, 1.5) + box(7.5, 8.5, 10, 3, 1.5) + box(2.5, 14, 12, 3, 1.5),
  },
  "circle-play": { line: dot(10, 10, 7), solid: "M8 6.5L13.5 10L8 13.5Z" },
  "circle-gauge": { line: "M3 14A7.6 7.6 0 1 1 17 14M10 11L14 7", solid: dot(10, 11, 1.75) },
  activity: { line: "M2 10H5L7.5 3L12 17L14.5 10H18" },

  // Layout and type
  square: { line: frame },
  "rectangle-vertical": { line: box(4.5, 2.5, 11, 15, 2) },
  "rectangle-horizontal": { line: landscape },
  "gap-x": { line: "M3 3V17M17 3V17", solid: box(8, 4, 4, 12, 1.25) },
  "gap-y": { line: "M3 3H17M3 17H17", solid: box(4, 8, 12, 4, 1.25) },
  "pad-x": { line: landscape, solid: box(5, 7, 2.5, 6, 0.75) + box(12.5, 7, 2.5, 6, 0.75) },
  "pad-y": { line: landscape, solid: box(5, 6.75, 10, 2, 0.6) + box(5, 11.25, 10, 2, 0.6) },
  "align-left": { line: "M3 4H17M3 8H12M3 12H17M3 16H10" },
  "align-center": { line: "M3 4H17M5 8H15M3 12H17M6.5 16H13.5" },
  "align-right": { line: "M3 4H17M8 8H17M3 12H17M10 16H17" },
  "align-justify": { line: "M3 4H17M3 8H17M3 12H17M3 16H17" },
  "align-start-vertical": { line: "M3 3V17", solid: box(6, 5, 11, 4, 1.25) + box(6, 11, 7, 4, 1.25) },
  "align-center-vertical": { line: "M10 2.5V17.5", solid: box(3, 5, 14, 4, 1.25) + box(5.5, 11, 9, 4, 1.25) },
  "align-end-vertical": { line: "M17 3V17", solid: box(3, 5, 11, 4, 1.25) + box(7, 11, 7, 4, 1.25) },
  type: { line: "M4 7V4H16V7M10 4V16M7.5 16H12.5" },
  "layout-grid": { line: box(3, 3, 5, 5, 1) + box(12, 3, 5, 5, 1) + box(3, 12, 5, 5, 1) + box(12, 12, 5, 5, 1) },
  "grid-3x3": { line: frame + "M7.5 3V17M12.5 3V17M3 7.5H17M3 12.5H17" },
  "columns-3": { line: frame + "M7.5 3V17M12.5 3V17" },
  "gallery-horizontal": { line: box(5.5, 3, 9, 14, 2) + "M2 5V15M18 5V15" },
  "app-window-mac": { line: box(2.5, 3.5, 15, 13, 2.5) + "M3 8H17", solid: dot(5.5, 5.75, 0.8) + dot(8, 5.75, 0.8) },
  proportions: { line: landscape + "M3 9H11V15" },

  // Projects and actions
  folder: {
    line: "M2.25 14V5.75Q2.25 3.5 4.5 3.5H7.5L10 6H15.5Q17.75 6 17.75 8.25V14Q17.75 16.5 15.25 16.5H4.75Q2.25 16.5 2.25 14Z",
  },
  file: { line: page },
  "file-text": { line: page + "M8 10.5H12.5M8 13.5H11" },
  "square-pen": { line: "M10 3H5.5Q3 3 3 5.5V14.5Q3 17 5.5 17H14.5Q17 17 17 14.5V10", solid: "M7 13L8 9.5L15 2.5Q16 1.5 17 2.5L17.5 3Q18.5 4 17.5 5L10.5 12Z" },
  image: { line: frame + "M3 14L8 9L16 16", solid: dot(13, 7, 1.5) },
  eye: {
    line: "M1.75 10Q5 4.5 10 4.5T18.25 10Q15 15.5 10 15.5T1.75 10Z",
    solid: dot(10, 10, 2.85),
  },
  "eye-off": {
    line: "M3 3L17 17M5.5 6Q3.5 7.5 1.75 10Q5 15.5 10 15.5Q12 15.5 13.5 14.75M9.25 4.5Q14.5 4 18.25 10L16.25 12.5",
    solid: "M7.25 9A3 3 0 0 0 11 12.75Z",
  },
  lock: {
    line: box(4, 8.5, 12, 9, 2.5) + "M6.5 8V6A3.5 3.5 0 0 1 13.5 6V8",
    solid: dot(10, 13, 1.35),
  },
  "log-out": { line: "M9 3H5.5Q3 3 3 5.5V14.5Q3 17 5.5 17H9M8 10H17M13.5 6.5L17 10L13.5 13.5" },
  "user-round": {
    line: "M3 16.75C3 10 17 10 17 16.75Q17 17.5 15.5 17.5H4.5Q3 17.5 3 16.75Z",
    solid: dot(10, 5.75, 3.75),
  },
  save: { line: "M3 5Q3 3 5 3H13L17 7V15Q17 17 15 17H5Q3 17 3 15ZM7 17V11H13V17M7 6H11" },
  eraser: { line: "M6.5 16L3 12.5Q2 11.5 3 10.5L10.5 3Q11.5 2 12.5 3L17 7.5Q18 8.5 17 9.5L10.5 16H6.5ZM6 7.5L12.5 14M10.5 16H17" },
  send: { line: "M2.5 8.5L17.5 2.5L12 17.5L9 11L2.5 8.5ZM9 11L17 3" },
} satisfies Partial<Record<LucideIconName | CustomIcon, PanelGlyph>>;

export type PanelGlyphName = keyof typeof PANEL_GLYPHS;
export const PANEL_GLYPH_NAMES = Object.keys(PANEL_GLYPHS) as PanelGlyphName[];

export function isPanelGlyph(name: string): name is PanelGlyphName {
  return Object.hasOwn(PANEL_GLYPHS, name);
}
