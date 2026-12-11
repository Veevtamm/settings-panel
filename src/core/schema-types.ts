import { FRAME_ORIENTS, type FrameOrient } from "../lib/frame-orient";
import type { ExtraEasingPreset } from "../lib/easing-presets";
import type { PanelIconName } from "../lib/panel-icon-names";
import type { Copy, PanelLocale } from "../settings-panel/locale";

export type { Copy, ExtraEasingPreset, PanelLocale };

export type SettingsLayer =
  | "timings"
  | "layout"
  | "type"
  | "color"
  | "motion"
  | "grid";

/** Ignored by rendering: which law of the scene the row belongs to. */
export type ParamPlacement = {
  layer?: SettingsLayer;
};

/**
 * Reset dot: value differs from default; click restores the default.
 * Info: optional ⓘ after the label with a hover tooltip.
 */
export type ResetDotProps = {
  modified?: boolean;
  onResetValue?: () => void;
  info?: string;
  icon?: PanelIconName;
  locale?: PanelLocale;
};

export type NumberSetting<TSettings, TSlot = never> = {
  key: keyof TSettings;
  label: Copy;
  /** ⓘ next to the label: hover tooltip explaining the parameter. */
  info?: Copy;
  /** Optional Lucide glyph before the label (Figma row Icon + Glyph). */
  icon?: PanelIconName;
  /** Default scrub track end. Track grows if the typed value is higher. */
  max: number;
  min: number;
  /** Expandable scrubber under the field (opt-in; not every row). */
  scrub?: boolean;
  /** 86 1×3 − / value / + (like Orient). Ignores `scrub`. */
  stepper?: boolean;
  /** Named ticks on the scrub track. Drag snaps to them unless `tickSnap` is false. */
  tickStops?: readonly { value: number; label: Copy }[];
  /**
   * When `tickStops` are set, drag and arrows snap to those values.
   * `false` — ticks stay as named anchors, value can sit between (Figma Weight).
   */
  tickSnap?: boolean;
  step?: number;
  unit?: string;
  /** Extra 28×28 control flush right of the 86 field. */
  trailing?: TSlot;
  /**
   * `easingTargets[].id` — spline 28 left of the field (timeline inspector).
   * Opens the Bezier view on that target. Omit = no button.
   */
  easingId?: string;
  /** Locked field (Figma Width → Auto when Type is Stretch). */
  readOnly?: boolean;
  /** Shown instead of the number when `readOnly`. */
  readOnlyLabel?: string;
  /** Render this field right under the matching toggle, not after all toggles. */
  after?: keyof TSettings;
} & ParamPlacement;

export type ColorSetting<TSettings> = {
  key: keyof TSettings;
  label: Copy;
  info?: Copy;
  icon?: PanelIconName;
  /** Field 86 + `%` to the right of hex. Swatch stays solid RGB. */
  opacityKey?: keyof TSettings;
  after?: keyof TSettings;
} & ParamPlacement;

export type ToggleSetting<TSettings> = {
  key: keyof TSettings;
  label: Copy;
  info?: Copy;
  icon?: PanelIconName;
  /** Label on the control when value is true */
  onLabel?: Copy;
  /** Label on the control when value is false */
  offLabel?: Copy;
  /** Segment glyph when value is true (Тема `moon`; ориентация `rectangle-horizontal`). */
  onIcon?: PanelIconName;
  /** Segment glyph when value is false (Тема `sun`; ориентация `rectangle-vertical`). */
  offIcon?: PanelIconName;
  /**
   * Omit = switch 52×28. Named pair of modes: `segment` (or `dropdown`).
   * `action` = Panel / Action 86 — one button, label flips (`offLabel` / `onLabel`).
   * Not an enum cycle. Three or more values: `EnumSetting` dropdown.
   */
  control?: "dropdown" | "segment" | "action";
  /** Segment track width. Default 86; /7 Тип **176**. */
  controlWidth?: number;
  /** Render this toggle under the matching number / pair field / other toggle. */
  after?: keyof TSettings;
  /** Switch on = stored false (label describes the default-off key). */
  invert?: boolean;
} & ParamPlacement;

export const SETTING_ANCHORS = [
  "top left",
  "top",
  "top right",
  "left",
  "center",
  "right",
  "bottom left",
  "bottom",
  "bottom right",
] as const;

export type SettingAnchor = (typeof SETTING_ANCHORS)[number];

export const SETTING_X_ANCHORS = ["left", "center", "right"] as const;

export type SettingXAnchor = (typeof SETTING_X_ANCHORS)[number];

export const SETTING_TEXT_ALIGNS = [
  "left",
  "center",
  "right",
  "justify",
] as const;

export type SettingTextAlign = (typeof SETTING_TEXT_ALIGNS)[number];

export const SETTING_FRAME_ORIENTS = FRAME_ORIENTS;
export type SettingFrameOrient = FrameOrient;

export type AnchorSetting<TSettings> = {
  key: keyof TSettings;
  label: Copy;
  info?: Copy;
  icon?: PanelIconName;
  /** Render this picker right under the matching toggle. */
  after?: keyof TSettings;
} & ParamPlacement;

export type XAnchorSetting<TSettings> = {
  key: keyof TSettings;
  label: Copy;
  info?: Copy;
  icon?: PanelIconName;
  /** Render this picker right under the matching toggle or number field. */
  after?: keyof TSettings;
} & ParamPlacement;

export type TextAlignSetting<TSettings> = {
  key: keyof TSettings;
  label: Copy;
  info?: Copy;
  icon?: PanelIconName;
  after?: keyof TSettings;
} & ParamPlacement;

export type FrameOrientSetting<TSettings> = {
  key: keyof TSettings;
  label: Copy;
  info?: Copy;
  icon?: PanelIconName;
  after?: keyof TSettings;
} & ParamPlacement;

export type EnumMark = "from-start" | "from-center" | "from-end";

export type EnumOption = {
  value: string;
  label: Copy;
  /** Orient 1×3 glyph in a segment enum (folio Decrypt Порядок). */
  mark?: EnumMark;
};

export type EnumSetting<TSettings> = {
  key: keyof TSettings;
  label: Copy;
  info?: Copy;
  icon?: PanelIconName;
  options: readonly EnumOption[];
  /** `segment` = Orient 1×3 (2–3 options). Default dropdown 176. */
  control?: "dropdown" | "segment";
  /**
   * Trigger width in px. Default **176** (Figma), not leftover fill.
   * Preset / bezier selects are separate and still fill the row.
   */
  controlWidth?: number;
  /** Render this control right under the matching toggle. */
  after?: keyof TSettings;
} & ParamPlacement;

export type TextSetting<TSettings> = {
  key: keyof TSettings;
  label: Copy;
  info?: Copy;
  icon?: PanelIconName;
  /**
   * Line count. Default **3** (textarea). `1` is a single-line field, 28px,
   * same height as the other row controls.
   */
  rows?: number;
  /** Render this field right under the matching toggle. */
  after?: keyof TSettings;
} & ParamPlacement;

export type RangeSetting<TSettings> = {
  fromKey: keyof TSettings;
  toKey: keyof TSettings;
  label: Copy;
  info?: Copy;
  icon?: PanelIconName;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  /** Dual-thumb track under the row (default). `false` = pair of fields only, like Figma Wght. */
  track?: boolean;
  after?: keyof TSettings;
} & ParamPlacement;

export type PairFieldIcon = "gapX" | "gapY" | "padX" | "padY";

export type PairField<TSettings> = {
  key: keyof TSettings;
  /** Full parameter name — goes to aria-label and the field tooltip. */
  ariaLabel: Copy;
  icon: PairFieldIcon;
  min: number;
  max: number;
  step?: number;
  unit?: string;
};

/** Two related number fields in one row: shared label, icon prefix inside each field. */
export type PairSetting<TSettings> = {
  label: Copy;
  info?: Copy;
  icon?: PanelIconName;
  fields: readonly [PairField<TSettings>, PairField<TSettings>];
  after?: keyof TSettings;
} & ParamPlacement;

/** One clip on the player track. `kind: "pause"` is a packed hole (empty track), not a labeled clip. Prefer `startKey` on the next phase. */
export type PlayerPhase<TSettings> = {
  key: keyof TSettings;
  /** Absolute start. Omit = pack after the previous packed phase. */
  startKey?: keyof TSettings;
  /** Added to `startKey`: `startIndex × settings[startStepKey]`. Shared by a run of rows. */
  startIndex?: number;
  startStepKey?: keyof TSettings;
  /** Ms added to `startKey` when the gap is not a constant step. Later rows stay put when dragged. */
  startPad?: number;
  caption: Copy;
  kind: "phase" | "pause";
  max: number;
  /**
   * E1: the phase is `count` staggered lines. `key` = one line's duration,
   * `stepKey` = offset between lines; the clip spans
   * `key + (count − 1) × step`. Dock shows the lines as child lanes.
   */
  stagger?: PhaseStagger<TSettings>;
};

export type PhaseStagger<TSettings> = {
  count: number;
  stepKey: keyof TSettings;
  /** Step ceiling. Omit = `max` of the phase. */
  stepMax?: number;
  /** Child lane label; «строка» → «строка 1», «строка 2»… */
  caption?: Copy;
  /** Omit the child lanes. The bar still spans `count` steps. */
  lanes?: boolean;
};

/** Loop one phase; other tagged tracks freeze at `from`. */
export type PlayerSolo = {
  phase: number;
  from: number;
  to: number;
};

/** Playhead snapshot the scene publishes to the panel. */
export type PlayerState = {
  /** Position along the whole transition, 0…1. */
  q: number;
  playing: boolean;
  direction: 1 | -1;
  /** Slow-down multiplier ×1 / ×3 / ×5 / ×10 — not a setting. */
  speed: number;
  /** Wheel drives the phase instead of the scene. */
  scrollView: boolean;
  /** Timeline / in-panel player is open — scene shows the Moment HUD. */
  open: boolean;
  /** Pinned moments, 0…1. */
  pins: readonly number[];
  solo: PlayerSolo | null;
};

/** Scene side of the player — the stand owns the transition, the panel only asks. */
export type PlayerController = {
  /** Stable per-page id — keys the `?moment=<id>:<q>` URL entry (several players may live on one page). */
  readonly id: string;
  getState(): PlayerState;
  subscribe(listener: (state: PlayerState) => void): () => void;
  /** Stop-frame at q. */
  seek(q: number): void;
  /** Run from the current position in this direction. */
  play(direction: 1 | -1): void;
  pause(): void;
  setSpeed(speed: number): void;
  setScrollView(on: boolean): void;
  /** Open from q = 0. Close resets viewing (q = 0, pause, scroll-view off). Pins stay. */
  setOpen(on: boolean): void;
  /** Pin the current moment; pinning the same moment again clears it. */
  togglePin(): void;
  /** Loop this phase window; `null` restores the full transition. */
  setSolo(solo: PlayerSolo | null): void;
};

/** Phased transition: keys for the `SettingsTimeline` dock. */
export type PlayerSetting<TSettings> = {
  label: Copy;
  info?: Copy;
  icon?: PanelIconName;
  /** Timeline length in `unit` — its own value; phases live inside it (min … total). */
  totalKey: keyof TSettings;
  /** Row label for `totalKey`. Omit = «Время анимации»; scroll pins say «Длина пина». */
  totalLabel?: Copy;
  /**
   * A4: stored `totalKey` ≤ 0 (`TOTAL_AUTO`) means the length is max(clip end),
   * not a ceiling. Field 86 shows «Auto»; click unlatches to the current span.
   * Reset to 0 latches back. Omit = always the stored number (current scenes).
   */
  totalAuto?: boolean;
  phases: readonly PlayerPhase<TSettings>[];
  /** `ms` (default) for WAAPI transitions, `vh` for scroll pins (`ScrollPinPlayer`). Ruler and HUD follow. */
  unit?: string;
  min?: number;
  step?: number;
  controller: PlayerController;
} & ParamPlacement;
