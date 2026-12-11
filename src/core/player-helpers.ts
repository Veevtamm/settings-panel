import {
  captionsAtQ,
  layoutClips,
  momentMs,
  resolveTotal,
  staggerSpan,
  type ClipInput,
  type ClipStagger,
  type LaidClip,
} from "../lib/player-clips";
import { clampNumber } from "../lib/utils";
import { PANEL_COPY, tx, type PanelLocale } from "../settings-panel/locale";
import type { PlayerController, PlayerSetting } from "./schema-types";

export type SegmentStagger = ClipStagger & {
  stepMax: number;
  /** Child lane label without the number. */
  caption: string;
  /** Omit the child lanes. The bar still spans `count` steps. */
  lanes?: boolean;
};

export type PlayerSegment = {
  /** Stable id (phase setting key) — timeline row order. */
  id?: string;
  caption: string;
  kind: "phase" | "pause";
  /** Ceiling for one line (`value`), not for the staggered span. */
  max: number;
  /** Duration of the clip, or of one line when `stagger` is set. */
  value: number;
  start?: number;
  stagger?: SegmentStagger;
};

export type SegmentTimes = {
  caption?: string;
  value: number;
  start?: number;
  kind?: "phase" | "pause";
  stagger?: ClipStagger;
};

export type PlayerClipsChange = {
  /** Clip duration, or one line's duration for a staggered phase. */
  durations: number[];
  starts: (number | undefined)[];
  /** Timeline length — unchanged unless the total was extended or edited. */
  total: number;
  /** Stagger step per phase; `undefined` for plain phases. */
  steps?: (number | undefined)[];
};

export type TimelineTargetOption = {
  id: string;
  label: string;
};

export type PlayerTimelineTarget<TSettings = Record<string, unknown>> = {
  player: PlayerSetting<TSettings>;
  settings: TSettings;
  defaultSettings?: TSettings;
  onSettingsChange: (patch: Partial<TSettings>) => void;
};

export function snapStep(value: number, step: number): number {
  if (step <= 0) return value;
  return Number((Math.round(value / step) * step).toFixed(6));
}

export function inputsOf(segments: readonly SegmentTimes[]): ClipInput[] {
  return segments.map((segment) => {
    const duration = staggerSpan(segment.value, segment.stagger);
    return segment.start == null ? { duration } : { duration, start: segment.start };
  });
}

export function layoutOf(segments: readonly SegmentTimes[]): LaidClip[] {
  return layoutClips(inputsOf(segments));
}

/** Longest a phase clip may get: line `max` plus the stagger offsets. */
export function segmentSpanMax(segment: PlayerSegment): number {
  return staggerSpan(segment.max, segment.stagger);
}

/** Layout (spans) → stored values (line durations, starts, steps). `steps` overrides a phase's step. */
export function emitClips(
  layout: readonly { start: number; duration: number; packed: boolean }[],
  total: number,
  segments: readonly SegmentTimes[],
  steps?: readonly (number | undefined)[],
): PlayerClipsChange {
  const staggerAt = (i: number): ClipStagger | undefined => {
    const stagger = segments[i]?.stagger;
    if (stagger == null) return undefined;
    return { count: stagger.count, step: steps?.[i] ?? stagger.step };
  };
  return {
    durations: layout.map((clip, i) => {
      const stagger = staggerAt(i);
      return Math.max(0, clip.duration - staggerSpan(0, stagger));
    }),
    starts: layout.map((clip) => (clip.packed ? undefined : clip.start)),
    total,
    steps: segments.map((_, i) => staggerAt(i)?.step),
  };
}

function phaseStart<TSettings>(
  phase: {
    startKey?: keyof TSettings;
    startIndex?: number;
    startStepKey?: keyof TSettings;
    startPad?: number;
  },
  settings: TSettings,
): number | undefined {
  if (phase.startKey == null) return undefined;
  const base = Number(settings[phase.startKey]);
  if (phase.startPad != null) return base + phase.startPad;
  const index = phase.startIndex ?? 0;
  if (index <= 0 || phase.startStepKey == null) return base;
  return base + index * Number(settings[phase.startStepKey]);
}

/** One `PlayerSegment` per phase — timeline and HUD read the same shape. */
export function playerSegments<TSettings>(
  player: PlayerSetting<TSettings>,
  settings: TSettings,
  locale: PanelLocale,
): PlayerSegment[] {
  return player.phases.map((phase) => ({
    id: phase.startIndex ? `${String(phase.key)}:${phase.startIndex}` : String(phase.key),
    caption: tx(phase.caption, locale),
    kind: phase.kind,
    max: phase.max,
    value: Number(settings[phase.key]),
    start: phaseStart(phase, settings),
    stagger:
      phase.stagger == null
        ? undefined
        : {
            count: phase.stagger.count,
            step: Number(settings[phase.stagger.stepKey]),
            stepMax: phase.stagger.stepMax ?? phase.max,
            caption: tx(
              phase.stagger.caption ?? PANEL_COPY.staggerLine,
              locale,
            ),
            lanes: phase.stagger.lanes,
          },
  }));
}

/** `?moment=<player id>:<q>` — one entry per player, so a page may park several transitions at once. */
export const MOMENT_QUERY = "moment";

export function momentUrl(
  playerId: string,
  q: number,
  href = typeof window !== "undefined" ? window.location.href : "http://localhost/",
): string {
  const url = new URL(href);
  const others = url.searchParams
    .getAll(MOMENT_QUERY)
    .filter((entry) => !entry.startsWith(`${playerId}:`));
  url.searchParams.delete(MOMENT_QUERY);
  for (const entry of others) url.searchParams.append(MOMENT_QUERY, entry);
  url.searchParams.append(MOMENT_QUERY, `${playerId}:${q.toFixed(3)}`);
  return url.toString();
}

/** q parked in the URL for this player, or null. */
export function readMoment(
  playerId: string,
  search = typeof window !== "undefined" ? window.location.search : "",
): number | null {
  for (const entry of new URLSearchParams(search).getAll(MOMENT_QUERY)) {
    const [id, raw] = entry.split(":");
    if (id !== playerId) continue;
    const q = Number(raw);
    return Number.isFinite(q) ? clampNumber(q, 0, 1) : null;
  }
  return null;
}

/** `Reel · 651 ms — фаза 1` — HUD and copy share this line; URL is appended on copy. */
export function formatMoment(
  label: string,
  q: number,
  segments: readonly SegmentTimes[],
  total: number,
  unit = "ms",
): string {
  const names = captionsAtQ(
    layoutOf(segments),
    segments.map((segment) =>
      segment.kind === "pause" ? "" : (segment.caption ?? ""),
    ),
    q,
    total,
  );
  const at = momentMs(total, q);
  return names.length
    ? `${label} · ${at} ${unit} — ${names.join(" + ")}`
    : `${label} · ${at} ${unit}`;
}

export function momentCopyText(
  label: string,
  playerId: string,
  q: number,
  segments: readonly SegmentTimes[],
  total: number,
  unit = "ms",
): string {
  return `${formatMoment(label, q, segments, total, unit)}\n${momentUrl(playerId, q)}`;
}

/** Patch `totalKey` + phase keys from a timeline/player edit. */
export function patchPlayerClips<TSettings>(
  player: {
    totalKey: keyof TSettings;
    phases: readonly {
      key: keyof TSettings;
      startKey?: keyof TSettings;
      startIndex?: number;
      startStepKey?: keyof TSettings;
      startPad?: number;
      stagger?: { stepKey: keyof TSettings };
    }[];
  },
  next: PlayerClipsChange,
  settings?: TSettings,
): Partial<TSettings> {
  const starts = new Map<keyof TSettings, number>();
  const rows: [keyof TSettings, number][] = [];
  player.phases.forEach((phase, i) => {
    rows.push([phase.key, next.durations[i]]);
    if (i === 0) rows.push([player.totalKey, next.total]);
    const step = next.steps?.[i];
    if (phase.stagger != null && step != null) rows.push([phase.stagger.stepKey, step]);
    if (phase.startKey == null || next.starts[i] == null || !settings) return;
    const index = phase.startIndex ?? 0;
    const gap = phase.startStepKey != null ? Number(settings[phase.startStepKey]) : 0;
    const stored = Number(settings[phase.startKey]);
    const displayed = phase.startPad != null ? stored + phase.startPad : stored + index * gap;
    if (Math.abs(next.starts[i] - displayed) <= 0.5) return;
    if (phase.startPad != null && index > 0) return;
    if (index > 0 && phase.startStepKey != null) {
      rows.push([
        phase.startStepKey,
        Math.max(0, Math.round((next.starts[i] - stored) / index)),
      ]);
      return;
    }
    starts.set(phase.startKey, next.starts[i]);
  });
  for (const [key, value] of starts) rows.push([key, value]);
  return Object.fromEntries(rows) as Partial<TSettings>;
}

export function phaseTimes<TSettings>(
  player: {
    phases: readonly {
      key: keyof TSettings;
      startKey?: keyof TSettings;
      startIndex?: number;
      startStepKey?: keyof TSettings;
      startPad?: number;
      stagger?: { count: number; stepKey: keyof TSettings };
    }[];
  },
  settings: TSettings,
): SegmentTimes[] {
  return player.phases.map((phase) => ({
    value: Number(settings[phase.key]),
    start: phaseStart(phase, settings),
    stagger:
      phase.stagger == null
        ? undefined
        : {
            count: phase.stagger.count,
            step: Number(settings[phase.stagger.stepKey]),
          },
  }));
}

/** WAAPI / HUD length. When `totalAuto` and stored total ≤ 0, this is max(clip end). */
export function resolvePlayerTotal<TSettings>(
  player: {
    totalKey: keyof TSettings;
    phases: readonly {
      key: keyof TSettings;
      startKey?: keyof TSettings;
      stagger?: { count: number; stepKey: keyof TSettings };
    }[];
    min?: number;
    totalAuto?: boolean;
  },
  settings: TSettings,
): number {
  return resolveTotal(
    Number(settings[player.totalKey]),
    layoutOf(phaseTimes(player, settings)),
    player.min ?? 0,
    !!player.totalAuto,
  );
}

/**
 * Wire a `PlayerSetting` to `SettingsTimeline`.
 * `total` is the stored `totalKey` (0 when Auto). The HUD / WAAPI length is `resolvePlayerTotal`.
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
