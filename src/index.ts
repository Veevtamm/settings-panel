"use client";

export {
  FIELD,
  GLASS,
  ICON,
  MUTED,
  dockBarButtonClass,
  fieldChrome,
  momentHudTop,
  pickerChrome,
} from "./settings-panel/chrome";
export type { DockCorner } from "./settings-panel/chrome";
export { L, PANEL_COPY, tx } from "./settings-panel/locale";
export type { Copy, LocaleText, PanelLocale } from "./settings-panel/locale";
export type { ResetDotProps } from "./settings-panel/types";
export {
  SETTING_ANCHORS,
  SETTING_FRAME_ORIENTS,
  SETTING_TEXT_ALIGNS,
  SETTING_X_ANCHORS,
} from "./settings-panel/types";
export type {
  AnchorSetting,
  ColorSetting,
  CustomSetting,
  CustomSettingRender,
  DerivedSetting,
  EasingTarget,
  SpringTarget,
  EnumMark,
  EnumOption,
  EnumSetting,
  FrameOrientSetting,
  NumberSetting,
  PairField,
  PairFieldIcon,
  PairSetting,
  ParamPlacement,
  PlayerController,
  PlayerPhase,
  PlayerSetting,
  PlayerSolo,
  PlayerState,
  RangeSetting,
  RefSetting,
  SettingAnchor,
  SettingFrameOrient,
  SettingTextAlign,
  SettingXAnchor,
  SettingsGroup,
  SettingsLayer,
  SettingsSection,
  TextAlignSetting,
  TextSetting,
  TimelineTarget,
  ToggleSetting,
  XAnchorSetting,
} from "./settings-panel/types";
export {
  lintSettingsSchema,
  reportSettingsSchemaLint,
  LAYER_GROUP_IDS,
  LAYER_GROUP_TITLES,
} from "./settings-panel/schema-lint";
export type {
  SchemaLintIssue,
  SchemaLintInput,
} from "./settings-panel/schema-lint";
export {
  defineParams,
  defaultsOf,
  rowsOf,
  param,
} from "./settings-panel/params";
export type {
  KeyDefault,
  PairParam,
  Params,
  ParamsOf,
  PlayerParam,
  RangeParam,
  SettingsOf,
} from "./settings-panel/params";
export { RowLabel, SettingRow } from "./settings-panel/row";
export {
  formatMoment,
  momentCopyText,
  momentUrl,
  patchPlayerClips,
  readMoment,
  resolvePlayerTotal,
  usePlayerOpen,
  usePlayerState,
} from "./settings-panel/player";
export type {
  PlayerClipsChange,
  PlayerSegment,
} from "./settings-panel/player";
export { SettingsTimeline, SettingsTimelineDockButton, timelinePropsFromPlayer } from "./settings-panel/timeline";
export type {
  SettingsTimelineProps,
  SettingsTimelineSingleProps,
  SettingsTimelineTargetsProps,
} from "./settings-panel/timeline";
export { SettingsMomentHud } from "./settings-panel/moment-hud";
export { SettingsPanel } from "./settings-panel/shell";
export { SECTION_ROW_BAGS, type SectionRowBag } from "./settings-panel/model";
export { DockBarDivider } from "./settings-panel/dock";
export { FieldButton, SettingToggle } from "./settings-panel/fields";
export { CodeField } from "./settings-panel/code-field";
export { CheckboxList, Combobox, RadioGroup } from "./settings-panel/entry-controls";
export type { FieldOption } from "./settings-panel/entry-controls";
export { DateField, MonthField } from "./settings-panel/date-field";
export type { CalendarDate, CalendarMonth } from "./settings-panel/date-field";
export { ProjectRow } from "./settings-panel/project-row";
export type { ProjectRowStatus } from "./settings-panel/project-row";
export { ProjectMenu, projectMenuItems, PROJECT_MENU_WIDTH } from "./settings-panel/project-menu";
export type { ProjectMenuItem } from "./settings-panel/project-menu";
export { PickRadioGroup } from "./settings-panel/pick";
export { SettingChips } from "./settings-panel/chips";
export { SettingCells, SettingSkipReplay } from "./settings-panel/cells";
export {
  SettingStrokeJoin,
  STROKE_JOINS,
  STROKE_JOIN_LABELS,
  isStrokeJoin,
  DEFAULT_MITER_ANGLE,
  miterAngleToLimit,
} from "./settings-panel/stroke-join";
export type { StrokeJoin } from "./settings-panel/stroke-join";
export { useCopyFlash } from "./settings-panel/use-copy-flash";
export { useSettingsHistory } from "./settings-panel/use-history";
export {
  PanelIcon,
  PanelIcon as SfSymbol,
  isPanelIconName,
  isPanelIconName as isSfSymbolName,
  resolvePanelIcon,
  type PanelIconName,
  type PanelIconName as SfSymbolName,
} from "./panel-icon";
export { EasingCurveEditor } from "./easing-curve-editor";
export { AxisCurveEditor } from "./axis-curve-editor";
export type {
  AxisCurveEditorProps,
  AxisGhost,
} from "./axis-curve-editor";
export {
  AXIS_POINTS_MAX,
  AXIS_POINTS_MIN,
  AXIS_X0,
  AXIS_X1,
  CORNER_HANDLE,
  autoHandle,
  cloneAxisHandles,
  cloneAxisPoints,
  ensureAxisHandles,
  insertAxisMid,
  isCornerHandle,
  moveAxisPoint,
  removeAxisBest,
  sampleAxisPath,
  sampleAxisX,
  segmentControls,
  setAxisPointCorner,
  setAxisPointCount,
} from "./lib/axis-curve";
export type { AxisHandle, AxisPoint } from "./lib/axis-curve";
export {
  observePanelTheme,
  readPlotTheme,
} from "./lib/panel-plot-theme";
export type { PlotTheme } from "./lib/panel-plot-theme";

export {
  PANEL_FOCUS_EVENT,
  PANEL_THEME_EVENT,
  focusPanel,
  togglePanel,
  panelThemeStorageKey,
  parsePanelSettingsObject,
  PANEL_FONTS,
  PANEL_STYLES,
  isPanelFont,
  isPanelStyle,
  pickPanelLayout,
  panelLayoutHasChrome,
  readPanelLayout,
  readPanelLocale,
  readPanelFont,
  readPanelStyle,
  readPanelSettings,
  readPanelTheme,
  subscribePanelTheme,
  useDockSlot,
  usePanelLocale,
  usePanelFont,
  usePanelStyle,
  usePanelTheme,
  writePanelLocale,
  writePanelFont,
  writePanelStyle,
  writePanelSettings,
  writePanelTheme,
} from "./lib/panel-theme";
export type {
  PanelFocusDetail,
  PanelSettingsFile,
  PanelTheme,
  PanelFont,
  PanelStyle,
  ChromeWindowId,
} from "./lib/panel-theme";
export { isOverSettingsPanel } from "./lib/is-over-settings-panel";
export { usePrefersReducedMotion } from "./lib/prefers-reduced-motion";
export { TransitionPlayer } from "./lib/transition-player";
export type { TransitionTracks } from "./lib/transition-player";
export { PlayheadClock, PIN_EPSILON, pinNear } from "./lib/playhead";
export { ScrollPinPlayer } from "./lib/scroll-player";
export type {
  ScrollPinPlayerOptions,
  ScrollPinRange,
} from "./lib/scroll-player";
export {
  captionsAtQ,
  clipsTotal,
  fitClipsToTotal,
  layoutClips,
  momentMs,
  resolveTotal,
  autoTotal,
  isTotalAuto,
  TOTAL_AUTO,
  waapiSpan,
} from "./lib/player-clips";
export type { ClipInput, LaidClip } from "./lib/player-clips";
export {
  clampNumber,
  cn,
  loadNum,
  round200,
} from "./lib/utils";
export {
  formatBezierInput,
  parseBezierInput,
  sampleCubicBezier,
  clamp01,
  type CubicBezier,
} from "./lib/cubic-bezier";
export {
  springLinearEasing,
  springSettleMs,
  springValue,
  type SpringConfig,
} from "./lib/spring";
export { SETTINGS_LINK_PARAM, decodeSettingsToken, encodeSettingsToken, settingsLinkUrl } from "./lib/settings-transfer";
export {
  createParamStore,
  type ParamStoreOptions,
} from "./lib/param-store";
export { normalizeHex, parseRgb } from "./lib/hex";
export { FRAME_ORIENTS, type FrameOrient } from "./lib/frame-orient";
export {
  SKIP_PATTERN_ROWS,
  parseSkipCells,
  serializeSkipCells,
} from "./lib/skip-cells";
export { evalNumberExpression } from "./lib/eval-number-expression";
export { copyText } from "./lib/copy-text";
export { useLocalSettingsStore } from "./lib/use-local-settings-store";
export {
  EASING_PRESET_LABELS,
  EASING_PRESET_LIST,
  easingForPreset,
  easingPresetOptions,
  matchEasingPreset,
  type EasingPresetId,
  type ExtraEasingPreset,
} from "./lib/easing-presets";

export { PANEL_VERSION } from "./version";
