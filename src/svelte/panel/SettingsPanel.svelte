<script lang="ts" generics="TSettings extends Record<string, unknown>">
  import {
    COPY_DONE_MS,
    DOCK_INSET,
    PANEL_DOCK_GAP,
    PANEL_FOCUS_EVENT,
    PANEL_HEIGHT_MIN,
    PANEL_VERSION,
    PANEL_WIDTH_MAX,
    SCENE_PANEL_CODES,
    SETTINGS_LINK_PARAM,
    copyText,
    decodeSettingsToken,
    encodeSettingsToken,
    getPrefersReducedMotion,
    isHideDockKey,
    isPhysicalKey,
    isTextFieldTarget,
    normalizeHex,
    patchPlayerClips,
    readPanelLayout,
    readPanelLocale,
    readPanelTheme,
    resolvePanelIcon,
    settingsLinkUrl,
    shortcutKeys,
    subscribePanelTheme,
    subscribeReducedMotion,
    timelinePropsFromPlayer,
    tx,
    writePanelLocale,
    writePanelSettings,
    writePanelTheme,
    type AnchorSetting,
    type ColorSetting,
    type Copy,
    type CubicBezier,
    type DockCorner,
    type EnumSetting,
    type FrameOrientSetting,
    type PairSetting,
    type PanelFocusDetail,
    type PanelIconName,
    type PanelLocale,
    type PanelTheme,
    type RangeSetting,
    type SettingAnchor,
    type SettingFrameOrient,
    type SettingTextAlign,
    type SettingXAnchor,
    type SpringConfig,
    type TextAlignSetting,
    type TextSetting,
    type ToggleSetting,
    type XAnchorSetting,
  } from "../../core";
  import AnchorPick from "../kit/AnchorPick.svelte";
  import ColorPicker, { type ColorFormat } from "../kit/ColorPicker.svelte";
  import FloatWindow from "../kit/FloatWindow.svelte";
  import FloatingMenu from "../kit/FloatingMenu.svelte";
  import Menu from "../kit/Menu.svelte";
  import MotionWindow, {
    type CurveTuple,
    type MotionMode,
  } from "../kit/MotionWindow.svelte";
  import NumberStepper from "../kit/NumberStepper.svelte";
  import PairField from "../kit/PairField.svelte";
  import PanelIcon from "../kit/PanelIcon.svelte";
  import Row from "../kit/Row.svelte";
  import ScreenDock, { type DockAnchor } from "../kit/ScreenDock.svelte";
  import Section from "../kit/Section.svelte";
  import Segment, { type SegmentOption } from "../kit/Segment.svelte";
  import Sortable from "../kit/Sortable.svelte";
  import Switch from "../kit/Switch.svelte";
  import TextField from "../kit/TextField.svelte";
  import Track from "../kit/Track.svelte";
  import ValueField from "../kit/ValueField.svelte";
  import {
    rowLabelClass,
    rowMenuClass,
    swatchButtonClass,
    trimNum,
  } from "../kit/tokens";
  import SettingsTimeline from "./SettingsTimeline.svelte";
  import {
    computeChangeSummary,
    filterGroupsBySearch,
    formatHandoffCopy,
    mergeOrder,
    omitPlayerKeyRows,
    orderSectionRows,
    readRowOrders,
    sectionFoldId,
    valuesEqual,
    writeRowOrders,
  } from "./model";
  import type {
    SvelteCustomSetting,
    SvelteDerivedSetting,
    SvelteNumberSetting,
    SvelteSettingsPanelProps,
    SvelteSettingsSection,
  } from "./types";

  const PANEL_WIDTH_MIN = 296;
  const DEFAULT_CURVE: CubicBezier = { x1: 0.22, y1: 1, x2: 0.36, y2: 1 };
  const DEFAULT_SPRING: SpringConfig = { stiffness: 170, damping: 26, mass: 1 };

  type RowDescriptor =
    | {
        kind: "number";
        id: string;
        after?: string;
        keys: readonly string[];
        item: SvelteNumberSetting<TSettings>;
      }
    | {
        kind: "pair";
        id: string;
        after?: string;
        keys: readonly string[];
        item: PairSetting<TSettings>;
      }
    | {
        kind: "range";
        id: string;
        after?: string;
        keys: readonly string[];
        item: RangeSetting<TSettings>;
      }
    | {
        kind: "color";
        id: string;
        after?: string;
        keys: readonly string[];
        item: ColorSetting<TSettings>;
      }
    | {
        kind: "toggle";
        id: string;
        after?: string;
        keys: readonly string[];
        item: ToggleSetting<TSettings>;
      }
    | {
        kind: "anchor";
        id: string;
        after?: string;
        keys: readonly string[];
        item: AnchorSetting<TSettings>;
      }
    | {
        kind: "xAnchor";
        id: string;
        after?: string;
        keys: readonly string[];
        item: XAnchorSetting<TSettings>;
      }
    | {
        kind: "textAlign";
        id: string;
        after?: string;
        keys: readonly string[];
        item: TextAlignSetting<TSettings>;
      }
    | {
        kind: "orient";
        id: string;
        after?: string;
        keys: readonly string[];
        item: FrameOrientSetting<TSettings>;
      }
    | {
        kind: "enum";
        id: string;
        after?: string;
        keys: readonly string[];
        item: EnumSetting<TSettings>;
      }
    | {
        kind: "text";
        id: string;
        after?: string;
        keys: readonly string[];
        item: TextSetting<TSettings>;
      }
    | {
        kind: "derived";
        id: string;
        after?: string;
        keys: readonly string[];
        item: SvelteDerivedSetting<TSettings>;
      }
    | {
        kind: "custom";
        id: string;
        after?: string;
        keys: readonly string[];
        item: SvelteCustomSetting<TSettings>;
      };

  let {
    panelId,
    layoutPanelId,
    storageLabel,
    settings,
    defaultSettings,
    onSettingsChange,
    onReset,
    groups,
    players = [],
    defaultOpenSections = ["timings"],
    easingTargets = [],
    springTargets = [],
    curveSection,
    curveSectionTitle,
    curveSectionIcon = "waypoints",
    dockExtra,
    sceneIcon = "sliders-horizontal",
    sceneLabel,
    defaultDockCorner = "top-center",
    valueReset = true,
    chromeLayoutRow = true,
    versionRow = true,
    dockSearch = true,
    hideDock = false,
    shortcut = false,
    hideShortcut = true,
    enabled = true,
    hideBelow,
    contained = false,
  }: SvelteSettingsPanelProps<TSettings> = $props();

  const layoutId = $derived(layoutPanelId ?? panelId);

  let theme = $state<PanelTheme>("dark");
  let locale = $state<PanelLocale>("ru");
  let dockCorner = $state<DockCorner>("top-center");
  let panelWidth = $state(PANEL_WIDTH_MIN);
  let panelHeight = $state<number | undefined>(undefined);
  let savedPanelFloat = $state<{ x: number; y: number } | undefined>(undefined);
  let savedChromeFloat = $state<
    Partial<Record<"settings" | "spring" | "bezier" | "axis", { x: number; y: number }>>
  >({});
  let timelineTop = $state<number | null>(null);

  let viewportWidth = $state(
    typeof window === "undefined" ? 1280 : window.innerWidth,
  );
  let viewportHeight = $state(
    typeof window === "undefined" ? 800 : window.innerHeight,
  );
  let dockContainerEl = $state<HTMLDivElement | null>(null);
  let containerHeight = $state(0);
  let reduce = $state(getPrefersReducedMotion());

  let dockHidden = $state(false);
  let dockAnchor = $state<DockAnchor | null>(null);
  let placeEpoch = $state(0);

  let sceneOpen = $state(false);
  let settingsOpen = $state(false);
  let motionOpen = $state(false);
  let axisOpen = $state(false);
  let colorPickerKey = $state<string | null>(null);
  let colorFormat = $state<ColorFormat>("hex");

  let searchOpen = $state(false);
  let searchQuery = $state("");
  let scrubKey = $state<string | null>(null);

  let selectedMotionMode = $state<MotionMode>("easing");
  let selectedCurveId = $state("");
  let selectedSpringId = $state("");
  let motionTargetMenuOpen = $state(false);
  let motionTargetAnchorEl = $state<HTMLElement | null>(null);

  let activePlayerIndex = $state(0);
  let timelineOpen = $state(false);

  let openMenuId = $state<string | null>(null);
  let openMenuAnchorEl = $state<HTMLElement | null>(null);

  let copied = $state(false);
  let linkCopied = $state(false);
  let toastMessage = $state<{ text: string; detail?: string } | null>(null);
  let toastTimer: number | null = null;
  let copyTimer: number | null = null;
  let linkCopyTimer: number | null = null;

  let sectionOpenOverrides = $state<Record<string, boolean>>({});
  let rowOrderOverrides = $state<Record<string, string[]>>({});

  const rowOrders = $derived<Record<string, string[]>>({
    ...readRowOrders(panelId),
    ...rowOrderOverrides,
  });

  const activeCurveId = $derived(
    easingTargets.some((target) => target.id === selectedCurveId)
      ? selectedCurveId
      : (easingTargets[0]?.id ?? ""),
  );

  const activeSpringId = $derived(
    springTargets.some((target) => target.id === selectedSpringId)
      ? selectedSpringId
      : (springTargets[0]?.id ?? ""),
  );

  function isSectionOpen(groupId: string, secId: string): boolean {
    const override = sectionOpenOverrides[secId];
    if (override !== undefined) return override;
    return defaultOpenSections.includes(groupId);
  }

  const visible = $derived(
    enabled && (hideBelow == null || viewportWidth >= hideBelow),
  );

  function tt(ru: string, en: string): string {
    return locale === "en" ? en : ru;
  }

  function labelOf(copy: Copy): string {
    return tx(copy, locale);
  }

  function hintOf(info?: Copy): string | undefined {
    return info ? labelOf(info) : undefined;
  }

  function showToast(text: string, detail?: string) {
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastMessage = { text, detail };
    toastTimer = window.setTimeout(() => {
      toastMessage = null;
      toastTimer = null;
    }, 2400);
  }

  function patchSettings(patch: Partial<TSettings>) {
    onSettingsChange(patch);
  }

  function readNumeric(key: string, fallback = 0): number {
    const raw = settings[key];
    return typeof raw === "number" && Number.isFinite(raw) ? raw : fallback;
  }

  function differ(key: string): boolean {
    return (
      valueReset &&
      defaultSettings != null &&
      !valuesEqual(settings[key], defaultSettings[key])
    );
  }

  function resetKeys(keys: readonly string[]) {
    if (!defaultSettings) return;
    const patch: Record<string, unknown> = {};
    for (const key of keys) {
      patch[key] = defaultSettings[key];
    }
    patchSettings(patch as Partial<TSettings>);
  }

  // Hydrate persisted chrome settings & subscribe to cross-panel updates
  $effect(() => {
    const id = layoutId;
    const pid = panelId;
    const fallbackCorner = defaultDockCorner;

    const sync = () => {
      theme = readPanelTheme(id);
      locale = readPanelLocale(id);
      const layout = readPanelLayout(pid, id);
      dockCorner = layout.dockSlot ?? fallbackCorner;
      if (layout.panelWidth != null) {
        panelWidth = Math.min(
          PANEL_WIDTH_MAX,
          Math.max(PANEL_WIDTH_MIN, layout.panelWidth),
        );
      }
      panelHeight = layout.panelHeight;
      savedPanelFloat = layout.panelFloat ?? undefined;
      savedChromeFloat = layout.chromeFloat ?? {};
      timelineTop = layout.timelineTop ?? null;
    };

    sync();
    return subscribePanelTheme(id, sync);
  });

  // Track viewport size & reduced motion
  $effect(() => {
    reduce = getPrefersReducedMotion();
    const unsubMotion = subscribeReducedMotion(() => {
      reduce = getPrefersReducedMotion();
    });
    const onResize = () => {
      viewportWidth = window.innerWidth;
      viewportHeight = window.innerHeight;
    };
    window.addEventListener("resize", onResize);
    return () => {
      unsubMotion();
      window.removeEventListener("resize", onResize);
    };
  });

  // Track container height when contained inside a relative frame
  $effect(() => {
    if (!contained || !dockContainerEl) {
      containerHeight = 0;
      return;
    }
    const el = dockContainerEl;
    const measure = () => {
      containerHeight = el.clientHeight;
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  });

  // Cleanup timers
  $effect(() => {
    return () => {
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      if (copyTimer !== null) window.clearTimeout(copyTimer);
      if (linkCopyTimer !== null) window.clearTimeout(linkCopyTimer);
    };
  });

  // Apply `?settings=<token>` link on mount
  $effect(() => {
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
    const count = Object.keys(patch).length;
    if (count > 0) {
      patchSettings(patch as Partial<TSettings>);
      showToast(tt("Применено из ссылки", "Applied from link"), String(count));
    }
    url.searchParams.delete(SETTINGS_LINK_PARAM);
    window.history.replaceState({}, "", url.toString());
  });

  // Sync active player controller open state
  const activePlayer = $derived(
    players[activePlayerIndex] ?? players[0] ?? null,
  );

  $effect(() => {
    const player = activePlayer;
    if (!player) {
      timelineOpen = false;
      return;
    }
    timelineOpen = player.controller.getState().open;
    return player.controller.subscribe((state) => {
      timelineOpen = state.open;
      if (state.open) sceneOpen = false;
    });
  });

  // Hotkeys: ⌘\ (hide dock) and opt-in ⌘M (toggle scene panel)
  $effect(() => {
    if (!visible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) {
        return;
      }
      if (hideShortcut && isHideDockKey(event)) {
        event.preventDefault();
        const nextHidden = !dockHidden;
        dockHidden = nextHidden;
        if (nextHidden) {
          sceneOpen = false;
          settingsOpen = false;
          motionOpen = false;
          axisOpen = false;
          colorPickerKey = null;
          searchOpen = false;
          for (const player of players) player.controller.setOpen(false);
        }
        return;
      }
      if (
        shortcut &&
        isPhysicalKey(event, SCENE_PANEL_CODES) &&
        !isTextFieldTarget(event.target)
      ) {
        event.preventDefault();
        dockHidden = false;
        toggleScene();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // External focusPanel / togglePanel events
  $effect(() => {
    const onFocus = (event: Event) => {
      const detail = (event as CustomEvent<PanelFocusDetail>).detail;
      if (!detail || detail.panelId !== panelId) return;
      dockHidden = false;
      if (detail.toggle) {
        toggleScene();
        return;
      }
      if (detail.easingId) {
        selectedCurveId = detail.easingId;
        selectedMotionMode = "easing";
        motionOpen = true;
        return;
      }
      if (detail.group === "bezier" || detail.group === "curves") {
        motionOpen = true;
        return;
      }
      if (detail.group === "axis") {
        axisOpen = true;
        return;
      }
      openScene();
      if (detail.group) {
        const target = groups.find((item) => item.id === detail.group);
        if (target) {
          const next = { ...sectionOpenOverrides };
          for (const section of target.sections) {
            next[sectionFoldId(target.id, section.title)] = true;
          }
          sectionOpenOverrides = next;
        }
      }
    };
    window.addEventListener(PANEL_FOCUS_EVENT, onFocus);
    return () => window.removeEventListener(PANEL_FOCUS_EVENT, onFocus);
  });

  function openScene() {
    sceneOpen = true;
    for (const player of players) player.controller.setOpen(false);
  }

  function toggleScene() {
    if (sceneOpen) {
      sceneOpen = false;
    } else {
      openScene();
    }
  }

  function toggleTimeline() {
    const player = activePlayer;
    if (!player) return;
    const next = !timelineOpen;
    if (next) sceneOpen = false;
    player.controller.setOpen(next);
  }

  // Schema processing
  const activeGroups = $derived(omitPlayerKeyRows(groups, players));

  const changeSummary = $derived(
    computeChangeSummary({
      settings,
      defaultSettings,
      groups: activeGroups,
      players,
      easingTargets,
      springTargets,
      hasCurveSection: Boolean(curveSection),
    }),
  );

  const displayedGroups = $derived(
    searchQuery.trim()
      ? filterGroupsBySearch(activeGroups, searchQuery)
      : activeGroups,
  );

  function buildSectionDescriptors(
    section: SvelteSettingsSection<TSettings>,
    sourceMap: Record<string, RowDescriptor> | null,
  ): RowDescriptor[] {
    const items: RowDescriptor[] = [];
    for (const item of section.colors ?? []) {
      const key = String(item.key);
      const opacityKey =
        item.opacityKey == null ? undefined : String(item.opacityKey);
      items.push({
        kind: "color",
        id: key,
        after: item.after == null ? undefined : String(item.after),
        keys: opacityKey ? [key, opacityKey] : [key],
        item,
      });
    }
    for (const item of section.orients ?? []) {
      const key = String(item.key);
      items.push({
        kind: "orient",
        id: key,
        after: item.after == null ? undefined : String(item.after),
        keys: [key],
        item,
      });
    }
    for (const item of section.toggles ?? []) {
      const key = String(item.key);
      items.push({
        kind: "toggle",
        id: key,
        after: item.after == null ? undefined : String(item.after),
        keys: [key],
        item,
      });
    }
    for (const item of section.texts ?? []) {
      const key = String(item.key);
      items.push({
        kind: "text",
        id: key,
        after: item.after == null ? undefined : String(item.after),
        keys: [key],
        item,
      });
    }
    for (const item of section.custom ?? []) {
      items.push({
        kind: "custom",
        id: item.id,
        after: item.after == null ? undefined : String(item.after),
        keys: (item.keys ?? []).map((entry) => String(entry.key)),
        item,
      });
    }
    for (const item of section.settings ?? []) {
      const key = String(item.key);
      items.push({
        kind: "number",
        id: key,
        after: item.after == null ? undefined : String(item.after),
        keys: [key],
        item,
      });
    }
    for (const item of section.derived ?? []) {
      items.push({
        kind: "derived",
        id: item.id,
        after: item.after == null ? undefined : String(item.after),
        keys: [item.id],
        item,
      });
    }
    for (const item of section.pairs ?? []) {
      const [a, b] = item.fields;
      const ak = String(a.key);
      const bk = String(b.key);
      items.push({
        kind: "pair",
        id: `${ak}-${bk}`,
        after: item.after == null ? undefined : String(item.after),
        keys: [ak, bk],
        item,
      });
    }
    for (const item of section.ranges ?? []) {
      const fk = String(item.fromKey);
      const tk = String(item.toKey);
      items.push({
        kind: "range",
        id: `${fk}-${tk}`,
        after: item.after == null ? undefined : String(item.after),
        keys: [fk, tk],
        item,
      });
    }
    for (const item of section.enums ?? []) {
      const key = String(item.key);
      items.push({
        kind: "enum",
        id: key,
        after: item.after == null ? undefined : String(item.after),
        keys: [key],
        item,
      });
    }
    for (const item of section.anchors ?? []) {
      const key = String(item.key);
      items.push({
        kind: "anchor",
        id: key,
        after: item.after == null ? undefined : String(item.after),
        keys: [key],
        item,
      });
    }
    for (const item of section.xAnchors ?? []) {
      const key = String(item.key);
      items.push({
        kind: "xAnchor",
        id: key,
        after: item.after == null ? undefined : String(item.after),
        keys: [key],
        item,
      });
    }
    for (const item of section.textAligns ?? []) {
      const key = String(item.key);
      items.push({
        kind: "textAlign",
        id: key,
        after: item.after == null ? undefined : String(item.after),
        keys: [key],
        item,
      });
    }
    if (sourceMap) {
      for (const ref of section.refs ?? []) {
        const resolved = sourceMap[String(ref.ref)];
        if (!resolved) continue;
        items.push({
          ...resolved,
          id: `ref:${String(ref.ref)}`,
          after: ref.after == null ? undefined : String(ref.after),
        });
      }
    }
    return orderSectionRows(items);
  }

  const sourceRowByKey = $derived.by(() => {
    const map: Record<string, RowDescriptor> = {};
    for (const group of activeGroups) {
      for (const section of group.sections) {
        const descriptors = buildSectionDescriptors(section, null);
        for (const desc of descriptors) {
          for (const k of desc.keys) {
            if (!(k in map)) map[k] = desc;
          }
        }
      }
    }
    return map;
  });

  const allColors = $derived.by(() => {
    const out: { key: string; opacityKey?: string; label: string }[] = [];
    const seen: Record<string, boolean> = {};
    for (const group of activeGroups) {
      for (const section of group.sections) {
        for (const color of section.colors ?? []) {
          const key = String(color.key);
          if (seen[key]) continue;
          seen[key] = true;
          out.push({
            key,
            opacityKey:
              color.opacityKey == null ? undefined : String(color.opacityKey),
            label: labelOf(color.label),
          });
        }
      }
    }
    return out;
  });

  const activeColor = $derived(
    colorPickerKey
      ? (allColors.find((c) => c.key === colorPickerKey) ?? null)
      : null,
  );

  const visibleSections = $derived.by(() => {
    const list = displayedGroups
      .flatMap((group) =>
        group.sections.map((section) => {
          const id = sectionFoldId(group.id, section.title);
          const rows = buildSectionDescriptors(section, sourceRowByKey);
          const rowMap: Record<string, RowDescriptor> = {};
          for (const row of rows) rowMap[row.id] = row;
          const orderedIds = mergeOrder(
            rows.map((r) => r.id),
            rowOrders[id],
          );
          return {
            id,
            group,
            section,
            rows,
            rowMap,
            orderedIds,
          };
        }),
      )
      .filter(
        (entry) =>
          entry.rows.length > 0 ||
          entry.group.visibilityKey != null ||
          entry.section.visibilityKey != null,
      );
    return list;
  });

  const sectionMap = $derived.by(() => {
    const map: Record<string, (typeof visibleSections)[number]> = {};
    for (const entry of visibleSections) map[entry.id] = entry;
    return map;
  });

  const orderedSectionIds = $derived(
    mergeOrder(
      visibleSections.map((entry) => entry.id),
      rowOrders["__sections__"],
    ),
  );

  const canCollapseAll = $derived(
    visibleSections.some((entry) => isSectionOpen(entry.group.id, entry.id)),
  );

  function saveOrder(scopeId: string, nextOrder: string[]) {
    const next = { ...rowOrders, [scopeId]: nextOrder };
    rowOrderOverrides = { ...rowOrderOverrides, [scopeId]: nextOrder };
    writeRowOrders(panelId, next);
  }

  function toggleSectionOpen(id: string, nextOpen: boolean) {
    sectionOpenOverrides = { ...sectionOpenOverrides, [id]: nextOpen };
  }

  function toggleAllSections() {
    const nextState = !canCollapseAll;
    const next: Record<string, boolean> = { ...sectionOpenOverrides };
    for (const id of orderedSectionIds) next[id] = nextState;
    sectionOpenOverrides = next;
  }

  function handleReset() {
    if (!onReset) return;
    onReset();
    showToast(tt("Сброшено", "Reset"));
  }

  function handleCopy() {
    const text =
      defaultSettings != null
        ? formatHandoffCopy({
            summary: changeSummary,
            settings,
            defaults: defaultSettings,
            groups: activeGroups,
            players,
            hasCurveSection: Boolean(curveSection),
            curveTitle: curveSectionTitle
              ? labelOf(curveSectionTitle)
              : tt("Ось", "Axis"),
            storageLabel,
            locale,
          })
        : Object.entries(settings)
            .map(([key, val]) => `${key}: ${JSON.stringify(val)}`)
            .join("\n");
    void copyText(text);
    copied = true;
    showToast(
      tt("Скопировано", "Copied"),
      changeSummary.changedCount > 0
        ? String(changeSummary.changedCount)
        : undefined,
    );
    if (copyTimer !== null) window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      copied = false;
      copyTimer = null;
    }, COPY_DONE_MS);
  }

  function handleCopyLink() {
    if (typeof window === "undefined") return;
    const diff: Record<string, unknown> = {};
    if (defaultSettings) {
      for (const key of changeSummary.listedChangedKeys) {
        diff[String(key)] = settings[key];
      }
    } else {
      Object.assign(diff, settings);
    }
    const token = encodeSettingsToken(panelId, diff);
    void copyText(settingsLinkUrl(window.location.href, token));
    linkCopied = true;
    showToast(tt("Ссылка скопирована", "Link copied"));
    if (linkCopyTimer !== null) window.clearTimeout(linkCopyTimer);
    linkCopyTimer = window.setTimeout(() => {
      linkCopied = false;
      linkCopyTimer = null;
    }, COPY_DONE_MS);
  }

  function handleResetPositions() {
    placeEpoch += 1;
    savedPanelFloat = undefined;
    savedChromeFloat = {};
    timelineTop = null;
    writePanelSettings(layoutId, {
      panelFloat: null,
      chromeFloat: null,
      timelineTop: null,
    });
  }

  // Motion window values
  const motionModes = $derived<readonly MotionMode[]>([
    ...(easingTargets.length > 0 ? (["easing"] as const) : []),
    ...(springTargets.length > 0 ? (["physics"] as const) : []),
  ]);
  const shownMotionMode = $derived<MotionMode>(
    motionModes.includes(selectedMotionMode)
      ? selectedMotionMode
      : (motionModes[0] ?? "easing"),
  );
  const easingsRecord = $derived(
    (settings.easings ?? {}) as Record<string, CubicBezier>,
  );
  const springsRecord = $derived(
    (settings.springs ?? {}) as Record<string, SpringConfig>,
  );
  const currentCurveObj = $derived(
    easingsRecord[activeCurveId] ??
      easingsRecord[easingTargets[0]?.id ?? ""] ??
      DEFAULT_CURVE,
  );
  const currentCurveTuple = $derived<CurveTuple>([
    currentCurveObj.x1,
    currentCurveObj.y1,
    currentCurveObj.x2,
    currentCurveObj.y2,
  ]);
  const currentSpringObj = $derived(
    springsRecord[activeSpringId] ??
      springsRecord[springTargets[0]?.id ?? ""] ??
      DEFAULT_SPRING,
  );
  const currentMotionTargets = $derived(
    shownMotionMode === "physics" ? springTargets : easingTargets,
  );
  const currentMotionTargetId = $derived(
    shownMotionMode === "physics" ? activeSpringId : activeCurveId,
  );
  const currentMotionTargetLabel = $derived.by(() => {
    const hit = currentMotionTargets.find(
      (target) => target.id === currentMotionTargetId,
    );
    return hit ? labelOf(hit.label) : "";
  });

  function updateCurve(next: CurveTuple) {
    const id = activeCurveId || easingTargets[0]?.id;
    if (!id) return;
    patchSettings({
      easings: {
        ...easingsRecord,
        [id]: { x1: next[0], y1: next[1], x2: next[2], y2: next[3] },
      },
    } as unknown as Partial<TSettings>);
  }

  function updateSpring(next: SpringConfig) {
    const id = activeSpringId || springTargets[0]?.id;
    if (!id) return;
    patchSettings({
      springs: { ...springsRecord, [id]: next },
    } as unknown as Partial<TSettings>);
  }

  function attachMotionTargetAnchor(node: HTMLElement) {
    motionTargetAnchorEl = node;
    return () => {
      if (motionTargetAnchorEl === node) motionTargetAnchorEl = null;
    };
  }

  function openDropdownMenu(id: string, anchor: HTMLElement) {
    if (openMenuId === id) {
      openMenuId = null;
      openMenuAnchorEl = null;
      return;
    }
    openMenuId = id;
    openMenuAnchorEl = anchor;
  }

  function closeDropdownMenu() {
    openMenuId = null;
    openMenuAnchorEl = null;
  }

  // Timeline computed props
  const activeTimelineProps = $derived(
    activePlayer
      ? timelinePropsFromPlayer(
          activePlayer,
          settings,
          locale,
          defaultSettings,
        )
      : null,
  );
  const timelineTargets = $derived(
    players.map((player) => ({
      id: player.controller.id,
      label: labelOf(player.label),
    })),
  );

  // Docked windows container style
  const boundsHeight = $derived(
    contained && containerHeight > 0 ? containerHeight : viewportHeight,
  );

  const maxPanelHeight = $derived.by(() => {
    const anchor = dockAnchor;
    if (!anchor) return Math.max(PANEL_HEIGHT_MIN, boundsHeight - 80);
    const isBottom = anchor.corner.startsWith("bottom");
    const space = isBottom
      ? anchor.y - PANEL_DOCK_GAP - DOCK_INSET
      : boundsHeight - (anchor.y + anchor.h) - PANEL_DOCK_GAP - DOCK_INSET;
    return Math.max(PANEL_HEIGHT_MIN, space);
  });

  const dockCornerLive = $derived(dockAnchor?.corner ?? dockCorner);
  const dockIsBottom = $derived(dockCornerLive.startsWith("bottom"));
  const dockIsRight = $derived(dockCornerLive.endsWith("right"));
  const dockIsCenter = $derived(dockCornerLive.endsWith("center"));

  const dockContainerStyle = $derived.by(() => {
    const anchor = dockAnchor;
    const parts: string[] = [];
    if (dockIsBottom) {
      const bottomOffset = anchor
        ? Math.max(DOCK_INSET, boundsHeight - anchor.y + PANEL_DOCK_GAP)
        : DOCK_INSET + 36 + PANEL_DOCK_GAP;
      parts.push(`padding-bottom: ${bottomOffset}px`);
      parts.push(`padding-top: ${DOCK_INSET}px`);
      parts.push("align-items: flex-end");
    } else {
      const topOffset = anchor
        ? anchor.y + anchor.h + PANEL_DOCK_GAP
        : DOCK_INSET + 36 + PANEL_DOCK_GAP;
      parts.push(`padding-top: ${topOffset}px`);
      parts.push(`padding-bottom: ${DOCK_INSET}px`);
      parts.push("align-items: flex-start");
    }
    parts.push(`padding-left: ${DOCK_INSET}px`);
    parts.push(`padding-right: ${DOCK_INSET}px`);
    if (dockIsRight) {
      parts.push("justify-content: flex-end");
    } else if (dockIsCenter) {
      parts.push("justify-content: center");
    } else {
      parts.push("justify-content: flex-start");
    }
    return parts.join("; ");
  });

  const sceneTriggerIcon = $derived<PanelIconName>(
    resolvePanelIcon(sceneIcon) ?? "sliders-horizontal",
  );
  const sceneTriggerLabel = $derived(
    sceneLabel ? labelOf(sceneLabel) : tt("Панель сцены", "Scene panel"),
  );
  const axisWindowTitle = $derived(
    curveSectionTitle ? labelOf(curveSectionTitle) : tt("Ось", "Axis"),
  );
  const axisWindowIcon = $derived<PanelIconName>(
    resolvePanelIcon(curveSectionIcon) ?? "waypoints",
  );

  const localeOptions: readonly SegmentOption[] = [
    { value: "ru", label: "Ru" },
    { value: "en", label: "En" },
  ];

  const themeOptions: readonly SegmentOption[] = [
    { value: "light", icon: "sun", ariaLabel: "Light" },
    { value: "dark", icon: "moon", ariaLabel: "Dark" },
  ];

  const textAlignOptions: readonly SegmentOption[] = [
    { value: "left", icon: "align-left", ariaLabel: "Left" },
    { value: "center", icon: "align-center", ariaLabel: "Center" },
    { value: "right", icon: "align-right", ariaLabel: "Right" },
    { value: "justify", icon: "align-justify", ariaLabel: "Justify" },
  ];

  const orientOptions: readonly SegmentOption[] = [
    { value: "square", icon: "square", ariaLabel: "Square" },
    { value: "portrait", icon: "rectangle-vertical", ariaLabel: "Portrait" },
    { value: "landscape", icon: "rectangle-horizontal", ariaLabel: "Landscape" },
  ];

  const resetDotMotion = $derived(
    reduce
      ? ""
      : "transition-[width,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
  );
</script>

{#snippet scrubLabel(label: string, changed: boolean, onResetKey?: () => void)}
  {#if onResetKey && defaultSettings}
    <button
      type="button"
      data-no-press=""
      disabled={!changed}
      aria-label={changed
        ? locale === "en"
          ? `Reset ${label}`
          : `Вернуть ${label}`
        : undefined}
      tabindex={changed ? 0 : -1}
      onclick={(event) => {
        if (!changed) return;
        event.stopPropagation();
        onResetKey();
      }}
      class={`group/reset relative flex min-w-0 items-center bg-transparent p-0 text-left text-inherit ${changed ? "z-20 h-8 cursor-pointer" : "cursor-default"}`}
    >
      <span
        class={`flex shrink-0 overflow-hidden ${resetDotMotion}`}
        style:width={changed ? "16px" : "0px"}
        style:opacity={changed ? 1 : 0}
      >
        <span class="flex h-8 w-4 shrink-0 items-center pl-1 pr-2">
          <i
            class="size-1 rounded-full bg-white transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:group-hover/reset:scale-150 motion-reduce:transition-none"
          ></i>
        </span>
      </span>
      <span class={rowLabelClass}>{label}</span>
    </button>
  {:else}
    <span class={rowLabelClass}>{label}</span>
  {/if}
{/snippet}

{#snippet renderRow(row: RowDescriptor)}
  {#if row.kind === "number"}
    {@const item = row.item}
    {@const key = String(item.key)}
    {@const value = readNumeric(key, item.min)}
    {@const name = labelOf(item.label)}
    {@const isChanged = differ(key)}
    {@const home =
      defaultSettings == null ? undefined : Number(defaultSettings[key])}
    {@const easingActive =
      motionOpen &&
      shownMotionMode === "easing" &&
      activeCurveId === item.easingId}
    {#if item.scrub && !item.stepper && !item.readOnly}
      {@const trackOpen = scrubKey === row.id}
      <Row layout="scrub" changed={isChanged} {locale}>
        <span class="flex h-8 w-full items-center justify-between gap-2">
          {@render scrubLabel(name, isChanged, () => resetKeys([key]))}
          <span class="flex shrink-0 items-center gap-1">
            <ValueField
              {value}
              min={item.min}
              max={item.max}
              step={item.step}
              unit={item.unit}
              ariaLabel={name}
              onChange={(next) =>
                patchSettings({ [key]: next } as Partial<TSettings>)
              }
            />
            {#if item.easingId}
              <button
                type="button"
                aria-label={tt("Кривая", "Curve")}
                aria-pressed={easingActive}
                onclick={() => {
                  if (easingActive) {
                    motionOpen = false;
                  } else {
                    selectedCurveId = item.easingId!;
                    selectedMotionMode = "easing";
                    motionOpen = true;
                  }
                }}
                class={`flex size-6 items-center justify-center rounded transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                  easingActive
                    ? "bg-white text-black"
                    : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"
                }`}
              >
                <PanelIcon name={easingActive ? "x" : "spline"} class="size-4" />
              </button>
            {/if}
            {#if item.trailing}
              {@render item.trailing()}
            {/if}
            <button
              type="button"
              aria-label={tt("Линейка", "Slider")}
              aria-pressed={trackOpen}
              onclick={() => {
                scrubKey = trackOpen ? null : row.id;
              }}
              class={`flex size-6 items-center justify-center rounded transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                trackOpen
                  ? "bg-white text-black"
                  : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"
              }`}
            >
              <PanelIcon
                name={trackOpen ? "x" : "settings-2"}
                class="size-4"
              />
            </button>
          </span>
        </span>
        {#if trackOpen}
          <div class="pt-1 pb-1">
            <Track
              min={item.min}
              max={Math.max(item.max, value)}
              {value}
              step={item.step}
              tickStops={item.tickStops}
              tickSnap={item.tickSnap}
              {home}
              ariaLabel={name}
              onChange={(next) =>
                patchSettings({ [key]: next } as Partial<TSettings>)
              }
            />
          </div>
        {/if}
      </Row>
    {:else}
      <Row
        label={name}
        changed={isChanged}
        hint={hintOf(item.info)}
        onReset={defaultSettings ? () => resetKeys([key]) : undefined}
        {locale}
      >
        <span class="flex shrink-0 items-center gap-1">
          {#if item.stepper}
            <NumberStepper
              {value}
              min={item.min}
              max={item.max}
              step={item.step}
              label={name}
              onChange={(next) =>
                patchSettings({ [key]: next } as Partial<TSettings>)
              }
            />
          {:else}
            <ValueField
              {value}
              min={item.min}
              max={item.max}
              step={item.step}
              unit={item.unit}
              readOnly={item.readOnly}
              readOnlyLabel={item.readOnlyLabel}
              ariaLabel={name}
              onChange={(next) =>
                patchSettings({ [key]: next } as Partial<TSettings>)
              }
            />
          {/if}
          {#if item.easingId}
            <button
              type="button"
              aria-label={tt("Кривая", "Curve")}
              aria-pressed={easingActive}
              onclick={() => {
                if (easingActive) {
                  motionOpen = false;
                } else {
                  selectedCurveId = item.easingId!;
                  selectedMotionMode = "easing";
                  motionOpen = true;
                }
              }}
              class={`flex size-6 items-center justify-center rounded transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                easingActive
                  ? "bg-white text-black"
                  : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"
              }`}
            >
              <PanelIcon name={easingActive ? "x" : "spline"} class="size-4" />
            </button>
          {/if}
          {#if item.trailing}
            {@render item.trailing()}
          {/if}
        </span>
      </Row>
    {/if}
  {:else if row.kind === "pair"}
    {@const item = row.item}
    {@const [a, b] = item.fields}
    {@const ak = String(a.key)}
    {@const bk = String(b.key)}
    {@const name = labelOf(item.label)}
    <Row
      label={name}
      changed={differ(ak) || differ(bk)}
      hint={hintOf(item.info)}
      onReset={defaultSettings ? () => resetKeys([ak, bk]) : undefined}
      {locale}
    >
      <PairField
        fields={[
          {
            icon: a.icon,
            value: readNumeric(ak, a.min),
            min: a.min,
            max: a.max,
            step: a.step,
            unit: a.unit,
            ariaLabel: labelOf(a.ariaLabel),
            onChange: (next) =>
              patchSettings({ [ak]: next } as Partial<TSettings>),
          },
          {
            icon: b.icon,
            value: readNumeric(bk, b.min),
            min: b.min,
            max: b.max,
            step: b.step,
            unit: b.unit,
            ariaLabel: labelOf(b.ariaLabel),
            onChange: (next) =>
              patchSettings({ [bk]: next } as Partial<TSettings>),
          },
        ]}
      />
    </Row>
  {:else if row.kind === "range"}
    {@const item = row.item}
    {@const fromKey = String(item.fromKey)}
    {@const toKey = String(item.toKey)}
    {@const name = labelOf(item.label)}
    {@const fromVal = readNumeric(fromKey, item.min)}
    {@const toVal = readNumeric(toKey, item.max)}
    {@const isChanged = differ(fromKey) || differ(toKey)}
    {@const trackOpen = scrubKey === row.id}
    <Row
      layout={item.track === false ? "row" : "scrub"}
      changed={isChanged}
      {locale}
    >
      {#if item.track === false}
        {@render scrubLabel(name, isChanged, () => resetKeys([fromKey, toKey]))}
        <span class="flex shrink-0 items-center gap-2">
          <span class="flex items-center gap-1">
            <span class="text-white/50">{tt("от", "from")}</span>
            <ValueField
              value={fromVal}
              min={item.min}
              max={toVal}
              step={item.step}
              unit={item.unit}
              ariaLabel={`${name} ${tt("от", "from")}`}
              onChange={(next) =>
                patchSettings({ [fromKey]: next } as Partial<TSettings>)
              }
            />
          </span>
          <span class="flex items-center gap-1">
            <span class="text-white/50">{tt("до", "to")}</span>
            <ValueField
              value={toVal}
              min={fromVal}
              max={item.max}
              step={item.step}
              unit={item.unit}
              ariaLabel={`${name} ${tt("до", "to")}`}
              onChange={(next) =>
                patchSettings({ [toKey]: next } as Partial<TSettings>)
              }
            />
          </span>
        </span>
      {:else}
        <span class="flex h-8 w-full items-center justify-between gap-2">
          {@render scrubLabel(name, isChanged, () =>
            resetKeys([fromKey, toKey]),
          )}
          <span class="flex shrink-0 items-center gap-2">
            <span class="flex items-center gap-1">
              <span class="text-white/50">{tt("от", "from")}</span>
              <ValueField
                value={fromVal}
                min={item.min}
                max={toVal}
                step={item.step}
                unit={item.unit}
                ariaLabel={`${name} ${tt("от", "from")}`}
                onChange={(next) =>
                  patchSettings({ [fromKey]: next } as Partial<TSettings>)
                }
              />
            </span>
            <span class="flex items-center gap-1">
              <span class="text-white/50">{tt("до", "to")}</span>
              <ValueField
                value={toVal}
                min={fromVal}
                max={item.max}
                step={item.step}
                unit={item.unit}
                ariaLabel={`${name} ${tt("до", "to")}`}
                onChange={(next) =>
                  patchSettings({ [toKey]: next } as Partial<TSettings>)
                }
              />
            </span>
            <button
              type="button"
              aria-label={tt("Линейка", "Slider")}
              aria-pressed={trackOpen}
              onclick={() => {
                scrubKey = trackOpen ? null : row.id;
              }}
              class={`flex size-6 items-center justify-center rounded transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                trackOpen
                  ? "bg-white text-black"
                  : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"
              }`}
            >
              <PanelIcon
                name={trackOpen ? "x" : "settings-2"}
                class="size-4"
              />
            </button>
          </span>
        </span>
        {#if trackOpen}
          <div class="pt-1 pb-1">
            <Track
              min={item.min}
              max={item.max}
              from={fromVal}
              to={toVal}
              step={item.step}
              home={defaultSettings
                ? Number(defaultSettings[fromKey])
                : undefined}
              homeEnd={defaultSettings
                ? Number(defaultSettings[toKey])
                : undefined}
              ariaLabel={name}
              onRangeChange={(nextFrom, nextTo) =>
                patchSettings({
                  [fromKey]: nextFrom,
                  [toKey]: nextTo,
                } as Partial<TSettings>)
              }
            />
          </div>
        {/if}
      {/if}
    </Row>
  {:else if row.kind === "color"}
    {@const item = row.item}
    {@const key = String(item.key)}
    {@const opacityKey =
      item.opacityKey == null ? undefined : String(item.opacityKey)}
    {@const hex = normalizeHex(String(settings[key] ?? "#000000"), "#000000")}
    {@const opacity = opacityKey ? readNumeric(opacityKey, 100) : undefined}
    {@const name = labelOf(item.label)}
    {@const isChanged = differ(key) || (opacityKey ? differ(opacityKey) : false)}
    <Row
      label={name}
      changed={isChanged}
      hint={hintOf(item.info)}
      onReset={defaultSettings
        ? () => resetKeys(opacityKey ? [key, opacityKey] : [key])
        : undefined}
      {locale}
    >
      <span class="flex shrink-0 items-center gap-2">
        {#if opacityKey && opacity !== undefined}
          <ValueField
            value={opacity}
            min={0}
            max={100}
            step={1}
            unit="%"
            ariaLabel={`${name} %`}
            onChange={(next) =>
              patchSettings({ [opacityKey]: Math.round(next) } as Partial<TSettings>)
            }
          />
        {/if}
        <span class="font-mono text-[14px] leading-4 tabular-nums text-white/50">
          {hex.slice(1)}
        </span>
        <button
          type="button"
          aria-label={`${name} · ${tt("Палитра", "Palette")}`}
          aria-pressed={colorPickerKey === key}
          onclick={() => {
            colorPickerKey = colorPickerKey === key ? null : key;
          }}
          class={swatchButtonClass}
          style={`background: ${hex};`}
        ></button>
      </span>
    </Row>
  {:else if row.kind === "toggle"}
    {@const item = row.item}
    {@const key = String(item.key)}
    {@const raw = Boolean(settings[key])}
    {@const shown = item.invert ? !raw : raw}
    {@const name = labelOf(item.label)}
    {@const onLabel = item.onLabel ? labelOf(item.onLabel) : tt("Вкл", "On")}
    {@const offLabel = item.offLabel
      ? labelOf(item.offLabel)
      : tt("Выкл", "Off")}
    {@const writeToggle = (nextShown: boolean) =>
      patchSettings({
        [key]: item.invert ? !nextShown : nextShown,
      } as Partial<TSettings>)}
    {#if item.control === "dropdown"}
      {@const menuId = `toggle:${row.id}`}
      <div
        role="button"
        tabindex="0"
        onclick={(event) => openDropdownMenu(menuId, event.currentTarget)}
        onkeydown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openDropdownMenu(menuId, event.currentTarget);
          }
        }}
        class={rowMenuClass}
      >
        <Row
          label={name}
          changed={differ(key)}
          hint={hintOf(item.info)}
          onReset={defaultSettings ? () => resetKeys([key]) : undefined}
          {locale}
        >
          <span class="flex items-center gap-1">
            {shown ? onLabel : offLabel}
            <PanelIcon name="chevrons-up-down" class="size-5" />
          </span>
        </Row>
      </div>
      {#if openMenuId === menuId}
        <FloatingMenu
          open={true}
          anchor={openMenuAnchorEl}
          onClose={closeDropdownMenu}
        >
          <Menu
            options={[offLabel, onLabel]}
            value={shown ? onLabel : offLabel}
            onChange={(next) => {
              writeToggle(next === onLabel);
              closeDropdownMenu();
            }}
          />
        </FloatingMenu>
      {/if}
    {:else}
      <Row
        label={name}
        changed={differ(key)}
        hint={hintOf(item.info)}
        onReset={defaultSettings ? () => resetKeys([key]) : undefined}
        {locale}
      >
        {#if item.control === "segment"}
          <Segment
            value={shown ? "on" : "off"}
            width={item.controlWidth}
            options={[
              {
                value: "off",
                label: offLabel,
                ...(item.offIcon && resolvePanelIcon(item.offIcon)
                  ? { icon: resolvePanelIcon(item.offIcon)! }
                  : {}),
              },
              {
                value: "on",
                label: onLabel,
                ...(item.onIcon && resolvePanelIcon(item.onIcon)
                  ? { icon: resolvePanelIcon(item.onIcon)! }
                  : {}),
              },
            ]}
            onChange={(next) => writeToggle(next === "on")}
          />
        {:else if item.control === "action"}
          <button
            type="button"
            onclick={() => writeToggle(!shown)}
            class="h-6 rounded bg-white px-2 text-[14px] leading-none text-black"
          >
            {shown ? onLabel : offLabel}
          </button>
        {:else}
          <Switch
            checked={shown}
            ariaLabel={name}
            onChange={(next) => writeToggle(next)}
          />
        {/if}
      </Row>
    {/if}
  {:else if row.kind === "anchor"}
    {@const item = row.item}
    {@const key = String(item.key)}
    {@const name = labelOf(item.label)}
    {@const value = String(settings[key] ?? "center") as SettingAnchor}
    <Row
      layout="stack"
      label={name}
      changed={differ(key)}
      hint={hintOf(item.info)}
      onReset={defaultSettings ? () => resetKeys([key]) : undefined}
      {locale}
    >
      <div class="mt-1 w-full">
        <AnchorPick
          mode="3x3"
          {value}
          onChange={(next) =>
            patchSettings({ [key]: next } as Partial<TSettings>)
          }
        />
      </div>
    </Row>
  {:else if row.kind === "xAnchor"}
    {@const item = row.item}
    {@const key = String(item.key)}
    {@const name = labelOf(item.label)}
    {@const value = String(settings[key] ?? "center") as SettingXAnchor}
    <Row
      label={name}
      changed={differ(key)}
      hint={hintOf(item.info)}
      onReset={defaultSettings ? () => resetKeys([key]) : undefined}
      {locale}
    >
      <AnchorPick
        mode="1x3"
        {value}
        onChange={(next) =>
          patchSettings({ [key]: next } as Partial<TSettings>)
        }
      />
    </Row>
  {:else if row.kind === "textAlign"}
    {@const item = row.item}
    {@const key = String(item.key)}
    {@const name = labelOf(item.label)}
    {@const value = String(settings[key] ?? "left") as SettingTextAlign}
    <Row
      label={name}
      changed={differ(key)}
      hint={hintOf(item.info)}
      onReset={defaultSettings ? () => resetKeys([key]) : undefined}
      {locale}
    >
      <Segment
        {value}
        options={textAlignOptions}
        onChange={(next) =>
          patchSettings({ [key]: next } as Partial<TSettings>)
        }
      />
    </Row>
  {:else if row.kind === "orient"}
    {@const item = row.item}
    {@const key = String(item.key)}
    {@const name = labelOf(item.label)}
    {@const value = String(settings[key] ?? "square") as SettingFrameOrient}
    <Row
      label={name}
      changed={differ(key)}
      hint={hintOf(item.info)}
      onReset={defaultSettings ? () => resetKeys([key]) : undefined}
      {locale}
    >
      <Segment
        {value}
        options={orientOptions}
        onChange={(next) =>
          patchSettings({ [key]: next } as Partial<TSettings>)
        }
      />
    </Row>
  {:else if row.kind === "enum"}
    {@const item = row.item}
    {@const key = String(item.key)}
    {@const name = labelOf(item.label)}
    {@const value = String(settings[key] ?? "")}
    {@const opts = item.options.map((option) => ({
      value: option.value,
      label: labelOf(option.label),
    }))}
    {@const current = opts.find((option) => option.value === value)}
    {#if item.control === "segment"}
      <Row
        label={name}
        changed={differ(key)}
        hint={hintOf(item.info)}
        onReset={defaultSettings ? () => resetKeys([key]) : undefined}
        {locale}
      >
        <Segment
          {value}
          width={item.controlWidth}
          options={opts}
          onChange={(next) =>
            patchSettings({ [key]: next } as Partial<TSettings>)
          }
        />
      </Row>
    {:else}
      {@const menuId = `enum:${row.id}`}
      <div
        role="button"
        tabindex="0"
        onclick={(event) => openDropdownMenu(menuId, event.currentTarget)}
        onkeydown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openDropdownMenu(menuId, event.currentTarget);
          }
        }}
        class={rowMenuClass}
      >
        <Row
          label={name}
          changed={differ(key)}
          hint={hintOf(item.info)}
          onReset={defaultSettings ? () => resetKeys([key]) : undefined}
          {locale}
        >
          <span class="flex items-center gap-1">
            {current?.label ?? value}
            <PanelIcon name="chevrons-up-down" class="size-5" />
          </span>
        </Row>
      </div>
      {#if openMenuId === menuId}
        <FloatingMenu
          open={true}
          anchor={openMenuAnchorEl}
          onClose={closeDropdownMenu}
        >
          <Menu
            items={opts.map((option) => ({
              id: option.value,
              label: option.label,
              active: option.value === value,
            }))}
            onChange={(next) => {
              patchSettings({ [key]: next } as Partial<TSettings>);
              closeDropdownMenu();
            }}
          />
        </FloatingMenu>
      {/if}
    {/if}
  {:else if row.kind === "text"}
    {@const item = row.item}
    {@const key = String(item.key)}
    {@const name = labelOf(item.label)}
    {@const value = String(settings[key] ?? "")}
    <TextField
      plain={true}
      label={name}
      {value}
      rows={item.rows ?? 3}
      changed={differ(key)}
      onReset={defaultSettings ? () => resetKeys([key]) : undefined}
      {locale}
      onChange={(next) =>
        patchSettings({ [key]: next } as Partial<TSettings>)
      }
    />
  {:else if row.kind === "derived"}
    {@const item = row.item}
    {@const name = labelOf(item.label)}
    {@const rawVal = item.compute(settings)}
    {@const formatted = item.format
      ? item.format(rawVal)
      : typeof rawVal === "number"
        ? trimNum(rawVal)
        : String(rawVal)}
    <Row label={name} hint={hintOf(item.info)} {locale}>
      <span class="font-mono text-[14px] leading-4 tabular-nums text-white/50">
        {formatted}{item.unit ? ` ${item.unit}` : ""}
      </span>
    </Row>
  {:else if row.kind === "custom"}
    <div>
      {@render row.item.render({
        settings,
        onSettingsChange: patchSettings,
        locale,
      })}
    </div>
  {/if}
{/snippet}

{#if visible}
  {#if !hideDock}
    <ScreenDock
      corner={dockCorner}
      onCornerChange={(slot) => {
        dockCorner = slot;
        writePanelSettings(layoutId, { dockSlot: slot });
      }}
      onAnchor={(anchor) => {
        dockAnchor = anchor;
      }}
      hidden={dockHidden}
      {contained}
      {theme}
      {locale}
      {settingsOpen}
      onToggleSettings={() => {
        settingsOpen = !settingsOpen;
      }}
      {sceneOpen}
      sceneIcon={sceneTriggerIcon}
      sceneLabel={sceneTriggerLabel}
      onToggleScene={toggleScene}
      changedCount={changeSummary.changedCount}
      onReset={onReset ? handleReset : undefined}
      onCopy={handleCopy}
      {copied}
      onCopyLink={handleCopyLink}
      {linkCopied}
      showSearch={dockSearch}
      {searchOpen}
      {searchQuery}
      onSearchOpenChange={(next) => {
        searchOpen = next;
        if (next && !sceneOpen) openScene();
      }}
      onSearchChange={(q) => {
        searchQuery = q;
      }}
      showTimeline={players.length > 0}
      {timelineOpen}
      onToggleTimeline={toggleTimeline}
      showMotion={motionModes.length > 0}
      {motionOpen}
      onToggleMotion={() => {
        motionOpen = !motionOpen;
      }}
      showAxis={Boolean(curveSection)}
      {axisOpen}
      onToggleAxis={() => {
        axisOpen = !axisOpen;
      }}
      children={dockExtra}
    >
      {#snippet toast()}
        {#if toastMessage}
          <div
            data-chrome=""
            class="flex h-7 items-center gap-1.5 rounded-lg bg-black px-2.5 text-[12px] leading-none whitespace-nowrap text-white"
          >
            <span>{toastMessage.text}</span>
            {#if toastMessage.detail}
              <span class="font-mono tabular-nums text-white/50">
                {toastMessage.detail}
              </span>
            {/if}
          </div>
        {/if}
      {/snippet}
    </ScreenDock>
  {/if}

  {#if !dockHidden}
    <div
      bind:this={dockContainerEl}
      data-settings-panel=""
      data-new-ui=""
      data-panel-theme={theme}
      class={`pointer-events-none ${contained ? "absolute" : "fixed"} inset-0 z-[95] flex`}
      style={dockContainerStyle}
    >
      <div
        class={`flex max-w-full gap-2 ${dockIsRight ? "flex-row-reverse" : ""} ${dockIsBottom ? "items-end" : "items-start"}`}
      >
      <FloatWindow
        open={sceneOpen}
        title={tt("Параметры", "Parameters")}
        icon={sceneTriggerIcon}
        onClose={() => {
          sceneOpen = false;
        }}
        width={panelWidth}
        height={panelHeight}
        minWidth={PANEL_WIDTH_MIN}
        maxWidth={PANEL_WIDTH_MAX}
        minHeight={PANEL_HEIGHT_MIN}
        maxHeight={maxPanelHeight}
        resizable={true}
        onResize={(next) => {
          if (next.width != null) panelWidth = next.width;
          if (next.height != null) panelHeight = next.height;
          writePanelSettings(layoutId, {
            panelWidth: next.width ?? panelWidth,
            panelHeight: next.height ?? panelHeight,
          });
        }}
        initialX={savedPanelFloat?.x}
        initialY={savedPanelFloat?.y}
        resetKey={placeEpoch}
        {contained}
        {theme}
        {locale}
      >
        {#snippet headerExtra()}
          {#if orderedSectionIds.length > 0}
            <button
              type="button"
              data-panel-no-move=""
              aria-label={canCollapseAll
                ? tt("Свернуть все", "Collapse all")
                : tt("Развернуть все", "Expand all")}
              onclick={toggleAllSections}
              class="flex size-5 items-center justify-center rounded text-black"
            >
              <PanelIcon
                name={canCollapseAll ? "list-chevrons-down-up" : "list-chevrons-up-down"}
                class="size-5"
              />
            </button>
          {/if}
        {/snippet}

        {#if orderedSectionIds.length === 0}
          <p class="py-4 text-center text-[13px] text-black/50">
            {tt("Ничего не нашлось", "No matching parameters")}
          </p>
        {:else}
          <Sortable
            order={orderedSectionIds}
            onReorder={(next) => saveOrder("__sections__", next)}
            class="gap-2"
          >
            {#snippet item(secId)}
              {@const entry = sectionMap[secId]}
              {#if entry}
                {@const sectionTitle = entry.section.untitled
                  ? labelOf(entry.group.title)
                  : labelOf(entry.section.title)}
                {@const sectionIcon = resolvePanelIcon(
                  entry.section.icon ?? entry.group.icon ?? "",
                )}
                {@const visKey =
                  entry.section.visibilityKey ??
                  (entry.section.untitled
                    ? entry.group.visibilityKey
                    : undefined)}
                {@const visOn =
                  visKey != null ? Boolean(settings[String(visKey)]) : false}
                <Section
                  title={sectionTitle}
                  icon={sectionIcon}
                  open={isSectionOpen(entry.group.id, secId)}
                  onToggle={(nextOpen) => toggleSectionOpen(secId, nextOpen)}
                  changed={visKey != null && differ(String(visKey))}
                  {locale}
                >
                  {#snippet action()}
                    {#if entry.group.headerLeading || entry.group.headerAction || visKey != null}
                      <span class="flex items-center gap-1">
                        {#if entry.group.headerLeading}
                          {@render entry.group.headerLeading()}
                        {/if}
                        {#if entry.group.headerAction}
                          {@render entry.group.headerAction()}
                        {/if}
                        {#if visKey != null}
                          <button
                            type="button"
                            aria-pressed={visOn}
                            aria-label={tt("Показ", "Visibility")}
                            onclick={() =>
                              patchSettings({
                                [String(visKey)]: !visOn,
                              } as Partial<TSettings>)
                            }
                            class="flex size-5 items-center justify-center rounded text-black"
                          >
                            <PanelIcon
                              name={visOn ? "eye" : "eye-off"}
                              class="size-5"
                            />
                          </button>
                        {/if}
                      </span>
                    {/if}
                  {/snippet}

                  <Sortable
                    order={entry.orderedIds}
                    onReorder={(next) => saveOrder(secId, next)}
                    lift="black"
                  >
                    {#snippet item(rowId)}
                      {@const descriptor = entry.rowMap[rowId]}
                      {#if descriptor}
                        {@render renderRow(descriptor)}
                      {/if}
                    {/snippet}
                  </Sortable>
                </Section>
              {/if}
            {/snippet}
          </Sortable>
        {/if}
      </FloatWindow>

      <FloatWindow
        open={settingsOpen}
        title={tt("Настройки панели", "Panel settings")}
        icon="settings"
        note={versionRow ? PANEL_VERSION : undefined}
        maxHeight={maxPanelHeight}
        onClose={() => {
          settingsOpen = false;
        }}
        initialX={savedChromeFloat.settings?.x}
        initialY={savedChromeFloat.settings?.y}
        resetKey={placeEpoch}
        {contained}
        {theme}
        {locale}
      >
        <div class="flex flex-col gap-2">
          <Section
            title={tt("Внешний вид", "Appearance")}
            icon="contrast"
            {locale}
          >
            <Row label={tt("Язык", "Language")} {locale}>
              <Segment
                value={locale}
                options={localeOptions}
                onChange={(next) => {
                  const resolved: PanelLocale = next === "en" ? "en" : "ru";
                  locale = resolved;
                  writePanelLocale(layoutId, resolved);
                }}
              />
            </Row>
            <Row label={tt("Тема", "Theme")} {locale}>
              <Segment
                value={theme}
                options={themeOptions}
                onChange={(next) => {
                  const resolved: PanelTheme =
                    next === "light" ? "light" : "dark";
                  theme = resolved;
                  writePanelTheme(layoutId, resolved);
                }}
              />
            </Row>
            {#if chromeLayoutRow}
              <Row label={tt("Положение", "Position")} {locale}>
                <button
                  type="button"
                  onclick={handleResetPositions}
                  class="h-6 rounded bg-white px-2 text-[14px] leading-none text-black"
                >
                  {tt("Сбросить", "Reset")}
                </button>
              </Row>
            {/if}
          </Section>

          {#if hideShortcut || shortcut}
            <Section title={tt("Хоткеи", "Hotkeys")} icon="keyboard" {locale}>
              {#if hideShortcut}
                {@const hideCombo = shortcutKeys("hideDock")}
                <Row label={tt("Скрыть бар", "Hide bar")} {locale}>
                  <span class="flex items-center gap-1">
                    <kbd class="pointer-events-none flex h-6 min-w-6 items-center justify-center rounded px-1 text-[14px] leading-none text-white opacity-50 inset-ring inset-ring-white">
                      {#if hideCombo.startsWith("⌘")}
                        <svg viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3" />
                        </svg>
                      {:else}
                        Ctrl
                      {/if}
                    </kbd>
                    <kbd class="pointer-events-none flex h-6 min-w-6 items-center justify-center rounded px-1 text-[14px] leading-none text-white opacity-50 inset-ring inset-ring-white">\</kbd>
                  </span>
                </Row>
              {/if}
              {#if shortcut}
                <Row label={tt("Панель сцены", "Scene panel")} {locale}>
                  <span class="flex items-center gap-1">
                    <kbd class="pointer-events-none flex h-6 min-w-6 items-center justify-center rounded px-1 text-[14px] leading-none text-white opacity-50 inset-ring inset-ring-white">
                      <svg viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3" />
                      </svg>
                    </kbd>
                    <kbd class="pointer-events-none flex h-6 min-w-6 items-center justify-center rounded px-1 text-[14px] leading-none text-white opacity-50 inset-ring inset-ring-white">M</kbd>
                  </span>
                </Row>
              {/if}
            </Section>
          {/if}
        </div>
      </FloatWindow>

      {#if motionModes.length > 0}
        <FloatWindow
          open={motionOpen}
          title={tt("Движение", "Motion")}
          icon="spline"
          maxHeight={maxPanelHeight}
          onClose={() => {
            motionOpen = false;
          }}
          initialX={savedChromeFloat.bezier?.x ?? savedChromeFloat.spring?.x}
          initialY={savedChromeFloat.bezier?.y ?? savedChromeFloat.spring?.y}
          resetKey={placeEpoch}
          {contained}
          {theme}
          {locale}
        >
          <div class="flex flex-col gap-1.5">
            {#if currentMotionTargets.length > 1}
              <button
                {@attach attachMotionTargetAnchor}
                type="button"
                onclick={() => {
                  motionTargetMenuOpen = !motionTargetMenuOpen;
                }}
                class="flex h-8 w-full items-center justify-between rounded-lg bg-black px-2 text-[14px] leading-none text-white"
              >
                <span class="truncate text-white/60">
                  {tt("Цель", "Target")}
                </span>
                <span class="flex items-center gap-1">
                  <span class="truncate">{currentMotionTargetLabel}</span>
                  <PanelIcon name="chevrons-up-down" class="size-5" />
                </span>
              </button>
              <FloatingMenu
                open={motionTargetMenuOpen}
                anchor={motionTargetAnchorEl}
                onClose={() => {
                  motionTargetMenuOpen = false;
                }}
              >
                <Menu
                  items={currentMotionTargets.map((target) => ({
                    id: target.id,
                    label: labelOf(target.label),
                    active: target.id === currentMotionTargetId,
                  }))}
                  onChange={(nextId) => {
                    if (shownMotionMode === "physics") selectedSpringId = nextId;
                    else selectedCurveId = nextId;
                    motionTargetMenuOpen = false;
                  }}
                />
              </FloatingMenu>
            {/if}

            <MotionWindow
              bare={true}
              mode={shownMotionMode}
              onModeChange={(next) => {
                selectedMotionMode = next;
              }}
              modes={motionModes}
              curve={currentCurveTuple}
              onCurveChange={updateCurve}
              spring={currentSpringObj}
              onSpringChange={updateSpring}
              {locale}
            />
          </div>
        </FloatWindow>
      {/if}

      {#if activeColor}
        {@const colorHex = normalizeHex(
          String(settings[activeColor.key] ?? "#000000"),
          "#000000",
        )}
        {@const colorAlpha = activeColor.opacityKey
          ? Math.min(1, Math.max(0, readNumeric(activeColor.opacityKey, 100) / 100))
          : 1}
        <FloatWindow
          open={true}
          title={activeColor.label || tt("Палитра", "Palette")}
          icon="palette"
          maxHeight={maxPanelHeight}
          onClose={() => {
            colorPickerKey = null;
          }}
          resetKey={placeEpoch}
          {contained}
          {theme}
          {locale}
        >
          <ColorPicker
            value={colorHex}
            alpha={colorAlpha}
            format={colorFormat}
            onFormatChange={(next) => {
              colorFormat = next;
            }}
            showAlpha={Boolean(activeColor.opacityKey)}
            {locale}
            onChange={(hex, alpha) => {
              const patch: Record<string, unknown> = {
                [activeColor.key]: hex,
              };
              if (activeColor.opacityKey) {
                patch[activeColor.opacityKey] = Math.round(alpha * 100);
              }
              patchSettings(patch as Partial<TSettings>);
            }}
          />
        </FloatWindow>
      {/if}

      {#if curveSection}
        <FloatWindow
          open={axisOpen}
          title={axisWindowTitle}
          icon={axisWindowIcon}
          maxHeight={maxPanelHeight}
          onClose={() => {
            axisOpen = false;
          }}
          initialX={savedChromeFloat.axis?.x}
          initialY={savedChromeFloat.axis?.y}
          resetKey={placeEpoch}
          {contained}
          {theme}
          {locale}
        >
          {@render curveSection()}
        </FloatWindow>
      {/if}
      </div>
    </div>
  {/if}

  {#if activePlayer && activeTimelineProps && !dockHidden}
    <SettingsTimeline
      open={timelineOpen}
      {contained}
      {theme}
      {locale}
      dockCorner={dockCornerLive}
      {timelineTop}
      onTimelineTopChange={(next) => {
        timelineTop = next;
        writePanelSettings(layoutId, { timelineTop: next });
      }}
      segments={activeTimelineProps.segments}
      total={activeTimelineProps.total}
      totalAuto={activeTimelineProps.totalAuto}
      min={activeTimelineProps.min}
      step={activeTimelineProps.step}
      unit={activeTimelineProps.unit}
      defaults={activeTimelineProps.defaults?.segments}
      controller={activePlayer.controller}
      label={activeTimelineProps.label}
      targets={timelineTargets}
      onTarget={(id) => {
        const index = players.findIndex((p) => p.controller.id === id);
        if (index < 0 || index === activePlayerIndex) return;
        const wasOpen = timelineOpen;
        activePlayer.controller.setOpen(false);
        activePlayerIndex = index;
        if (wasOpen) players[index]!.controller.setOpen(true);
      }}
      onChange={(next) => {
        patchSettings(patchPlayerClips(activePlayer, next, settings));
      }}
    />
  {/if}
{/if}
