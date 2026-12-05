"use client";

import { useEffect } from "react";
import { NewScene } from "./new-scene";
import { lintSettingsSchema, reportSettingsSchemaLint } from "./schema-lint";
import type { EasingTarget, PlayerSetting, SettingsGroup, SettingsPanelProps, SpringTarget } from "./types";
import { useChromeVisible } from "./use-chrome-visible";

const NO_PLAYERS: readonly PlayerSetting<never>[] = [];
const NO_EASING_TARGETS: readonly EasingTarget[] = [];
const DEFAULT_OPEN_SECTIONS = ["timings"];
const NO_SPRING_TARGETS: readonly SpringTarget[] = [];

export function SettingsPanel<TSettings>(props: SettingsPanelProps<TSettings>) {
  return (
    <SettingsPanelImpl
      key={props.layoutPanelId ?? props.panelId}
      {...props}
    />
  );
}

function SettingsPanelImpl<TSettings>({
  panelId,
  layoutPanelId,
  settings,
  defaultSettings,
  onSettingsChange,
  onReset,
  groups,
  players = NO_PLAYERS as readonly PlayerSetting<TSettings>[],
  defaultOpenSections = DEFAULT_OPEN_SECTIONS,
  easingTargets = NO_EASING_TARGETS,
  springTargets = NO_SPRING_TARGETS,
  curveSection,
  curveSectionTitle,
  curveSectionIcon,
  dockExtra,
  sceneIcon,
  enabled = true,
  hideBelow,
  hideShortcut = true,
}: SettingsPanelProps<TSettings>) {
  useEffect(() => {
    reportSettingsSchemaLint(
      panelId,
      lintSettingsSchema({
        groups,
        players,
        defaultSettings,
        defaultOpenSections,
        easingTargets,
        springTargets,
      }),
    );
  }, [
    panelId,
    groups,
    players,
    defaultSettings,
    defaultOpenSections,
    easingTargets,
    springTargets,
  ]);

  if (!useChromeVisible(enabled, hideBelow)) return null;

  return (
    <NewScene
      panelId={panelId}
      layoutPanelId={layoutPanelId ?? panelId}
      settings={settings as Record<string, unknown>}
      defaultSettings={defaultSettings as Record<string, unknown> | undefined}
      onSettingsChange={(patch) => onSettingsChange(patch as Partial<TSettings>)}
      onReset={onReset}
      groups={groups as readonly SettingsGroup<Record<string, unknown>>[]}
      easingTargets={easingTargets}
      springTargets={springTargets}
      curveSection={curveSection}
      curveSectionTitle={curveSectionTitle}
      curveSectionIcon={curveSectionIcon}
      dockExtra={dockExtra}
      sceneIcon={sceneIcon}
      hideShortcut={hideShortcut}
    />
  );
}
