"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { type ClipStagger } from "../lib/player-clips";
import {
  useDockSlot,
  usePanelFont,
  usePanelLocale,
  usePanelTheme,
} from "../lib/panel-theme";
import { cn } from "../lib/utils";
import { usePrefersReducedMotion } from "../lib/prefers-reduced-motion";
import { PanelIcon } from "../panel-icon";
import { useChromeStyle } from "./panel-style";
import { useDeferredMount } from "./row";
import {
  DEFAULT_DOCK_CORNER,
  DOCK_INSET,
  PANEL_EXIT_MS,
  dockBarButtonClass,
  newDockButtonClass,
  type DockCorner,
} from "./chrome";
import { TimelineWindow } from "./timeline-window";
import { isPanelInstant } from "./panel-instant";
import { PANEL_COPY, tx, type PanelLocale } from "./locale";
import { DockBarTips } from "./dock";
import { recordPanelChange } from "./use-history";
import {
  patchPlayerClips,
  playerSegments,
  usePlayerOpen,
  type PlayerClipsChange,
  type PlayerSegment,
} from "./player";
import type { PlayerController, PlayerSetting, TimelineTarget } from "./types";
import { useChromeVisible } from "./use-chrome-visible";

/** Dock Bar slot from `${layoutPanelId ?? panelId}:panel-settings`. */
export { useDockSlot } from "../lib/panel-theme";

export function SettingsTimelineDockButton({
  controller,
  locale = "ru",
  className,
}: {
  controller: PlayerController;
  locale?: PanelLocale;
  className?: string;
}) {
  const open = usePlayerOpen(controller);
  return (
    <TimelineToggleButton
      open={open}
      onToggle={() => controller.setOpen(!open)}
      locale={locale}
      className={className}
    />
  );
}

/** Dock button 34 `timer` ↔ `x` — under the gear of `SettingsPanel` or standalone. */
export function TimelineToggleButton({
  open,
  onToggle,
  locale = "ru",
  className,
}: {
  open: boolean;
  onToggle: () => void;
  locale?: PanelLocale;
  className?: string;
}) {
  const fresh = useChromeStyle() === "new";
  return (
    <button
      type="button"
      aria-pressed={open}
      aria-label={tx(
        open ? PANEL_COPY.closeTimeline : PANEL_COPY.openTimeline,
        locale,
      )}
      data-dock-tip={tx(PANEL_COPY.dockTimeline, locale)}
      onClick={onToggle}
      className={cn(
        fresh ? newDockButtonClass(open) : dockBarButtonClass(open),
        className,
      )}
    >
      <PanelIcon name="timer" />
    </button>
  );
}

type TimelineDockShared = {
  panelId?: string;
  layoutPanelId?: string;
  locale?: PanelLocale;
  dockCorner?: DockCorner;
  /** Own timer 34 under the gear. `false` next to `SettingsPanel` with `players` — the panel draws the timer in its dock column. */
  showDockButton?: boolean;
  /** B5: unmount the dock. */
  enabled?: boolean;
  /** B5: hide when viewport is narrower (px). */
  hideBelow?: number;
};

/** One player, keys already resolved (`timelinePropsFromPlayer`). */
export type SettingsTimelineSingleProps = TimelineDockShared & {
  label: string;
  segments: readonly PlayerSegment[];
  total: number;
  /** Row label for `total`; omit = «Время анимации». */
  totalLabel?: string;
  /** A4: stored `total` ≤ 0 shows «Auto»; length = max(clip end). */
  totalAuto?: boolean;
  min?: number;
  step?: number;
  unit?: string;
  controller: PlayerController;
  onChange: (next: PlayerClipsChange) => void;
  onEditCurve?: (phase: number) => void;
  /** Live `total` / clips vs these — reset dots like ⌘M rows. */
  defaults?: {
    total: number;
    segments: readonly { value: number; start?: number; stagger?: ClipStagger }[];
  };
  targets?: undefined;
};

/** Several animations on one dock — each with its own store (F1). */
export type SettingsTimelineTargetsProps = TimelineDockShared & {
  targets: readonly TimelineTarget[];
  /**
   * Scene hook when the Animation row picks another player (route, park the
   * previous intro). The dock already closed the previous controller and will
   * reopen the next one if the previous was open.
   */
  onActivate?: (id: string, previousId: string) => void;
};

export type SettingsTimelineProps =
  | SettingsTimelineSingleProps
  | SettingsTimelineTargetsProps;

function useDockLocale(panelId: string | undefined, localeProp: PanelLocale) {
  const storedLocale = usePanelLocale(panelId ?? "__timeline__");
  return panelId ? storedLocale : localeProp;
}

type TimelineDockProps = Omit<SettingsTimelineSingleProps, "targets"> & {
  /** Timeline row (Figma `ex / Dropdown`) when there is more than one player. */
  targetOptions?: readonly { id: string; label: string }[];
  onTargetChange?: (id: string) => void;
  curveOptions?: readonly { id: string; label: string }[];
  curveSections?: readonly {
    title: string;
    options: readonly { id: string; label: string }[];
  }[];
  curveValue?: (phase: number) => string | undefined;
  onPickCurve?: (indices: number[], presetId: string) => void;
};

function TimelineDock(props: TimelineDockProps) {
  const {
    panelId,
    controller,
    locale: localeProp = "ru",
    dockCorner: dockCornerProp = DEFAULT_DOCK_CORNER,
    showDockButton = true,
    layoutPanelId,
  } = props;
  const chromeId = layoutPanelId ?? panelId;
  const theme = usePanelTheme(chromeId ?? "__timeline__");
  const font = usePanelFont(chromeId ?? "__timeline__");
  const locale = useDockLocale(chromeId, localeProp);
  const dockCorner = useDockSlot(panelId, layoutPanelId, dockCornerProp);
  const open = usePlayerOpen(controller);
  const reduceMotion = usePrefersReducedMotion();
  const instant = isPanelInstant();
  const dockBtnRef = useRef<HTMLDivElement>(null);
  const [hydrated, setHydrated] = useState(false);
  const surfaceMounted = useDeferredMount(
    open,
    reduceMotion || instant,
    instant || reduceMotion ? 0 : PANEL_EXIT_MS,
  );
  useEffect(() => {
    setHydrated(true);
  }, []);
  if (!hydrated) return null;

  const dockBottom = dockCorner.startsWith("bottom");
  const dockRight = dockCorner.endsWith("right");
  const dockCenter = dockCorner.endsWith("center");

  return createPortal(
    <>
      {showDockButton ? (
        <div
          ref={dockBtnRef}
          data-settings-panel=""
          data-panel-theme={theme}
          data-panel-font={font}
          data-dock-bar=""
          className="fixed z-[100]"
          style={{
            left: dockRight ? undefined : dockCenter ? "50%" : DOCK_INSET,
            right: dockRight ? DOCK_INSET : undefined,
            top: dockBottom ? undefined : DOCK_INSET,
            bottom: dockBottom ? DOCK_INSET : undefined,
            transform: dockCenter ? "translateX(-50%)" : undefined,
          }}
        >
          <SettingsTimelineDockButton controller={controller} locale={locale} />
          <DockBarTips
            barRef={dockBtnRef}
            side={dockBottom ? "above" : "below"}
          />
        </div>
      ) : null}
      {surfaceMounted ? (
        <TimelineWindow
          open={open}
          reduceMotion={reduceMotion}
          theme={theme}
          font={font}
          locale={locale}
          segments={props.segments}
          total={props.total}
          totalAuto={props.totalAuto}
          min={props.min}
          step={props.step}
          onChange={props.onChange}
          defaults={props.defaults?.segments}
          controller={controller}
          label={props.label}
          targets={props.targetOptions}
          onTarget={props.onTargetChange}
        />
      ) : null}
    </>,
    document.body,
  );
}

function targetId(target: TimelineTarget) {
  return target.player.controller.id;
}

/** Several players, one dock: the active target's store is what the clips write. */
function TimelineTargets({
  targets,
  onActivate,
  panelId,
  locale: localeProp = "ru",
  ...shared
}: SettingsTimelineTargetsProps) {
  const locale = useDockLocale(shared.layoutPanelId ?? panelId, localeProp);
  const [activeId, setActiveId] = useState<string>(() => {
    const open = targets.find((target) => target.player.controller.getState().open);
    return targetId(open ?? targets[0]);
  });
  const active =
    targets.find((target) => targetId(target) === activeId) ?? targets[0];

  /** The scene opened another player (HUD, `?moment=`) — follow it. */
  useEffect(() => {
    const offs = targets.map((target) =>
      target.player.controller.subscribe((state) => {
        if (state.open) setActiveId(targetId(target));
      }),
    );
    return () => {
      for (const off of offs) off();
    };
  }, [targets]);

  if (!active) return null;

  function switchTo(id: string) {
    const next = targets.find((target) => targetId(target) === id);
    if (!next || next === active) return;
    const wasOpen = active.player.controller.getState().open;
    if (wasOpen) active.player.controller.setOpen(false);
    onActivate?.(id, targetId(active));
    setActiveId(id);
    if (wasOpen) next.player.controller.setOpen(true);
  }

  const props = timelinePropsFromPlayer(
    active.player,
    active.settings,
    locale,
    active.defaultSettings,
  );

  return (
    <TimelineDock
      key={targetId(active)}
      {...shared}
      {...props}
      panelId={panelId}
      locale={locale}
      onChange={(next) => {
        const patch = patchPlayerClips<any>(active.player, next, active.settings);
        if (!recordPanelChange(panelId, patch)) active.onSettingsChange(patch);
      }}
      targetOptions={targets.map((target) => ({
        id: targetId(target),
        label: tx(target.player.label, locale),
      }))}
      onTargetChange={switchTo}
    />
  );
}

/**
 * Bottom dock (Tools `07 Timeline`). Either one resolved player
 * (`timelinePropsFromPlayer` + `onChange`) or `targets` — several players,
 * each with its own store; the dock switches between them (F1).
 */
export function SettingsTimeline(props: SettingsTimelineProps) {
  const visible = useChromeVisible(props.enabled ?? true, props.hideBelow);
  if (!visible) return null;
  if (props.targets != null) return <TimelineTargets {...props} />;
  return <TimelineDock {...props} />;
}

/**
 * Wire a `PlayerSetting` to `SettingsTimeline`.
 * `total` is the **stored** `totalKey` (0 when Auto). The dock / HUD length is
 * `resolvePlayerTotal` — do not feed this `total` into WAAPI as duration.
 */
export function timelinePropsFromPlayer<TSettings>(
  player: PlayerSetting<TSettings>,
  settings: TSettings,
  locale: PanelLocale,
  defaultSettings?: TSettings,
): {
  label: string;
  total: number;
  totalLabel?: string;
  totalAuto?: boolean;
  segments: PlayerSegment[];
  min?: number;
  step?: number;
  unit?: string;
  controller: PlayerController;
  defaults?: {
    total: number;
    segments: PlayerSegment[];
  };
} {
  const segments = playerSegments(player, settings, locale);
  return {
    label: tx(player.label, locale),
    total: Number(settings[player.totalKey]),
    totalLabel:
      player.totalLabel != null ? tx(player.totalLabel, locale) : undefined,
    totalAuto: player.totalAuto,
    min: player.min,
    step: player.step,
    unit: player.unit,
    controller: player.controller,
    segments,
    defaults:
      defaultSettings == null
        ? undefined
        : {
            total: Number(defaultSettings[player.totalKey]),
            segments: playerSegments(player, defaultSettings, locale),
          },
  };
}

