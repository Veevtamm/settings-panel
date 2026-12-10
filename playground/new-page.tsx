import { useEffect, useMemo, useRef, useState } from "react";
import {
  layoutClips,
  parseSkipCells,
  sampleAxisX,
  SettingsPanel,
  SettingsTimeline,
  useLocalSettingsStore,
  usePanelTheme,
  waapiSpan,
  writePanelTheme,
} from "../src";
import { cubicBezierToCss } from "../src/lib/cubic-bezier";
import { staggerSpan } from "../src/lib/player-clips";
import { springCssTransition } from "../src/lib/spring";
import { TransitionPlayer } from "../src/lib/transition-player";
import type { AxisHandle, AxisPoint } from "../src/lib/axis-curve";
import {
  AxisWindow,
  IconPick,
  ORIENT_RATIO,
  hexAlpha,
  type Point,
} from "../src/settings-panel/kit-ui";
import { PageBar } from "./page-bar";
import { DEFAULTS, P, store, type PlaygroundSettings as S } from "./params";
import {
  EASING_TARGETS,
  MODULE_ROWS,
  PANEL_ID,
  SPRING_TARGETS,
  groupsFor,
} from "./schema";

export function NewPage() {
  const [settings, setSettings] = useLocalSettingsStore(store);
  const patch = (next: Partial<S>) =>
    setSettings((prev) => ({ ...prev, ...next }));
  const d = DEFAULTS;
  const theme = usePanelTheme(PANEL_ID);
  const [selectedPoint, setSelectedPoint] = useState(1);

  const cardRef = useRef<HTMLDivElement>(null);
  const barsRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const [player] = useState(
    () =>
      new TransitionPlayer({
        id: "reel",
        reduceMotion: () =>
          window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        build: () => {
          const s = settingsRef.current;
          const total = Math.max(1, s.reelTotalMs);
          const card = cardRef.current;
          const bars = [...(barsRef.current?.children ?? [])] as HTMLElement[];
          const [inClip, barsClip] = layoutClips([
            { duration: s.reelInMs, start: s.reelInStartMs },
            {
              duration: staggerSpan(s.reelBarsMs, {
                count: s.columns,
                step: s.reelBarsStepMs,
              }),
              start: s.reelBarsStartMs,
            },
          ]);
          if (!card || !inClip || !barsClip) {
            return { animations: [], totalMs: total };
          }
          return {
            totalMs: total,
            phases: [0, ...bars.map((_, index) => index + 1)],
            animations: [
              card.animate(
                [
                  { transform: "none" },
                  { transform: "translateY(-16px) scale(1.06)" },
                ],
                {
                  ...waapiSpan(inClip.start + s.cardLead, inClip.duration, total),
                  easing: cubicBezierToCss(
                    s.easings.card ?? { x1: 0.22, y1: 1, x2: 0.36, y2: 1 },
                  ),
                },
              ),
              ...bars.map((bar, index) =>
                bar.animate([{ transform: "scaleX(0.3)" }, { transform: "scaleX(1)" }], {
                  ...waapiSpan(
                    barsClip.start +
                      Math.min(index, Math.max(0, s.columns - 1)) *
                        s.reelBarsStepMs,
                    s.reelBarsMs,
                    total,
                  ),
                  easing: cubicBezierToCss(
                    s.easings.bars ?? { x1: 0.65, y1: 0, x2: 0.35, y2: 1 },
                  ),
                }),
              ),
            ],
          };
        },
      }),
  );

  useEffect(() => () => player.dispose(), [player]);
  useEffect(() => {
    player.rebuild();
    player.setOpen(false);
  }, [player]);

  const reel = useMemo(() => {
    const base = P.reel;
    return {
      ...base,
      phases: base.phases.map((phase) =>
        phase.stagger
          ? { ...phase, stagger: { ...phase.stagger, count: settings.columns } }
          : phase,
      ),
      controller: player,
    };
  }, [player, settings.columns]);

  const cardEase = settings.easings.card;
  const barsEase = settings.easings.bars;
  useEffect(() => {
    player.rebuild();
  }, [
    player,
    settings.reelTotalMs,
    settings.reelInMs,
    settings.reelInStartMs,
    settings.reelBarsMs,
    settings.reelBarsStartMs,
    settings.reelBarsStepMs,
    settings.columns,
    settings.cardLead,
    cardEase,
    barsEase,
  ]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [theme]);

  useEffect(() => {
    const root = document.body;
    root.style.fontFamily = "var(--sp-font-areal)";
    return () => {
      root.style.fontFamily = "";
    };
  }, []);

  const hover = settings.springs.hover ?? d.springs.hover;
  const hoverMotion = useMemo(
    () => springCssTransition(hover),
    [hover.stiffness, hover.damping, hover.mass],
  );
  const points: Point[] = settings.axisPoints.map(([x, y]) => ({ x, y }));
  const axisCorner =
    settings.axisHandles.length > 0 &&
    settings.axisHandles.every((handle) => {
      if (!handle) return false;
      return (
        handle[0] === 0 &&
        handle[1] === 0 &&
        (handle.length < 3 || (handle[2] === 0 && handle[3] === 0))
      );
    });

  const ratio = ORIENT_RATIO[settings.orient] ?? 1;
  const [ay, ax] = settings.anchor.includes(" ")
    ? settings.anchor.split(" ")
    : settings.anchor === "top" || settings.anchor === "bottom"
      ? [settings.anchor, "center"]
      : ["center", settings.anchor];
  const flex = (side: string | undefined) =>
    side === "top" || side === "left"
      ? "flex-start"
      : side === "bottom" || side === "right"
        ? "flex-end"
        : "center";

  const gaps = settings.barGaps
    .split(/[,;\s]+/)
    .map((part) => Number.parseInt(part, 10))
    .filter((part) => Number.isFinite(part));
  const gapAt = (index: number) => gaps[index] ?? gaps[gaps.length - 1] ?? 8;
  const skipped = parseSkipCells(settings.skipCells, MODULE_ROWS);
  const barPct = (index: number) => {
    const count = settings.columns;
    const t = count <= 1 ? 1 : index / (count - 1);
    const y = sampleAxisX(settings.axisPoints, settings.axisHandles, t);
    return Math.round(15 + Math.min(1, Math.max(0, y)) * 85);
  };

  function setAxisPoints(next: Point[]) {
    const axisPoints: AxisPoint[] = next.map((point) => [point.x, point.y]);
    const axisHandles: AxisHandle[] = axisPoints.map(
      (_, index) => settings.axisHandles[index] ?? null,
    );
    patch({ axisPoints, axisHandles });
  }

  const groups = useMemo(
    () => groupsFor({ showLayoutGrid: settings.showLayoutGrid }),
    [settings.showLayoutGrid],
  );

  return (
    <main
      data-new-ui=""
      className="relative min-h-dvh text-black"
      style={{
        background: hexAlpha(
          settings.backgroundColor,
          settings.backgroundOpacity,
        ),
        color: settings.textColor,
      }}
    >
      <PageBar
        trailing={
          <IconPick
            value={theme === "dark" ? "moon" : "sun"}
            onChange={(next) =>
              writePanelTheme(PANEL_ID, next === "moon" ? "dark" : "light")
            }
            options={[
              { id: "sun", icon: "sun" },
              { id: "moon", icon: "moon" },
            ]}
          />
        }
      />
      {settings.showLayoutGrid ? (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0"
          style={{
            backgroundImage: `linear-gradient(${settings.gridLineColor} 1px, transparent 1px), linear-gradient(90deg, ${settings.gridLineColor} 1px, transparent 1px)`,
            backgroundSize: "64px 64px",
            opacity: settings.gridOpacity / 100,
          }}
        />
      ) : null}
      <div
        className="flex min-h-dvh p-16"
        style={{ alignItems: flex(ay), justifyContent: flex(ax) }}
      >
        <div
          ref={cardRef}
          className="relative flex flex-col gap-3 transition-transform fine-hover:hover:scale-[1.04]"
          style={{
            width: settings.cardSize,
            minHeight: settings.cardSize * ratio,
            padding: `${settings.padY}px ${settings.padX}px`,
            borderRadius: settings.radius,
            background: settings.cardColor,
            opacity: settings.cardOpacity / 100,
            color: settings.textColor,
            textAlign: settings.align,
            boxShadow: settings.shadow
              ? "0 24px 60px rgba(0,0,0,0.35)"
              : "none",
            transitionDuration: `${hoverMotion.settleMs}ms`,
            transitionTimingFunction: hoverMotion.easing,
          }}
        >
          {settings.strokeWidth > 0 ? (
            <svg
              aria-hidden
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <rect
                x={settings.strokeWidth / 2}
                y={settings.strokeWidth / 2}
                width={`calc(100% - ${settings.strokeWidth}px)`}
                height={`calc(100% - ${settings.strokeWidth}px)`}
                fill="none"
                stroke={settings.strokeColor}
                strokeOpacity={settings.strokeOpacity / 100}
                strokeWidth={settings.strokeWidth}
                strokeLinejoin={
                  settings.strokeJoin === "bevel" ||
                  settings.strokeJoin === "round"
                    ? settings.strokeJoin
                    : "miter"
                }
                rx={Math.max(0, settings.radius - settings.strokeWidth / 2)}
              />
            </svg>
          ) : null}
          <h1
            className="leading-tight"
            style={{
              fontSize: settings.fontSize,
              fontWeight: Math.round((settings.wghtMin + settings.wghtMax) / 2),
              color: hexAlpha(settings.textColor, settings.textOpacity),
            }}
          >
            {settings.title}
          </h1>
          <div className="flex flex-col gap-3">
            <div
              ref={barsRef}
              className="flex flex-col"
              style={{
                alignItems:
                  settings.fit === "center"
                    ? "center"
                    : settings.fit === "right"
                      ? "flex-end"
                      : "flex-start",
              }}
            >
              {Array.from({ length: settings.columns }, (_, index) => (
                <span
                  key={index}
                  className="block bg-current opacity-30"
                  style={{
                    height: settings.barsBlocks
                      ? 16
                      : Math.max(2, Math.round(settings.fontSize / 12)),
                    width: settings.barsFill ? "100%" : `${barPct(index)}%`,
                    marginBottom:
                      index === settings.columns - 1 ? 0 : gapAt(index),
                    borderRadius:
                      settings.barCap === "sharp"
                        ? 0
                        : settings.barCap === "soft"
                          ? 2
                          : 999,
                    transformOrigin:
                      settings.order === "end"
                        ? "right"
                        : settings.order === "center"
                          ? "center"
                          : "left",
                  }}
                />
              ))}
            </div>
            <div
              className="grid gap-1"
              style={{
                gridTemplateColumns: `repeat(${settings.columns}, minmax(0, 1fr))`,
              }}
            >
              {Array.from(
                { length: MODULE_ROWS * settings.columns },
                (_, index) => {
                  const row = Math.floor(index / settings.columns);
                  const col = index % settings.columns;
                  const hole = skipped[row]?.includes(col);
                  return (
                    <span
                      key={index}
                      className="h-4 rounded-[3px]"
                      style={{
                        background: hole ? "transparent" : "currentColor",
                        opacity: hole ? 1 : 0.4,
                      }}
                    />
                  );
                },
              )}
            </div>
          </div>
        </div>
      </div>
      <SettingsPanel
        panelId={PANEL_ID}
        storageLabel="playground"
        settings={settings}
        defaultSettings={DEFAULTS}
        groups={groups}
        players={[reel]}
        defaultOpenSections={["stage", "card", "title", "bars"]}
        easingTargets={EASING_TARGETS}
        springTargets={SPRING_TARGETS}
        curveSection={
          <AxisWindow
            points={points}
            onPoints={setAxisPoints}
            handles={settings.axisHandles}
            onHandles={(axisHandles) => patch({ axisHandles })}
            selected={selectedPoint}
            onSelect={setSelectedPoint}
            style={axisCorner ? "corner" : "smooth"}
            onStyle={(style) =>
              patch({
                axisHandles: settings.axisPoints.map(() =>
                  style === "corner" ? [0, 0] : null,
                ),
              })
            }
          />
        }
        onSettingsChange={patch}
        onReset={() => setSettings(DEFAULTS)}
      />
      <SettingsTimeline
        panelId={PANEL_ID}
        showDockButton={false}
        targets={[
          {
            player: reel,
            settings,
            defaultSettings: DEFAULTS,
            onSettingsChange: patch,
            easingIds: ["card", "bars"],
          },
        ]}
      />
    </main>
  );
}
