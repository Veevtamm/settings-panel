import type { PanelIconName } from "../lib/panel-icon-names";
import {
  SETTING_ANCHORS,
  SETTING_FRAME_ORIENTS,
  SETTING_TEXT_ALIGNS,
  SETTING_X_ANCHORS,
  type AnchorSetting,
  type ColorSetting,
  type Copy,
  type EnumMark,
  type EnumOption,
  type EnumSetting,
  type ExtraEasingPreset,
  type FrameOrientSetting,
  type NumberSetting as CoreNumberSetting,
  type PairField,
  type PairFieldIcon,
  type PairSetting,
  type PanelLocale,
  type ParamPlacement,
  type PhaseStagger,
  type PlayerController,
  type PlayerPhase,
  type PlayerSetting,
  type PlayerSolo,
  type PlayerState,
  type RangeSetting,
  type ResetDotProps,
  type SettingAnchor,
  type SettingFrameOrient,
  type SettingTextAlign,
  type SettingXAnchor,
  type SettingsLayer,
  type TextAlignSetting,
  type TextSetting,
  type ToggleSetting,
  type XAnchorSetting,
} from "../core/schema-types";

export {
  SETTING_ANCHORS,
  SETTING_FRAME_ORIENTS,
  SETTING_TEXT_ALIGNS,
  SETTING_X_ANCHORS,
  type AnchorSetting,
  type ColorSetting,
  type Copy,
  type EnumMark,
  type EnumOption,
  type EnumSetting,
  type ExtraEasingPreset,
  type FrameOrientSetting,
  type PairField,
  type PairFieldIcon,
  type PairSetting,
  type PanelLocale,
  type ParamPlacement,
  type PhaseStagger,
  type PlayerController,
  type PlayerPhase,
  type PlayerSetting,
  type PlayerSolo,
  type PlayerState,
  type RangeSetting,
  type ResetDotProps,
  type SettingAnchor,
  type SettingFrameOrient,
  type SettingTextAlign,
  type SettingXAnchor,
  type SettingsLayer,
  type TextAlignSetting,
  type TextSetting,
  type ToggleSetting,
  type XAnchorSetting,
};

export type NumberSetting<TSettings> = CoreNumberSetting<TSettings, unknown>;

/**
 * One animation on the shared dock: the player plus the store it writes.
 * Leave the argument off for a dock that mixes scenes. A typed scene writes
 * `TimelineTarget<TSettings>`, and that value still fits the mixed list.
 */
export type TimelineTarget<TSettings = any> = {
  player: PlayerSetting<TSettings>;
  settings: TSettings;
  defaultSettings?: TSettings;
  onSettingsChange: (patch: Partial<TSettings>) => void;
  /** Phase index → `EasingTarget.id`. The timeline menu assigns a template or a saved curve onto it. */
  easingIds?: readonly (string | undefined)[];
  /** Custom curve handler; wins over `easingIds`. */
  onEditCurve?: (phase: number) => void;
};

/** Scene widget inside a subsection — not a new core row type. */
export type CustomSettingRender<TSettings> = (ctx: {
  settings: TSettings;
  onSettingsChange: (next: Partial<TSettings>) => void;
  rowReset: (key: keyof TSettings, info?: Copy) => ResetDotProps;
  locale: PanelLocale;
}) => unknown;

export type CustomSetting<TSettings> = {
  id: string;
  render: CustomSettingRender<TSettings>;
  /** Park under this setting’s row; omit = after texts, before numbers. */
  after?: keyof TSettings;
  /** Keys this widget writes — Reset / Copy count them. */
  keys?: readonly { key: keyof TSettings; label: Copy }[];
} & ParamPlacement;

/** Same control again in another section — looks up the original row by key. */
export type RefSetting<TSettings> = {
  ref: keyof TSettings;
  after?: keyof TSettings;
} & ParamPlacement;

/** Read-only computed field. `id` is not a settings key. */
export type DerivedSetting<TSettings> = {
  id: string;
  label: Copy;
  info?: Copy;
  icon?: PanelIconName;
  unit?: string;
  compute: (settings: TSettings) => number | string;
  /** Format the computed value for the field; default: numbers → up to 2 decimals trimmed, strings as-is. */
  format?: (value: number | string) => string;
  after?: keyof TSettings;
  layer?: SettingsLayer;
};

export type SettingsSection<TSettings> = {
  title: Copy;
  /** Lucide glyph before the subsection title. Omit = no icon (until picked in Edit sections). */
  icon?: PanelIconName;
  /** Rows in the group body, no subsection header / collapse. */
  untitled?: boolean;
  settings?: NumberSetting<TSettings>[];
  pairs?: PairSetting<TSettings>[];
  ranges?: RangeSetting<TSettings>[];
  colors?: ColorSetting<TSettings>[];
  toggles?: ToggleSetting<TSettings>[];
  anchors?: AnchorSetting<TSettings>[];
  xAnchors?: XAnchorSetting<TSettings>[];
  textAligns?: TextAlignSetting<TSettings>[];
  orients?: FrameOrientSetting<TSettings>[];
  enums?: EnumSetting<TSettings>[];
  texts?: TextSetting<TSettings>[];
  custom?: CustomSetting<TSettings>[];
  refs?: RefSetting<TSettings>[];
  derived?: DerivedSetting<TSettings>[];
  /** Eye next to the subsection chevron — boolean visibility, not a row. */
  visibilityKey?: keyof TSettings;
} & ParamPlacement;

export type SettingsGroup<TSettings> = {
  id: string;
  title: Copy;
  /** Lucide glyph before the title. Omit when no glyph fits the section. */
  icon?: PanelIconName;
  sections: SettingsSection<TSettings>[];
  /** Eye next to the group chevron — boolean visibility, not a row. */
  visibilityKey?: keyof TSettings;
  /** Control before the title. Back in a folder drill. */
  headerLeading?: unknown;
  /** Control left of the group chevron (folio Decrypt Replay). */
  headerAction?: unknown;
} & ParamPlacement;

export type EasingTarget = {
  id: string;
  label: Copy;
};

/** Spring window target: values live in `settings.springs[id]`. */
export type SpringTarget = {
  id: string;
  label: Copy;
};

export type SettingsPanelProps<TSettings> = {
  defaultOpenSections?: string[];
  easingTargets?: readonly EasingTarget[];
  /** Spring window (`activity` in the Dock Bar); needs `springs` in `TSettings`. */
  springTargets?: readonly SpringTarget[];
  /**
   * Scene-only Bezier presets appended to the built-in list.
   * Omit = package list only. Do not put these curves in `EASING_PRESETS`.
   */
  easingPresetExtras?: readonly ExtraEasingPreset[];
  /** Axis / plot editor — own dock view (`waypoints`), not a scene section. */
  curveSection?: unknown;
  curveSectionTitle?: Copy;
  /** Header glyph in the Axis view (default `waypoints`). */
  curveSectionIcon?: PanelIconName;
  /** Dock Bar scene trigger (default `sliders-horizontal`). */
  sceneIcon?: PanelIconName;
  /** Dock Bar hover chip + aria for the scene trigger (default «Панель сцены»). */
  sceneLabel?: Copy;
  /** Panel Settings **Положение** reset row. Default `true`. */
  chromeLayoutRow?: boolean;
  /** Panel Settings **Версия** row. Default `true`. */
  versionRow?: boolean;
  /** Reset all settings to defaults */
  onReset?: () => void;
  /** Per-row reset dots: rows whose value differs from these defaults get a dot. */
  defaultSettings?: TSettings;
  /**
   * Dots that restore a row to `defaultSettings`. Default on.
   * Off for a CMS: edits stay until the scene's own save, they do not snap back to the schema default.
   */
  valueReset?: boolean;
  /** Scene buttons (34) in the Dock Bar group after Reset · Copy; their own glass is stripped inside the bar. */
  dockExtra?: unknown;
  /**
   * Dock Bar slot when `${panelId}:panel-settings` has no `dockSlot`.
   * Omit = top-center. Drag still persists; scene Reset does not clear.
   */
  defaultDockCorner?:
    | "top-left"
    | "top-center"
    | "top-right"
    | "bottom-left"
    | "bottom-center"
    | "bottom-right";
  /**
   * Persist dock corner, float, and window size to `${id}:panel-settings`
   * instead of `panelId` — one chrome layout for every scene on a site.
   * Also the React key: one mounted `SettingsPanel` can swap `panelId`
   * without remounting the Dock Bar.
   */
  layoutPanelId?: string;
  onSettingsChange: (next: Partial<TSettings>) => void;
  panelId: string;
  settings: TSettings;
  groups: SettingsGroup<TSettings>[];
  storageLabel: string;
  /**
   * Opt-in ⌘M to toggle the **scene** panel (`sliders-horizontal`). Omit /
   * `false` = dock buttons only (default). Gear still opens Panel Settings.
   */
  shortcut?: boolean;
  /**
   * ⌘\ hides / shows the whole dock (gear column, panel, timeline). Hiding
   * closes the panel and the dock players. Default `true`; `false` leaves ⌘\
   * to the browser / scene.
   */
  hideShortcut?: boolean;
  /**
   * G3: ⌘Z / ⇧⌘Z undo / redo panel edits of this session (rows, reset dots,
   * Reset, presets) outside text fields. Default `true`; `false` leaves ⌘Z to
   * the scene. Timeline clip drags are not in the history.
   */
  undoShortcut?: boolean;
  /**
   * B5: unmount the gear / window. vozdvizhenka used `NODE_ENV==='production'`
   * around the mount — pass `enabled={process.env.NODE_ENV !== "production"}`.
   */
  enabled?: boolean;
  /**
   * B5: hide when viewport is narrower than this (px). dilusa used
   * `[data-settings-panel]{display:none}` ≤480 — pass `hideBelow={480}`.
   */
  hideBelow?: number;
  /**
   * Players of the `SettingsTimeline` dock. Their `totalKey` / phase / start
   * keys join Reset, Copy, and the dock badge.
   */
  players?: readonly PlayerSetting<TSettings>[];
  /** Dock Bar search (лупа). Default `true`. */
  dockSearch?: boolean;
  /**
   * Skip the Dock Bar, keep the scene window. For a second panel that
   * shares the site bar (`layoutPanelId` + `dockExtra` on the owner).
   */
  hideDock?: boolean;
};
