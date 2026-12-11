import type { Snippet } from "svelte";
import type {
  AnchorSetting,
  ColorSetting,
  Copy,
  DockCorner,
  EnumSetting,
  ExtraEasingPreset,
  FrameOrientSetting,
  NumberSetting,
  PairSetting,
  PanelIconName,
  PanelLocale,
  ParamPlacement,
  PlayerSetting,
  RangeSetting,
  SettingsLayer,
  TextAlignSetting,
  TextSetting,
  ToggleSetting,
  XAnchorSetting,
} from "../../core";

export type Slot = Snippet;

export type EasingTarget = {
  id: string;
  label: Copy;
};

export type SpringTarget = {
  id: string;
  label: Copy;
};

export type SvelteNumberSetting<TSettings> = NumberSetting<TSettings, Slot>;

export type SvelteDerivedSetting<TSettings> = {
  id: string;
  label: Copy;
  info?: Copy;
  icon?: PanelIconName;
  unit?: string;
  compute: (settings: TSettings) => number | string;
  format?: (value: number | string) => string;
  after?: keyof TSettings;
  layer?: SettingsLayer;
};

export type SvelteRefSetting<TSettings> = {
  ref: keyof TSettings;
  after?: keyof TSettings;
} & ParamPlacement;

export type SvelteCustomContext<TSettings> = {
  settings: TSettings;
  onSettingsChange: (patch: Partial<TSettings>) => void;
  locale: PanelLocale;
};

export type SvelteCustomSetting<TSettings> = {
  id: string;
  render: Snippet<[SvelteCustomContext<TSettings>]>;
  after?: keyof TSettings;
  keys?: readonly { key: keyof TSettings; label: Copy }[];
} & ParamPlacement;

export type SvelteSettingsSection<TSettings> = {
  title: Copy;
  icon?: PanelIconName;
  untitled?: boolean;
  settings?: readonly SvelteNumberSetting<TSettings>[];
  pairs?: readonly PairSetting<TSettings>[];
  ranges?: readonly RangeSetting<TSettings>[];
  colors?: readonly ColorSetting<TSettings>[];
  toggles?: readonly ToggleSetting<TSettings>[];
  anchors?: readonly AnchorSetting<TSettings>[];
  xAnchors?: readonly XAnchorSetting<TSettings>[];
  textAligns?: readonly TextAlignSetting<TSettings>[];
  orients?: readonly FrameOrientSetting<TSettings>[];
  enums?: readonly EnumSetting<TSettings>[];
  texts?: readonly TextSetting<TSettings>[];
  derived?: readonly SvelteDerivedSetting<TSettings>[];
  refs?: readonly SvelteRefSetting<TSettings>[];
  custom?: readonly SvelteCustomSetting<TSettings>[];
  visibilityKey?: keyof TSettings;
} & ParamPlacement;

export type SvelteSettingsGroup<TSettings> = {
  id: string;
  title: Copy;
  icon?: PanelIconName;
  sections: readonly SvelteSettingsSection<TSettings>[];
  visibilityKey?: keyof TSettings;
  headerLeading?: Slot;
  headerAction?: Slot;
} & ParamPlacement;

export type SvelteSettingsPanelProps<TSettings extends Record<string, unknown>> = {
  panelId: string;
  layoutPanelId?: string;
  storageLabel: string;
  settings: TSettings;
  defaultSettings?: TSettings;
  onSettingsChange: (patch: Partial<TSettings>) => void;
  onReset?: () => void;
  groups: readonly SvelteSettingsGroup<TSettings>[];
  players?: readonly PlayerSetting<TSettings>[];
  defaultOpenSections?: readonly string[];
  easingTargets?: readonly EasingTarget[];
  springTargets?: readonly SpringTarget[];
  easingPresetExtras?: readonly ExtraEasingPreset[];
  curveSection?: Slot;
  curveSectionTitle?: Copy;
  curveSectionIcon?: PanelIconName;
  dockExtra?: Slot;
  sceneIcon?: PanelIconName;
  sceneLabel?: Copy;
  defaultDockCorner?: DockCorner;
  valueReset?: boolean;
  chromeLayoutRow?: boolean;
  versionRow?: boolean;
  dockSearch?: boolean;
  hideDock?: boolean;
  shortcut?: boolean;
  hideShortcut?: boolean;
  enabled?: boolean;
  hideBelow?: number;
  contained?: boolean;
};
