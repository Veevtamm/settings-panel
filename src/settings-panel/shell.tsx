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
  storageLabel,
  settings,
  defaultSettings,
  onSettingsChange,
  onReset,
  groups,
  players = NO_PLAYERS as readonly PlayerSetting<TSettings>[],
  defaultOpenSections = DEFAULT_OPEN_SECTIONS,
  easingTargets = NO_EASING_TARGETS,
  springTargets = NO_SPRING_TARGETS,
  easingPresetExtras,
  curveSection,
  curveSectionTitle,
  curveSectionIcon,
  dockExtra,
  sceneIcon,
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
  enabled = true,
  hideBelow,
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
      storageLabel={storageLabel}
      settings={settings as Record<string, unknown>}
      defaultSettings={defaultSettings as Record<string, unknown> | undefined}
      onSettingsChange={(patch) => onSettingsChange(patch as Partial<TSettings>)}
      onReset={onReset}
      groups={groups as readonly SettingsGroup<Record<string, unknown>>[]}
      players={players as readonly PlayerSetting<Record<string, unknown>>[]}
      defaultOpenSections={defaultOpenSections}
      easingTargets={easingTargets}
      springTargets={springTargets}
      easingPresetExtras={easingPresetExtras}
      curveSection={curveSection}
      curveSectionTitle={curveSectionTitle}
      curveSectionIcon={curveSectionIcon}
      dockExtra={dockExtra}
      sceneIcon={sceneIcon}
      sceneLabel={sceneLabel}
      defaultDockCorner={defaultDockCorner}
      valueReset={valueReset}
      chromeLayoutRow={chromeLayoutRow}
      versionRow={versionRow}
      dockSearch={dockSearch}
      hideDock={hideDock}
      shortcut={shortcut}
      hideShortcut={hideShortcut}
      undoShortcut={undoShortcut}
    />
  );
}
