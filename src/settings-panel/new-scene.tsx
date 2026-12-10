"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { evalNumberExpression } from "../lib/eval-number-expression";
import { isPhysicalKey, isTextFieldTarget, SCENE_PANEL_CODES } from "../lib/hotkeys";
import {
  PANEL_FOCUS_EVENT,
  readPanelLayout,
  usePanelLocale,
  usePanelTheme,
  writePanelLocale,
  writePanelSettings,
  writePanelTheme,
  type PanelFocusDetail,
  type PanelLocale,
} from "../lib/panel-theme";
import { usePrefersReducedMotion } from "../lib/prefers-reduced-motion";
import {
  decodeSettingsToken,
  encodeSettingsToken,
  SETTINGS_LINK_PARAM,
  settingsLinkUrl,
} from "../lib/settings-transfer";
import { copyText } from "../lib/copy-text";
import { PANEL_VERSION } from "../version";
import { resolvePanelIcon, type PanelIconName } from "../panel-icon";
import { changeModel, formatDefaultsHandoff } from "./change-model";
import { COPY_DONE_MS, PANEL_EXIT_MS, type DockCorner } from "./chrome";
import {
  AnchorPick,
  ChangedName,
  ColorPicker,
  DockAnchorContext,
  DockButton,
  DockGlyph,
  DockedWindows,
  FloatWindow,
  FloatingMenu,
  HideDockKeys,
  IconPick,
  KitTheme,
  Menu,
  MotionWindow,
  NEW_PANEL_H_MIN,
  NEW_PANEL_W_MAX,
  NEW_PANEL_W_MIN,
  NumberStepper,
  PanelIcon,
  PanelLocale as KitLocale,
  ParametersPanel,
  PickGlyph,
  Pop,
  Row,
  RowHint,
  ScreenDock,
  Section,
  SectionCollapse,
  SectionFoldContext,
  Segment,
  Sortable,
  TextField,
  Toast,
  Track,
  ValueField,
  WindowTitle,
  formatColor,
  hexToHsva,
  hsvaToRgb,
  panelHeightCap,
  parseColorInput,
  rgbToHex,
  rowLabel,
  rowMenuClass,
  swatchButtonClass,
  switchTrackClass,
  trimNum,
  useHideDockShortcut,
  type ColorFormat,
  type DockAnchor,
  type Hsva,
} from "./kit-ui";
import { copyKey, tx, type Copy } from "./locale";
import {
  filterGroupsByKeys,
  filterGroupsBySearch,
  omitPlayerKeyRows,
  valuesEqual,
} from "./model";
import { PairGlyph } from "./number";
import { PanelStyleProvider } from "./panel-style";
import { usePlayerOpen } from "./player";
import { useDeferredMount } from "./row";
import { bindSettingsHistory, useSettingsHistory } from "./use-history";
import type {
  AnchorSetting,
  ColorSetting,
  CustomSetting,
  DerivedSetting,
  EasingTarget,
  EnumSetting,
  ExtraEasingPreset,
  FrameOrientSetting,
  NumberSetting,
  PairSetting,
  PlayerController,
  PlayerSetting,
  RangeSetting,
  RefSetting,
  SettingsGroup,
  SettingsSection,
  SpringTarget,
  TextAlignSetting,
  TextSetting,
  ToggleSetting,
  XAnchorSetting,
} from "./types";
import type { CubicBezier } from "../lib/cubic-bezier";
import type { SpringConfig } from "../lib/spring";

type SceneProps<TSettings> = {
  panelId: string;
  layoutPanelId: string;
  storageLabel: string;
  settings: TSettings;
  defaultSettings?: TSettings;
  onSettingsChange: (patch: Partial<TSettings>) => void;
  onReset?: () => void;
  groups: readonly SettingsGroup<TSettings>[];
  players: readonly PlayerSetting<TSettings>[];
  defaultOpenSections: readonly string[];
  easingTargets: readonly EasingTarget[];
  springTargets: readonly SpringTarget[];
  easingPresetExtras?: readonly ExtraEasingPreset[];
  curveSection?: ReactNode;
  curveSectionTitle?: Copy;
  curveSectionIcon?: PanelIconName;
  dockExtra?: ReactNode;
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
  undoShortcut?: boolean;
};

type RowItem = {
  id: string;
  label: string;
  after?: string;
  keys: string[];
  node: ReactNode;
};

function commitNumber(
  raw: string,
  current: number,
  min: number,
  max: number,
  apply: (value: number) => void,
) {
  const parsed = evalNumberExpression(raw, current);
  if (parsed == null) return;
  apply(Math.min(max, Math.max(min, parsed)));
}

function Name({
  label,
  changed,
  onReset,
  hint,
}: {
  label: string;
  changed: boolean;
  onReset: () => void;
  hint?: string;
}) {
  const name = <ChangedName changed={changed} label={label} onReset={onReset} />;
  return hint ? <RowHint text={hint}>{name}</RowHint> : name;
}

function Switch({
  on,
  label,
  onClick,
}: {
  on: boolean;
  label: string;
  onClick: () => void;
}) {
  const reduce = usePrefersReducedMotion();
  const slide = reduce
    ? ""
    : "transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]";
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      onClick={onClick}
      className={switchTrackClass(on)}
    >
      <span
        className={`absolute top-0 left-0 size-6 rounded bg-black inset-ring inset-ring-white ${on ? "translate-x-6" : ""} ${slide}`}
      />
    </button>
  );
}

function PlayerDockButton({
  controller,
  label,
}: {
  controller: PlayerController;
  label: string;
}) {
  const open = usePlayerOpen(controller);
  return (
    <DockButton
      name="timer"
      label={label}
      active={open}
      onClick={() => controller.setOpen(!open)}
    />
  );
}

function orderRows(items: RowItem[]) {
  const unused = new Set(items);
  const out: RowItem[] = [];
  const take = (parent: string[] | null) => {
    const parentSet = parent == null ? null : new Set(parent);
    for (const item of items) {
      if (!unused.has(item)) continue;
      const match =
        parentSet == null ? item.after == null : parentSet.has(item.after ?? "");
      if (!match) continue;
      unused.delete(item);
      out.push(item);
      take(item.keys);
    }
  };
  take(null);
  for (const item of items) if (unused.has(item)) out.push(item);
  return out;
}

function sectionFoldId(groupId: string, title: Copy) {
  return `${groupId}:${copyKey(title)}`;
}

export function NewScene<TSettings extends Record<string, unknown>>({
  panelId,
  layoutPanelId,
  storageLabel,
  settings,
  defaultSettings,
  onSettingsChange,
  onReset,
  groups,
  players,
  defaultOpenSections,
  easingTargets,
  springTargets,
  curveSection,
  curveSectionTitle,
  curveSectionIcon = "waypoints",
  dockExtra,
  sceneIcon = "sliders-horizontal",
  sceneLabel,
  defaultDockCorner,
  valueReset = true,
  chromeLayoutRow = true,
  versionRow = true,
  dockSearch = true,
  hideDock = false,
  shortcut = false,
  hideShortcut = true,
  undoShortcut = true,
}: SceneProps<TSettings>) {
  const locale = usePanelLocale(layoutPanelId);
  const theme = usePanelTheme(layoutPanelId);
  const reduce = usePrefersReducedMotion();
  const tt = (ru: string, en: string) => (locale === "en" ? en : ru);
  const labelOf = (copy: Copy) => tx(copy, locale);

  const history = useSettingsHistory({
    settings,
    onSettingsChange,
    enabled: undoShortcut,
  });
  const applyPatch = useCallback(
    (patch: Partial<TSettings>, label?: string) => {
      if (undoShortcut) history.record(patch, label);
      else onSettingsChange(patch);
    },
    [undoShortcut, history.record, onSettingsChange],
  );

  useEffect(() => {
    if (!undoShortcut) return;
    return bindSettingsHistory(panelId, (patch, label) =>
      history.record(patch as Partial<TSettings>, label),
    );
  }, [panelId, undoShortcut, history.record]);

  const initialCorner = useMemo<DockCorner>(() => {
    if (typeof window === "undefined") return defaultDockCorner ?? "top-center";
    const stored = readPanelLayout(panelId, layoutPanelId).dockSlot;
    return stored ?? defaultDockCorner ?? "top-center";
  }, [panelId, layoutPanelId, defaultDockCorner]);

  const [open, setOpen] = useState(false);
  const panelMounted = useDeferredMount(open, reduce, PANEL_EXIT_MS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [motionOpen, setMotionOpen] = useState(false);
  const [motionType, setMotionType] = useState<"easing" | "physics">(
    easingTargets.length > 0 ? "easing" : "physics",
  );
  const [curveId, setCurveId] = useState(easingTargets[0]?.id ?? "");
  const [springId, setSpringId] = useState(springTargets[0]?.id ?? "");
  const [axisOpen, setAxisOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteKey, setPaletteKey] = useState("");
  const [format, setFormat] = useState<ColorFormat>("hex");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [changedOnly, setChangedOnly] = useState(false);
  const [scrubKey, setScrubKey] = useState<string | null>(null);

  const [closed, setClosed] = useState<Set<string>>(() => {
    const openSet = new Set(defaultOpenSections);
    const next = new Set<string>();
    for (const group of groups) {
      if (openSet.has(group.id)) continue;
      for (const section of group.sections) {
        next.add(sectionFoldId(group.id, section.title));
      }
    }
    return next;
  });

  const toggleSection = useCallback((id: string) => {
    setClosed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const sectionFold = useMemo(
    () => ({ closed, toggle: toggleSection }),
    [closed, toggleSection],
  );

  const [panelW, setPanelW] = useState(NEW_PANEL_W_MIN);
  const [panelH, setPanelH] = useState<number | null>(null);
  const [placeEpoch, setPlaceEpoch] = useState(0);
  const [dockAnchor, setDockAnchor] = useState<DockAnchor | null>(null);
  const [copied, setCopied] = useState<"file" | "link" | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string; detail?: string } | null>(null);
  const [dockHidden, setDockHidden] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((text: string, detail?: string) => {
    if (toastTimer.current != null) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text, detail });
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, 2400);
  }, []);

  useEffect(() => {
    const notice = history.notice;
    if (!notice) return;
    const count = Object.keys(notice.step.after).length;
    const prefix = notice.kind === "undo" ? tt("Отменено", "Undone") : tt("Возвращено", "Redone");
    const detail = notice.step.label
      ? notice.step.label
      : count === 1
        ? Object.keys(notice.step.after)[0]
        : `${count}`;
    showToast(prefix, detail);
  }, [history.notice, showToast]);

  // Apply `?settings=<token>` link on mount if it targets this panelId.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const token = url.searchParams.get(SETTINGS_LINK_PARAM);
    if (!token) return;
    const decoded = decodeSettingsToken(token, panelId);
    if (!decoded) return;
    const patch: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(decoded)) {
      if (key in settings && typeof settings[key] === typeof val) {
        patch[key] = val;
      }
    }
    if (Object.keys(patch).length > 0) {
      applyPatch(patch as Partial<TSettings>, tt("Из ссылки", "From link"));
      showToast(tt("Применено из ссылки", "Applied from link"), `${Object.keys(patch).length}`);
    }
    url.searchParams.delete(SETTINGS_LINK_PARAM);
    window.history.replaceState({}, "", url.toString());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelId]);

  function toggleDock() {
    const next = !dockHidden;
    setDockHidden(next);
    if (!next) return;
    setOpen(false);
    setSettingsOpen(false);
    setMotionOpen(false);
    setAxisOpen(false);
    setPaletteOpen(false);
    setSearchOpen(false);
    for (const player of players) player.controller.setOpen(false);
  }
  useHideDockShortcut(toggleDock, hideShortcut);

  // Opt-in ⌘M / Ctrl+M to toggle the scene panel.
  useEffect(() => {
    if (!shortcut) return;
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      if (!isPhysicalKey(event, SCENE_PANEL_CODES)) return;
      if (isTextFieldTarget(event.target)) return;
      event.preventDefault();
      setDockHidden(false);
      setOpen((value) => !value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut]);

  // External `focusPanel` / `togglePanel` events.
  useEffect(() => {
    const onFocus = (event: Event) => {
      const detail = (event as CustomEvent<PanelFocusDetail>).detail;
      if (!detail || detail.panelId !== panelId) return;
      setDockHidden(false);
      if (detail.toggle) {
        setOpen((value) => !value);
        return;
      }
      if (detail.easingId) {
        setCurveId(detail.easingId);
        setMotionType("easing");
        setMotionOpen(true);
        return;
      }
      if (detail.group === "bezier" || detail.group === "curves") {
        setMotionOpen(true);
        return;
      }
      if (detail.group === "axis") {
        setAxisOpen(true);
        return;
      }
      setOpen(true);
      if (detail.group) {
        const target = groups.find((item) => item.id === detail.group);
        if (target) {
          setClosed((current) => {
            const next = new Set(current);
            for (const section of target.sections) {
              next.delete(sectionFoldId(target.id, section.title));
            }
            return next;
          });
        }
      }
    };
    window.addEventListener(PANEL_FOCUS_EVENT, onFocus);
    return () => window.removeEventListener(PANEL_FOCUS_EVENT, onFocus);
  }, [panelId, groups]);

  const activeGroups = useMemo(
    () => omitPlayerKeyRows(groups, players),
    [groups, players],
  );

  const model = useMemo(
    () =>
      changeModel({
        settings,
        defaultSettings,
        groups: activeGroups,
        players,
        easingTargets,
        springTargets,
        hasCurveSection: Boolean(curveSection),
        sectionIcons: {},
      }),
    [settings, defaultSettings, activeGroups, players, easingTargets, springTargets, curveSection],
  );

  const changedKeySet = useMemo(
    () => new Set<keyof TSettings>(model.listedChangedKeys),
    [model.listedChangedKeys],
  );

  useEffect(() => {
    if (changedOnly && model.changedCount === 0) setChangedOnly(false);
  }, [changedOnly, model.changedCount]);

  const colors = useMemo(() => {
    const list: { key: string; opacityKey?: string; label: string }[] = [];
    const seen = new Set<string>();
    for (const group of activeGroups) {
      for (const section of group.sections) {
        for (const color of section.colors ?? []) {
          const key = String(color.key);
          if (seen.has(key)) continue;
          seen.add(key);
          list.push({
            key,
            opacityKey:
              color.opacityKey == null ? undefined : String(color.opacityKey),
            label: labelOf(color.label),
          });
        }
      }
    }
    return list;
  }, [activeGroups, locale]);

  const activeColor = colors.find((color) => color.key === paletteKey) ?? colors[0];
  const activeHsva = (): Hsva => {
    if (!activeColor) return { h: 0, s: 0, v: 0, a: 1 };
    const raw = String(settings[activeColor.key] ?? "#000000");
    const body = raw.replace("#", "");
    const hex = /^[0-9a-fA-F]{6}$/.test(body) ? `#${body}` : "#000000";
    const percent = activeColor.opacityKey
      ? Number(settings[activeColor.opacityKey])
      : 100;
    return (
      hexToHsva(hex, (Number.isFinite(percent) ? percent : 100) / 100) ?? {
        h: 0,
        s: 0,
        v: 0,
        a: 1,
      }
    );
  };

  const paint = (next: Hsva) => {
    if (!activeColor) return;
    const patch = {
      [activeColor.key]: `#${rgbToHex(hsvaToRgb(next))}`,
    } as Partial<TSettings>;
    if (activeColor.opacityKey) {
      (patch as Record<string, number>)[activeColor.opacityKey] = Math.round(
        next.a * 100,
      );
    }
    applyPatch(patch);
  };

  const differ = (key: string) =>
    valueReset &&
    defaultSettings != null &&
    !valuesEqual(settings[key], defaultSettings[key]);

  const easings = (settings.easings ?? {}) as Record<string, CubicBezier>;
  const springs = (settings.springs ?? {}) as Record<string, SpringConfig>;
  const curve = easings[curveId] ?? easings[easingTargets[0]?.id ?? ""] ?? {
    x1: 0.22,
    y1: 1,
    x2: 0.36,
    y2: 1,
  };
  const spring =
    springs[springId] ??
    springs[springTargets[0]?.id ?? ""] ?? {
      stiffness: 170,
      damping: 26,
      mass: 1,
    };

  const motionModes = [
    ...(easingTargets.length > 0 ? (["easing"] as const) : []),
    ...(springTargets.length > 0 ? (["physics"] as const) : []),
  ];
  const motionShown = motionModes.includes(motionType)
    ? motionType
    : (motionModes[0] ?? "easing");

  // Build lookup of source rows across all sections so `refs` can render any row by key.
  const sourceRowByKey = new Map<string, () => RowItem>();
  const registerSourceRow = (key: string, factory: () => RowItem) => {
    if (!sourceRowByKey.has(key)) sourceRowByKey.set(key, factory);
  };
  for (const group of activeGroups) {
    for (const section of group.sections) {
      for (const item of section.colors ?? []) registerSourceRow(String(item.key), () => renderColorRow(item));
      for (const item of section.orients ?? []) registerSourceRow(String(item.key), () => renderOrientRow(item));
      for (const item of section.toggles ?? []) registerSourceRow(String(item.key), () => renderToggleRow(item));
      for (const item of section.settings ?? []) registerSourceRow(String(item.key), () => renderNumberRow(item));
      for (const item of section.pairs ?? []) {
        for (const field of item.fields) registerSourceRow(String(field.key), () => renderPairRow(item));
      }
      for (const item of section.ranges ?? []) {
        registerSourceRow(String(item.fromKey), () => renderRangeRow(item));
        registerSourceRow(String(item.toKey), () => renderRangeRow(item));
      }
      for (const item of section.xAnchors ?? []) registerSourceRow(String(item.key), () => renderXAnchorRow(item));
      for (const item of section.textAligns ?? []) registerSourceRow(String(item.key), () => renderTextAlignRow(item));
      for (const item of section.anchors ?? []) registerSourceRow(String(item.key), () => renderAnchorRow(item));
      for (const item of section.enums ?? []) registerSourceRow(String(item.key), () => renderEnumRow(item));
      for (const item of section.texts ?? []) registerSourceRow(String(item.key), () => renderTextRow(item));
      for (const item of section.custom ?? []) {
        for (const k of item.keys ?? []) registerSourceRow(String(k.key), () => renderCustomRow(item));
      }
    }
  }

  const hintOf = (info?: Copy) => (info ? labelOf(info) : undefined);

  function renderColorRow(color: ColorSetting<TSettings>): RowItem {
    const key = String(color.key);
    const hex = String(settings[key] ?? "#000000").replace("#", "");
    const opacityKey = color.opacityKey == null ? undefined : String(color.opacityKey);
    const opacity = opacityKey ? Number(settings[opacityKey]) : undefined;
    const name = labelOf(color.label);
    return {
      id: key,
      label: name,
      after: color.after == null ? undefined : String(color.after),
      keys: opacityKey ? [key, opacityKey] : [key],
      node: (
        <Row key={key}>
          <Name
            label={name}
            changed={differ(key) || (opacityKey ? differ(opacityKey) : false)}
            hint={hintOf(color.info)}
            onReset={() => {
              if (!defaultSettings) return;
              const patch = { [key]: defaultSettings[key] } as Partial<TSettings>;
              if (opacityKey) {
                (patch as Record<string, unknown>)[opacityKey] =
                  defaultSettings[opacityKey];
              }
              applyPatch(patch);
            }}
          />
          <span className="flex items-center gap-2">
            {opacityKey ? (
              <ValueField
                value={String(opacity ?? 0)}
                current={opacity ?? 0}
                min={0}
                max={100}
                unit="%"
                onCommit={(next) =>
                  commitNumber(next, opacity ?? 0, 0, 100, (value) =>
                    applyPatch({ [opacityKey]: value } as Partial<TSettings>),
                  )
                }
              />
            ) : null}
            <ValueField
              value={formatColor(
                hexToHsva(`#${hex}`, (opacity ?? 100) / 100) ?? {
                  h: 0,
                  s: 0,
                  v: 0,
                  a: 1,
                },
                format,
              ).replace("#", "")}
              unit={format.toUpperCase()}
              onCommit={(next) => {
                const parsed = parseColorInput(next, format, (opacity ?? 100) / 100);
                if (!parsed) return;
                const patch = {
                  [key]: `#${rgbToHex(hsvaToRgb(parsed))}`,
                } as Partial<TSettings>;
                if (opacityKey) {
                  (patch as Record<string, number>)[opacityKey] = Math.round(
                    parsed.a * 100,
                  );
                }
                applyPatch(patch);
              }}
            />
            <button
              type="button"
              aria-label={tt("Палитра", "Palette")}
              aria-pressed={paletteOpen && paletteKey === key}
              onClick={() => {
                setPaletteKey(key);
                setPaletteOpen(true);
              }}
              className={swatchButtonClass}
              style={{ background: `#${hex}` }}
            />
          </span>
        </Row>
      ),
    };
  }

  function renderNumberRow(item: NumberSetting<TSettings>): RowItem {
    const key = String(item.key);
    const value = Number(settings[key] ?? 0);
    const name = labelOf(item.label);
    const home = defaultSettings == null ? undefined : Number(defaultSettings[key]);
    const field = item.stepper ? (
      <NumberStepper
        value={value}
        min={item.min}
        max={item.max}
        step={item.step}
        label={name}
        onChange={(next) => applyPatch({ [key]: next } as Partial<TSettings>)}
      />
    ) : item.readOnly ? (
      <span className="text-[14px] leading-4 text-white/50">
        {item.readOnlyLabel ?? trimNum(value)}
        {item.unit ? ` ${item.unit}` : ""}
      </span>
    ) : (
      <ValueField
        value={trimNum(value)}
        current={value}
        min={item.min}
        max={item.max}
        step={item.step}
        unit={item.unit}
        onCommit={(next) =>
          commitNumber(next, value, item.min, item.max, (parsed) =>
            applyPatch({ [key]: parsed } as Partial<TSettings>),
          )
        }
      />
    );
    const easingButton =
      item.easingId != null ? (
        <button
          type="button"
          aria-label={tt("Кривая", "Curve")}
          aria-pressed={motionOpen && motionShown === "easing" && curveId === item.easingId}
          onClick={() => {
            if (motionOpen && motionShown === "easing" && curveId === item.easingId) {
              setMotionOpen(false);
            } else {
              setCurveId(item.easingId!);
              setMotionType("easing");
              setMotionOpen(true);
            }
          }}
          className={`group/dock flex size-6 items-center justify-center rounded transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${motionOpen && motionShown === "easing" && curveId === item.easingId ? "bg-white text-black" : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"}`}
        >
          <DockGlyph
            name="spline"
            close={motionOpen && motionShown === "easing" && curveId === item.easingId}
          />
        </button>
      ) : null;
    const rightControls = (
      <span className="flex items-center gap-1">
        {field}
        {easingButton}
        {item.trailing}
        {item.scrub && !item.stepper ? (
          <ScrubButton
            open={scrubKey === key}
            label={tt("Линейка", "Slider")}
            onClick={() =>
              setScrubKey((current) => (current === key ? null : key))
            }
          />
        ) : null}
      </span>
    );
    return {
      id: key,
      label: name,
      after: item.after == null ? undefined : String(item.after),
      keys: [key],
      node: (
        <Row key={key} layout={item.scrub && !item.stepper ? "scrub" : "row"}>
          {item.scrub && !item.stepper ? (
            <>
              <span className="flex h-8 w-full items-center justify-between">
                <Name
                  label={name}
                  changed={differ(key)}
                  hint={hintOf(item.info)}
                  onReset={() =>
                    defaultSettings &&
                    applyPatch({
                      [key]: defaultSettings[key],
                    } as Partial<TSettings>)
                  }
                />
                {rightControls}
              </span>
              <SectionCollapse open={scrubKey === key} reduceMotion={reduce}>
                <div className="pt-1 pb-1">
                  <Track
                    min={item.min}
                    max={Math.max(item.max, value)}
                    start={value}
                    step={item.step}
                    home={home}
                    onChange={(next) =>
                      applyPatch({ [key]: next } as Partial<TSettings>)
                    }
                  />
                </div>
              </SectionCollapse>
            </>
          ) : (
            <>
              <Name
                label={name}
                changed={differ(key)}
                hint={hintOf(item.info)}
                onReset={() =>
                  defaultSettings &&
                  applyPatch({
                    [key]: defaultSettings[key],
                  } as Partial<TSettings>)
                }
              />
              {rightControls}
            </>
          )}
        </Row>
      ),
    };
  }

  function renderToggleRow(item: ToggleSetting<TSettings>): RowItem {
    const key = String(item.key);
    const raw = Boolean(settings[key]);
    const value = item.invert ? !raw : raw;
    const write = (nextShown: boolean) =>
      applyPatch({ [key]: item.invert ? !nextShown : nextShown } as Partial<TSettings>);
    const name = labelOf(item.label);
    const onLabel = item.onLabel ? labelOf(item.onLabel) : tt("Вкл", "On");
    const offLabel = item.offLabel ? labelOf(item.offLabel) : tt("Выкл", "Off");

    if (item.control === "dropdown") {
      return {
        id: key,
        label: name,
        after: item.after == null ? undefined : String(item.after),
        keys: [key],
        node: (
          <EnumMenu
            key={key}
            name={name}
            valueLabel={value ? onLabel : offLabel}
            options={[
              { id: "off", label: offLabel },
              { id: "on", label: onLabel },
            ]}
            changed={differ(key)}
            hint={hintOf(item.info)}
            onReset={() =>
              defaultSettings &&
              applyPatch({ [key]: defaultSettings[key] } as Partial<TSettings>)
            }
            onChange={(next) => write(next === "on")}
          />
        ),
      };
    }

    let control: ReactNode;
    if (item.control === "segment") {
      control = (
        <Segment
          value={value ? "on" : "off"}
          onChange={(next) => write(next === "on")}
          options={[
            {
              id: "off",
              label: offLabel,
              ...(item.offIcon && resolvePanelIcon(item.offIcon)
                ? { icon: resolvePanelIcon(item.offIcon)! }
                : {}),
            },
            {
              id: "on",
              label: onLabel,
              ...(item.onIcon && resolvePanelIcon(item.onIcon)
                ? { icon: resolvePanelIcon(item.onIcon)! }
                : {}),
            },
          ]}
        />
      );
    } else if (item.control === "action") {
      control = (
        <button
          type="button"
          onClick={() => write(!value)}
          className="h-6 rounded bg-white px-2 text-[14px] leading-none text-black"
        >
          {value ? onLabel : offLabel}
        </button>
      );
    } else {
      control = (
        <Switch
          on={value}
          label={name}
          onClick={() => write(!value)}
        />
      );
    }
    return {
      id: key,
      label: name,
      after: item.after == null ? undefined : String(item.after),
      keys: [key],
      node: (
        <Row key={key}>
          <Name
            label={name}
            changed={differ(key)}
            hint={hintOf(item.info)}
            onReset={() =>
              defaultSettings &&
              applyPatch({ [key]: defaultSettings[key] } as Partial<TSettings>)
            }
          />
          {control}
        </Row>
      ),
    };
  }

  function renderOrientRow(item: FrameOrientSetting<TSettings>): RowItem {
    const key = String(item.key);
    const name = labelOf(item.label);
    const value = String(settings[key] ?? "square") as "square" | "portrait" | "landscape";
    return {
      id: key,
      label: name,
      after: item.after == null ? undefined : String(item.after),
      keys: [key],
      node: (
        <Row key={key}>
          <Name
            label={name}
            changed={differ(key)}
            hint={hintOf(item.info)}
            onReset={() =>
              defaultSettings &&
              applyPatch({ [key]: defaultSettings[key] } as Partial<TSettings>)
            }
          />
          <IconPick
            value={value}
            onChange={(next) => applyPatch({ [key]: next } as Partial<TSettings>)}
            options={[
              { id: "square", icon: "square" },
              { id: "portrait", icon: "rectangle-vertical" },
              { id: "landscape", icon: "rectangle-horizontal" },
            ]}
          />
        </Row>
      ),
    };
  }

  function renderXAnchorRow(item: XAnchorSetting<TSettings>): RowItem {
    const key = String(item.key);
    const name = labelOf(item.label);
    const value = String(settings[key] ?? "center") as "left" | "center" | "right";
    return {
      id: key,
      label: name,
      after: item.after == null ? undefined : String(item.after),
      keys: [key],
      node: (
        <Row key={key}>
          <Name
            label={name}
            changed={differ(key)}
            hint={hintOf(item.info)}
            onReset={() =>
              defaultSettings &&
              applyPatch({ [key]: defaultSettings[key] } as Partial<TSettings>)
            }
          />
          <IconPick
            value={value}
            onChange={(next) => applyPatch({ [key]: next } as Partial<TSettings>)}
            options={[
              { id: "left", icon: "align-start-vertical" },
              { id: "center", icon: "align-center-vertical" },
              { id: "right", icon: "align-end-vertical" },
            ]}
          />
        </Row>
      ),
    };
  }

  function renderTextAlignRow(item: TextAlignSetting<TSettings>): RowItem {
    const key = String(item.key);
    const name = labelOf(item.label);
    const value = String(settings[key] ?? "left") as
      | "left"
      | "center"
      | "right"
      | "justify";
    return {
      id: key,
      label: name,
      after: item.after == null ? undefined : String(item.after),
      keys: [key],
      node: (
        <Row key={key}>
          <Name
            label={name}
            changed={differ(key)}
            hint={hintOf(item.info)}
            onReset={() =>
              defaultSettings &&
              applyPatch({ [key]: defaultSettings[key] } as Partial<TSettings>)
            }
          />
          <IconPick
            value={value}
            onChange={(next) => applyPatch({ [key]: next } as Partial<TSettings>)}
            options={[
              { id: "left", icon: "align-left" },
              { id: "center", icon: "align-center" },
              { id: "right", icon: "align-right" },
              { id: "justify", icon: "align-justify" },
            ]}
          />
        </Row>
      ),
    };
  }

  function renderAnchorRow(item: AnchorSetting<TSettings>): RowItem {
    const key = String(item.key);
    const name = labelOf(item.label);
    const value = String(settings[key] ?? "center") as
      | "top left"
      | "top"
      | "top right"
      | "left"
      | "center"
      | "right"
      | "bottom left"
      | "bottom"
      | "bottom right";
    return {
      id: key,
      label: name,
      after: item.after == null ? undefined : String(item.after),
      keys: [key],
      node: (
        <Row key={key} layout="stack">
          <span className="flex h-6 w-full items-center">
            <Name
              label={name}
              changed={differ(key)}
              hint={hintOf(item.info)}
              onReset={() =>
                defaultSettings &&
                applyPatch({ [key]: defaultSettings[key] } as Partial<TSettings>)
              }
            />
          </span>
          <AnchorPick
            value={value}
            onChange={(next) => applyPatch({ [key]: next } as Partial<TSettings>)}
          />
        </Row>
      ),
    };
  }

  function renderEnumRow(item: EnumSetting<TSettings>): RowItem {
    const key = String(item.key);
    const name = labelOf(item.label);
    const value = String(settings[key] ?? "");
    const options = item.options.map((option) => ({
      id: option.value,
      label: labelOf(option.label),
      mark: option.mark,
    }));
    const current = options.find((option) => option.id === value);
    if (item.control === "segment") {
      return {
        id: key,
        label: name,
        after: item.after == null ? undefined : String(item.after),
        keys: [key],
        node: (
          <Row key={key}>
            <Name
              label={name}
              changed={differ(key)}
              hint={hintOf(item.info)}
              onReset={() =>
                defaultSettings &&
                applyPatch({ [key]: defaultSettings[key] } as Partial<TSettings>)
              }
            />
            <Segment
              value={value}
              onChange={(next) => applyPatch({ [key]: next } as Partial<TSettings>)}
              options={options.map((option) => ({
                id: option.id,
                label: option.label,
                ...(option.mark ? { glyph: <PickGlyph name={option.mark} /> } : {}),
              }))}
            />
          </Row>
        ),
      };
    }
    return {
      id: key,
      label: name,
      after: item.after == null ? undefined : String(item.after),
      keys: [key],
      node: (
        <EnumMenu
          key={key}
          name={name}
          valueLabel={current?.label ?? value}
          options={options}
          changed={differ(key)}
          hint={hintOf(item.info)}
          onReset={() =>
            defaultSettings &&
            applyPatch({ [key]: defaultSettings[key] } as Partial<TSettings>)
          }
          onChange={(next) => applyPatch({ [key]: next } as Partial<TSettings>)}
        />
      ),
    };
  }

  function renderPairRow(item: PairSetting<TSettings>): RowItem {
    const name = labelOf(item.label);
    const [a, b] = item.fields;
    return {
      id: `${String(a.key)}-${String(b.key)}`,
      label: name,
      after: item.after == null ? undefined : String(item.after),
      keys: [String(a.key), String(b.key)],
      node: (
        <Row key={`${String(a.key)}-${String(b.key)}`}>
          <Name
            label={name}
            changed={differ(String(a.key)) || differ(String(b.key))}
            hint={hintOf(item.info)}
            onReset={() =>
              defaultSettings &&
              applyPatch({
                [String(a.key)]: defaultSettings[String(a.key)],
                [String(b.key)]: defaultSettings[String(b.key)],
              } as Partial<TSettings>)
            }
          />
          <span className="flex items-center gap-3">
            {[a, b].map((field) => {
              const key = String(field.key);
              const value = Number(settings[key] ?? 0);
              return (
                <span key={key} className="flex items-center gap-1">
                  <span className="text-white">
                    <PairGlyph icon={field.icon} />
                  </span>
                  <ValueField
                    value={trimNum(value)}
                    current={value}
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    unit={field.unit}
                    onCommit={(next) =>
                      commitNumber(next, value, field.min, field.max, (parsed) =>
                        applyPatch({ [key]: parsed } as Partial<TSettings>),
                      )
                    }
                  />
                </span>
              );
            })}
          </span>
        </Row>
      ),
    };
  }

  function renderRangeRow(item: RangeSetting<TSettings>): RowItem {
    const from = String(item.fromKey);
    const to = String(item.toKey);
    const name = labelOf(item.label);
    const start = Number(settings[from] ?? item.min);
    const end = Number(settings[to] ?? item.max);
    return {
      id: `${from}-${to}`,
      label: name,
      after: item.after == null ? undefined : String(item.after),
      keys: [from, to],
      node: (
        <Row key={`${from}-${to}`} layout={item.track === false ? "row" : "scrub"}>
          <span className="flex h-8 w-full items-center justify-between">
            <Name
              label={name}
              changed={differ(from) || differ(to)}
              hint={hintOf(item.info)}
              onReset={() =>
                defaultSettings &&
                applyPatch({
                  [from]: defaultSettings[from],
                  [to]: defaultSettings[to],
                } as Partial<TSettings>)
              }
            />
            <span className="flex items-center gap-2">
              <span className="flex items-center gap-1">
                <span className="text-white/50">{tt("от", "from")}</span>
                <ValueField
                  value={trimNum(start)}
                  current={start}
                  min={item.min}
                  max={end}
                  step={item.step}
                  unit={item.unit}
                  onCommit={(next) =>
                    commitNumber(next, start, item.min, end, (parsed) =>
                      applyPatch({ [from]: parsed } as Partial<TSettings>),
                    )
                  }
                />
              </span>
              <span className="flex items-center gap-1">
                <span className="text-white/50">{tt("до", "to")}</span>
                <ValueField
                  value={trimNum(end)}
                  current={end}
                  min={start}
                  max={item.max}
                  step={item.step}
                  unit={item.unit}
                  onCommit={(next) =>
                    commitNumber(next, end, start, item.max, (parsed) =>
                      applyPatch({ [to]: parsed } as Partial<TSettings>),
                    )
                  }
                />
              </span>
              {item.track === false ? null : (
                <ScrubButton
                  open={scrubKey === `${from}-${to}`}
                  label={tt("Линейка", "Slider")}
                  onClick={() =>
                    setScrubKey((current) =>
                      current === `${from}-${to}` ? null : `${from}-${to}`,
                    )
                  }
                />
              )}
            </span>
          </span>
          {item.track === false ? null : (
            <SectionCollapse
              open={scrubKey === `${from}-${to}`}
              reduceMotion={reduce}
            >
              <div className="pt-1 pb-1">
                <Track
                  dual
                  min={item.min}
                  max={item.max}
                  start={start}
                  end={end}
                  step={item.step}
                  home={defaultSettings ? Number(defaultSettings[from]) : undefined}
                  homeEnd={defaultSettings ? Number(defaultSettings[to]) : undefined}
                  onChange={(nextStart, nextEnd) =>
                    applyPatch({
                      [from]: nextStart,
                      [to]: nextEnd,
                    } as Partial<TSettings>)
                  }
                />
              </div>
            </SectionCollapse>
          )}
        </Row>
      ),
    };
  }

  function renderTextRow(item: TextSetting<TSettings>): RowItem {
    const key = String(item.key);
    const name = labelOf(item.label);
    const value = String(settings[key] ?? "");
    return {
      id: key,
      label: name,
      after: item.after == null ? undefined : String(item.after),
      keys: [key],
      node:
        item.rows === 1 ? (
          <Row key={key}>
            <Name
              label={name}
              changed={differ(key)}
              hint={hintOf(item.info)}
              onReset={() =>
                defaultSettings &&
                applyPatch({ [key]: defaultSettings[key] } as Partial<TSettings>)
              }
            />
            <ValueField
              value={value}
              onCommit={(next) => applyPatch({ [key]: next } as Partial<TSettings>)}
            />
          </Row>
        ) : (
          <TextField
            key={key}
            plain
            label={name}
            value={value}
            rows={item.rows ?? 3}
            changed={differ(key)}
            onReset={() =>
              defaultSettings &&
              applyPatch({ [key]: defaultSettings[key] } as Partial<TSettings>)
            }
            onChange={(next) => applyPatch({ [key]: next } as Partial<TSettings>)}
          />
        ),
    };
  }

  function renderDerivedRow(item: DerivedSetting<TSettings>): RowItem {
    const name = labelOf(item.label);
    const value = item.compute(settings);
    const text = item.format ? item.format(value) : String(value);
    const hint = hintOf(item.info);
    return {
      id: item.id,
      label: name,
      after: item.after == null ? undefined : String(item.after),
      keys: [item.id],
      node: (
        <Row key={item.id}>
          {hint ? (
            <RowHint text={hint}>
              <span className={rowLabel}>{name}</span>
            </RowHint>
          ) : (
            <span className={rowLabel}>{name}</span>
          )}
          <span className="text-[14px] leading-4 text-white/50">
            {text}
            {item.unit ? ` ${item.unit}` : ""}
          </span>
        </Row>
      ),
    };
  }

  function renderCustomRow(item: CustomSetting<TSettings>): RowItem {
    const name = item.keys?.[0] ? labelOf(item.keys[0].label) : item.id;
    return {
      id: item.id,
      label: name,
      after: item.after == null ? undefined : String(item.after),
      keys: (item.keys ?? []).map((entry) => String(entry.key)),
      node: (
        <div key={item.id}>
          {item.render({
            settings,
            onSettingsChange: (patch) => applyPatch(patch),
            locale,
            rowReset: (key, info) => ({
              modified: differ(String(key)),
              onResetValue:
                defaultSettings != null
                  ? () =>
                      applyPatch({
                        [String(key)]: defaultSettings[String(key)],
                      } as Partial<TSettings>)
                  : undefined,
              info: info ? labelOf(info) : undefined,
              locale,
            }),
          })}
        </div>
      ),
    };
  }

  function renderRefRow(item: RefSetting<TSettings>): RowItem | null {
    const factory = sourceRowByKey.get(String(item.ref));
    if (!factory) return null;
    const base = factory();
    return {
      ...base,
      id: `ref:${String(item.ref)}`,
      after: item.after == null ? undefined : String(item.after),
    };
  }

  function rowsOfSection(section: SettingsSection<TSettings>): RowItem[] {
    const items: RowItem[] = [];
    for (const item of section.colors ?? []) items.push(renderColorRow(item));
    for (const item of section.orients ?? []) items.push(renderOrientRow(item));
    for (const item of section.toggles ?? []) items.push(renderToggleRow(item));
    for (const item of section.texts ?? []) items.push(renderTextRow(item));
    for (const item of section.custom ?? []) items.push(renderCustomRow(item));
    for (const item of section.settings ?? []) items.push(renderNumberRow(item));
    for (const item of section.derived ?? []) items.push(renderDerivedRow(item));
    for (const item of section.pairs ?? []) items.push(renderPairRow(item));
    for (const item of section.ranges ?? []) items.push(renderRangeRow(item));
    for (const item of section.enums ?? []) items.push(renderEnumRow(item));
    for (const item of section.anchors ?? []) items.push(renderAnchorRow(item));
    for (const item of section.xAnchors ?? []) items.push(renderXAnchorRow(item));
    for (const item of section.textAligns ?? []) items.push(renderTextAlignRow(item));
    for (const item of section.refs ?? []) {
      const resolved = renderRefRow(item);
      if (resolved) items.push(resolved);
    }
    return orderRows(items);
  }

  const displayedGroups = useMemo(() => {
    let list = [...activeGroups];
    if (changedOnly) list = filterGroupsByKeys(list, changedKeySet);
    if (searchQuery.trim()) list = filterGroupsBySearch(list, searchQuery);
    return list;
  }, [activeGroups, changedOnly, changedKeySet, searchQuery]);

  const visibleSections = displayedGroups
    .flatMap((group) =>
      group.sections.map((section) => ({
        group,
        section,
        rows: rowsOfSection(section),
      })),
    )
    .filter((entry) => entry.rows.length > 0 || entry.group.visibilityKey != null || entry.section.visibilityKey != null);

  const sectionIds = visibleSections.map((entry) =>
    sectionFoldId(entry.group.id, entry.section.title),
  );
  const canCollapse = sectionIds.some((id) => !closed.has(id));

  const sceneTriggerIcon = resolvePanelIcon(sceneIcon) ?? "sliders-horizontal";
  const sceneTriggerLabel = sceneLabel ? labelOf(sceneLabel) : tt("Панель сцены", "Scene panel");
  const changedCount = model.changedCount;

  function handleReset() {
    if (!onReset) return;
    if (undoShortcut && defaultSettings) {
      const before = {} as Partial<TSettings>;
      const after = {} as Partial<TSettings>;
      for (const key of model.listedChangedKeys) {
        before[key] = settings[key];
        after[key] = defaultSettings[key];
      }
      history.push(before, after, tt("Сброс", "Reset"));
    }
    onReset();
    showToast(tt("Сброшено", "Reset"));
  }

  function handleCopy() {
    const text =
      defaultSettings != null
        ? formatDefaultsHandoff({
            model,
            settings,
            defaults: defaultSettings,
            groups: activeGroups,
            players,
            subsectionOrder: {},
            sectionIcons: {},
            hasCurveSection: Boolean(curveSection),
            curveTitle: curveSectionTitle ? labelOf(curveSectionTitle) : tt("Ось", "Axis"),
            easingTitle: tt("Движение", "Motion"),
            storageLabel,
            locale,
          })
        : Object.entries(settings)
            .map(([key, val]) => `${key}: ${JSON.stringify(val)}`)
            .join("\n");
    void copyText(text);
    setCopied("file");
    showToast(tt("Скопировано", "Copied"), `${changedCount}`);
    window.setTimeout(() => setCopied(null), COPY_DONE_MS);
  }

  function handleCopyLink() {
    const diff: Record<string, unknown> = {};
    if (defaultSettings) {
      for (const key of model.listedChangedKeys) diff[String(key)] = settings[key];
    } else {
      Object.assign(diff, settings);
    }
    const token = encodeSettingsToken(panelId, diff);
    void copyText(settingsLinkUrl(window.location.href, token));
    setCopied("link");
    showToast(tt("Ссылка скопирована", "Link copied"));
    window.setTimeout(() => setCopied(null), COPY_DONE_MS);
  }

  const clusterWidth = open
    ? 28 + 56 + 28 + (dockSearch ? (searchOpen ? 164 : 28) : 0)
    : 28;

  return (
    <PanelStyleProvider style="new">
      <KitLocale.Provider value={locale}>
        <KitTheme theme={theme}>
          <DockAnchorContext.Provider value={dockAnchor}>
            {hideDock ? null : (
              <ScreenDock
                toast={toast ? <Toast text={toast.text} detail={toast.detail} /> : undefined}
                onAnchor={setDockAnchor}
                hidden={dockHidden}
                defaultCorner={initialCorner}
                onCornerChange={(slot) =>
                  writePanelSettings(layoutPanelId, { dockSlot: slot })
                }
              >
                <DockButton
                  name="settings"
                  label={tt("Настройки панели", "Panel settings")}
                  active={settingsOpen}
                  onClick={() => setSettingsOpen((value) => !value)}
                />
                <span className="h-4 w-0.5 rounded-full bg-black/50" />
                <span className="relative z-10">
                  <span
                    className={`flex h-7 overflow-hidden rounded inset-ring-black ${open ? "inset-ring" : "fine-hover:hover:inset-ring"}`}
                    style={{ width: clusterWidth }}
                  >
                    <button
                      type="button"
                      aria-label={sceneTriggerLabel}
                      aria-pressed={open}
                      onClick={() => setOpen((value) => !value)}
                      className={`relative flex size-7 shrink-0 items-center justify-center rounded ${open ? "bg-black text-white" : "text-black"}`}
                    >
                      <PanelIcon name={sceneTriggerIcon} className="size-5" />
                    </button>
                    {open ? (
                      <>
                        <button
                          type="button"
                          aria-label={tt("Сброс", "Reset")}
                          disabled={changedCount === 0}
                          onClick={handleReset}
                          className={`flex size-7 shrink-0 items-center justify-center rounded ${changedCount ? "text-black" : "text-black/50"}`}
                        >
                          <PanelIcon name="trash-2" className="size-5" />
                        </button>
                        <button
                          type="button"
                          aria-label={tt("Копировать", "Copy")}
                          disabled={defaultSettings != null && changedCount === 0}
                          onClick={handleCopy}
                          className={`flex size-7 shrink-0 items-center justify-center rounded ${defaultSettings == null || changedCount ? "text-black" : "text-black/50"}`}
                        >
                          <PanelIcon
                            name={copied === "file" ? "check" : "file"}
                            className="size-5"
                          />
                        </button>
                        <button
                          type="button"
                          aria-label={tt("Ссылка", "Link")}
                          onClick={handleCopyLink}
                          className="flex size-7 shrink-0 items-center justify-center rounded text-black"
                        >
                          <PanelIcon
                            name={copied === "link" ? "check" : "link"}
                            className="size-5"
                          />
                        </button>
                      </>
                    ) : null}
                    {dockSearch ? (
                      <>
                        <button
                          type="button"
                          aria-label={
                            searchOpen
                              ? tt("Закрыть поиск", "Close search")
                              : tt("Поиск", "Search")
                          }
                          aria-expanded={searchOpen}
                          onClick={() => {
                            if (searchOpen) {
                              setSearchQuery("");
                              setSearchOpen(false);
                              return;
                            }
                            setOpen(true);
                            setSearchOpen(true);
                            window.setTimeout(() => searchRef.current?.focus(), 0);
                          }}
                          className={`flex size-7 shrink-0 items-center justify-center rounded ${searchOpen ? "bg-black text-white" : "text-black"}`}
                        >
                          <PanelIcon name="search" className="size-5" />
                        </button>
                        {searchOpen ? (
                          <input
                            ref={searchRef}
                            type="search"
                            value={searchQuery}
                            placeholder={tt("Поиск", "Search")}
                            aria-label={tt("Поиск", "Search")}
                            autoComplete="off"
                            onChange={(event) => setSearchQuery(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key !== "Escape") return;
                              event.preventDefault();
                              if (searchQuery) setSearchQuery("");
                              else setSearchOpen(false);
                            }}
                            onPointerDown={(event) => event.stopPropagation()}
                            className="h-7 min-w-0 flex-1 bg-transparent pr-2 pl-1 text-[14px] leading-[18px] text-black outline-none placeholder:text-black/50 [&::-webkit-search-cancel-button]:hidden"
                          />
                        ) : null}
                      </>
                    ) : null}
                  </span>
                  {!open && valueReset && changedCount > 0 ? (
                    <button
                      type="button"
                      aria-label={tt("Только изменённые", "Changed only")}
                      onClick={(event) => {
                        event.stopPropagation();
                        setOpen(true);
                        setChangedOnly((value) => !value);
                      }}
                      className="absolute top-[-7px] left-[21px] flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-black px-1 text-[10px] leading-none text-white tabular-nums"
                    >
                      {changedCount}
                    </button>
                  ) : null}
                </span>
                {players.length > 0 ? (
                  <PlayerDockButton
                    controller={players[0].controller}
                    label={tt("Таймлайн", "Timeline")}
                  />
                ) : null}
                {motionModes.length > 0 ? (
                  <DockButton
                    name="spline"
                    label={tt("Движение", "Motion")}
                    active={motionOpen}
                    onClick={() => setMotionOpen((value) => !value)}
                  />
                ) : null}
                {curveSection ? (
                  <DockButton
                    name={resolvePanelIcon(curveSectionIcon) ?? "waypoints"}
                    label={
                      curveSectionTitle
                        ? labelOf(curveSectionTitle)
                        : tt("Ось", "Axis")
                    }
                    active={axisOpen}
                    onClick={() => setAxisOpen((value) => !value)}
                  />
                ) : null}
                {colors.length > 0 ? (
                  <DockButton
                    name="palette"
                    label={tt("Палитра", "Palette")}
                    active={paletteOpen}
                    onClick={() => setPaletteOpen((value) => !value)}
                  />
                ) : null}
                {dockExtra}
              </ScreenDock>
            )}
            <DockedWindows>
              <FloatWindow
                resetKey={placeEpoch}
                hidden={!panelMounted}
                style={{ width: panelW }}
                resizable={{
                  minWidth: NEW_PANEL_W_MIN,
                  maxWidth: NEW_PANEL_W_MAX,
                  minHeight: NEW_PANEL_H_MIN,
                  maxHeight: panelHeightCap(dockAnchor),
                  onResize: ({ width, height }) => {
                    if (width != null) {
                      setPanelW(
                        Math.min(NEW_PANEL_W_MAX, Math.max(NEW_PANEL_W_MIN, width)),
                      );
                    }
                    if (height != null) setPanelH(height);
                  },
                }}
              >
                <Pop open={open}>
                  <ParametersPanel
                    title={
                      changedOnly
                        ? `${tt("Изменено", "Changed")} (${changedCount})`
                        : tt("Параметры", "Parameters")
                    }
                    canCollapse={canCollapse}
                    onToggleFold={() =>
                      setClosed(canCollapse ? new Set(sectionIds) : new Set())
                    }
                    collapseLabel={tt("Свернуть все", "Collapse all")}
                    expandLabel={tt("Развернуть все", "Expand all")}
                    bodyStyle={{
                      maxHeight:
                        Math.min(panelH ?? Infinity, panelHeightCap(dockAnchor)) -
                        36,
                    }}
                  >
                    <SectionFoldContext.Provider value={sectionFold}>
                      <Sortable className="flex flex-col gap-2">
                        {visibleSections.map(({ group, section, rows }) => {
                          const id = sectionFoldId(group.id, section.title);
                          const title = section.untitled
                            ? labelOf(group.title)
                            : labelOf(section.title);
                          const visKey =
                            section.visibilityKey ??
                            (section.untitled ? group.visibilityKey : undefined);
                          const visOn =
                            visKey != null ? Boolean(settings[String(visKey)]) : false;
                          const eyeAction =
                            visKey != null ? (
                              <button
                                type="button"
                                aria-pressed={visOn}
                                aria-label={tt("Показ", "Visibility")}
                                onClick={() =>
                                  applyPatch({
                                    [String(visKey)]: !visOn,
                                  } as Partial<TSettings>)
                                }
                              >
                                <PanelIcon
                                  name={visOn ? "eye" : "eye-off"}
                                  className="size-5"
                                />
                              </button>
                            ) : null;
                          return (
                            <Section
                              key={id}
                              foldId={id}
                              title={title}
                              icon={resolvePanelIcon(section.icon ?? group.icon ?? "")}
                              changed={visKey != null && differ(String(visKey))}
                              action={
                                eyeAction || group.headerAction ? (
                                  <span className="flex items-center gap-1">
                                    {group.headerAction}
                                    {eyeAction}
                                  </span>
                                ) : undefined
                              }
                            >
                              {rows.map((row) => row.node)}
                            </Section>
                          );
                        })}
                      </Sortable>
                    </SectionFoldContext.Provider>
                  </ParametersPanel>
                </Pop>
              </FloatWindow>
              <FloatWindow resetKey={placeEpoch}>
                <Pop open={settingsOpen}>
                  <section
                    data-chrome=""
                    className="flex w-[296px] shrink-0 flex-col rounded-2xl bg-white p-2 text-black"
                  >
                    <WindowTitle
                      icon={<PanelIcon name="settings" className="size-5 shrink-0" />}
                      title={tt("Настройки панели", "Panel settings")}
                      note={versionRow ? PANEL_VERSION : undefined}
                    />
                    <div className="mt-1.5 flex flex-col gap-2">
                      <Section
                        title={tt("Внешний вид", "Appearance")}
                        icon="contrast"
                      >
                        <Row>
                          <span className={rowLabel}>{tt("Язык", "Language")}</span>
                          <Segment<PanelLocale>
                            value={locale}
                            onChange={(next) => writePanelLocale(layoutPanelId, next)}
                            options={[
                              { id: "ru", label: "Ru" },
                              { id: "en", label: "Eng" },
                            ]}
                          />
                        </Row>
                        <Row>
                          <span className={rowLabel}>{tt("Тема", "Theme")}</span>
                          <IconPick
                            value={theme === "dark" ? "moon" : "sun"}
                            onChange={(next) =>
                              writePanelTheme(
                                layoutPanelId,
                                next === "moon" ? "dark" : "light",
                              )
                            }
                            options={[
                              { id: "sun", icon: "sun" },
                              { id: "moon", icon: "moon" },
                            ]}
                          />
                        </Row>
                        {chromeLayoutRow ? (
                          <Row>
                            <span className={rowLabel}>
                              {tt("Положение", "Position")}
                            </span>
                            <button
                              type="button"
                              onClick={() => setPlaceEpoch((value) => value + 1)}
                              className="h-6 rounded bg-white px-2 text-[14px] text-black"
                            >
                              {tt("Сбросить", "Reset")}
                            </button>
                          </Row>
                        ) : null}
                      </Section>
                      {hideShortcut ? (
                        <Section title={tt("Хоткеи", "Hotkeys")} icon="keyboard">
                          <Row>
                            <span className={rowLabel}>
                              {tt("Скрыть бар", "Hide bar")}
                            </span>
                            <HideDockKeys />
                          </Row>
                        </Section>
                      ) : null}
                    </div>
                  </section>
                </Pop>
              </FloatWindow>
              {motionModes.length > 0 ? (
                <FloatWindow resetKey={placeEpoch}>
                  <Pop open={motionOpen}>
                    <MotionWindow
                      type={motionShown}
                      onType={setMotionType}
                      modes={motionModes}
                      curve={[curve.x1, curve.y1, curve.x2, curve.y2]}
                      onCurve={(next) => {
                        const id = curveId || easingTargets[0]?.id;
                        if (!id) return;
                        applyPatch({
                          easings: {
                            ...easings,
                            [id]: {
                              x1: next[0],
                              y1: next[1],
                              x2: next[2],
                              y2: next[3],
                            },
                          },
                        } as unknown as Partial<TSettings>);
                      }}
                      spring={spring}
                      onSpring={(next) => {
                        const id = springId || springTargets[0]?.id;
                        if (!id) return;
                        applyPatch({
                          springs: { ...springs, [id]: next },
                        } as unknown as Partial<TSettings>);
                      }}
                      target={
                        motionShown === "physics"
                          ? labelOf(
                              springTargets.find((item) => item.id === springId)
                                ?.label ??
                                springTargets[0]?.label ?? { ru: "", en: "" },
                            )
                          : labelOf(
                              easingTargets.find((item) => item.id === curveId)
                                ?.label ??
                                easingTargets[0]?.label ?? { ru: "", en: "" },
                            )
                      }
                      targets={
                        motionShown === "physics"
                          ? springTargets.map((item) => labelOf(item.label))
                          : easingTargets.map((item) => labelOf(item.label))
                      }
                      onTarget={(label) => {
                        const list =
                          motionShown === "physics" ? springTargets : easingTargets;
                        const hit = list.find((item) => labelOf(item.label) === label);
                        if (!hit) return;
                        if (motionShown === "physics") setSpringId(hit.id);
                        else setCurveId(hit.id);
                      }}
                    />
                  </Pop>
                </FloatWindow>
              ) : null}
              {curveSection ? (
                <FloatWindow resetKey={placeEpoch}>
                  <Pop open={axisOpen}>{curveSection}</Pop>
                </FloatWindow>
              ) : null}
              {activeColor ? (
                <FloatWindow resetKey={placeEpoch}>
                  <Pop open={paletteOpen}>
                    <section
                      data-chrome=""
                      className="flex w-[296px] shrink-0 flex-col gap-1.5 rounded-2xl bg-white p-2 text-black"
                    >
                      <header className="flex h-4 items-center gap-1 px-1">
                        <PanelIcon name="palette" className="size-5" />
                        <span className="text-[14px] leading-4">
                          {tt("Палитра", "Palette")}
                        </span>
                      </header>
                      <ColorPicker
                        color={activeHsva()}
                        onChange={paint}
                        format={format}
                        onFormat={setFormat}
                        target={activeColor.label}
                        targets={colors.map((color) => color.label)}
                        onTarget={(label) => {
                          const hit = colors.find((color) => color.label === label);
                          if (hit) setPaletteKey(hit.key);
                        }}
                      />
                    </section>
                  </Pop>
                </FloatWindow>
              ) : null}
            </DockedWindows>
          </DockAnchorContext.Provider>
        </KitTheme>
      </KitLocale.Provider>
    </PanelStyleProvider>
  );
}

function ScrubButton({
  open,
  label,
  onClick,
}: {
  open: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={open}
      aria-label={label}
      onClick={onClick}
      className={`group/dock flex size-6 items-center justify-center rounded transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${open ? "bg-white text-black" : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"}`}
    >
      <DockGlyph name="settings-2" close={open} />
    </button>
  );
}

function EnumMenu({
  name,
  valueLabel,
  options,
  changed,
  hint,
  onReset,
  onChange,
}: {
  name: string;
  valueLabel: string;
  options: { id: string; label: string }[];
  changed: boolean;
  hint?: string;
  onReset: () => void;
  onChange: (id: string) => void;
}) {
  const anchor = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState(false);
  return (
    <div
      ref={anchor}
      tabIndex={-1}
      onClick={() => setMenu((value) => !value)}
      className={rowMenuClass}
    >
      <Row>
        <Name label={name} changed={changed} hint={hint} onReset={onReset} />
        <span className="flex items-center gap-1">
          {valueLabel}
          <PanelIcon name="chevrons-up-down" className="size-5" />
        </span>
      </Row>
      <FloatingMenu open={menu} anchor={anchor} onClose={() => setMenu(false)}>
        <Menu
          options={options.map((option) => option.label)}
          value={valueLabel}
          onChange={(next) => {
            const hit = options.find((option) => option.label === next);
            if (hit) onChange(hit.id);
            setMenu(false);
          }}
        />
      </FloatingMenu>
    </div>
  );
}
