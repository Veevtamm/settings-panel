"use client";

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { evalNumberExpression } from "../lib/eval-number-expression";
import { isTotalAuto, resolveTotal, TOTAL_AUTO } from "../lib/player-clips";
import { clampNumber, cn } from "../lib/utils";
import { bindPointerDrag } from "./chrome";
import { FloatingMenu, KitTheme, PanelIcon, Segment } from "./kit-chrome";
import { panelPopClassName, panelPopStyle } from "./motion-ui";
import { snapStep } from "./number";
import { emitClips, layoutOf, usePlayerState, type PlayerSegment } from "./player";
import type { PanelLocale } from "./locale";
import type { PlayerController } from "./types";

const SPEEDS = [
  { id: "1", label: "100%", speed: 1 },
  { id: "2", label: "50%", speed: 2 },
  { id: "4", label: "25%", speed: 4 },
] as const;

const STEPS = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000];

function tickStep(total: number) {
  const target = total / 40;
  return STEPS.find((step) => step >= target) ?? STEPS[STEPS.length - 1];
}

function fadeStops(edge: "left" | "right") {
  const width = 10;
  const steps = 8;
  return Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps;
    const rise = 1 - (1 - t) ** 3;
    const alpha = edge === "left" ? rise : 1 - rise;
    const at = edge === "left" ? `${t * width}px` : `calc(100% - ${(1 - t) * width}px)`;
    return `rgb(0 0 0 / ${alpha.toFixed(3)}) ${at}`;
  }).join(", ");
}

function edgeFade(left: boolean, right: boolean): { maskImage: string; WebkitMaskImage: string } | undefined {
  if (!left && !right) return undefined;
  const mask = left && right
    ? `linear-gradient(to right, ${fadeStops("left")}, #000 10px, #000 calc(100% - 10px), ${fadeStops("right")})`
    : left
      ? `linear-gradient(to right, ${fadeStops("left")}, #000)`
      : `linear-gradient(to right, #000 0, #000 calc(100% - 10px), ${fadeStops("right")})`;
  return { maskImage: mask, WebkitMaskImage: mask };
}

function stackRows(layout: readonly { start: number; end: number }[]) {
  const ends: number[] = [];
  const row = new Map<number, number>();
  const order = layout
    .map((_, index) => index)
    .sort((a, b) => layout[a].start - layout[b].start || layout[a].end - layout[b].end);
  for (const index of order) {
    const clip = layout[index];
    let lane = ends.findIndex((end) => end <= clip.start + 0.5);
    if (lane < 0) {
      lane = ends.length;
      ends.push(clip.end);
    } else ends[lane] = clip.end;
    row.set(index, lane);
  }
  return { row, count: Math.max(ends.length, 1) };
}

const LABEL_STEPS = [100, 200, 500, 1000, 2000, 5000];

function labelStep(span: number) {
  const target = span / 6;
  return LABEL_STEPS.find((step) => step >= target) ?? LABEL_STEPS[LABEL_STEPS.length - 1];
}

function labelText(ms: number, step: number) {
  if (step >= 1000) return `00:${String(Math.round(ms / 1000)).padStart(2, "0")}`;
  const places = step < 100 ? 2 : 1;
  return (ms / 1000).toFixed(places);
}

function IconButton({
  label,
  pressed,
  filled,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  filled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "flex size-8 items-center justify-center rounded-lg transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
        filled ? "border border-black bg-black text-white" : "border border-black text-black fine-hover:hover:bg-black fine-hover:hover:text-white",
      )}
    >
      {children}
    </button>
  );
}

export function TimelineWindow({
  open,
  reduceMotion,
  theme,
  font,
  locale,
  segments,
  total,
  totalAuto = false,
  min = 10,
  step = 10,
  onChange,
  defaults,
  controller,
  label,
  targets,
  onTarget,
  frame = false,
}: {
  open: boolean;
  reduceMotion: boolean;
  theme: string;
  font: string;
  locale: PanelLocale;
  segments: readonly PlayerSegment[];
  total: number;
  totalAuto?: boolean;
  min?: number;
  step?: number;
  onChange?: (next: ReturnType<typeof emitClips>) => void;
  defaults?: readonly { value: number; start?: number; stagger?: { count: number; step: number } }[];
  controller: PlayerController;
  label: string;
  targets?: readonly { id: string; label: string }[];
  onTarget?: (id: string) => void;
  /** Sits in a kit frame instead of the viewport. */
  frame?: boolean;
}) {
  const state = usePlayerState(controller);
  const layout = layoutOf(segments);
  const scale = Math.max(resolveTotal(total, layout, min, totalAuto), 1);
  const laneRows = new Map<number, number>();
  for (let index = 0; index < layout.length; index += 1) {
    const segment = segments[index];
    const clip = layout[index];
    if (!segment || !clip || segment.kind === "pause" || clip.duration <= 0) continue;
    laneRows.set(index, laneRows.size);
  }
  const stacked = stackRows(
    layout.map((clip, index) => {
      const segment = segments[index];
      if (!segment || segment.kind === "pause" || clip.duration <= 0) return { start: clip.start, end: clip.start };
      return clip;
    }),
  );
  const rowTop = (index: number) => 26 + ((lanes ? laneRows.get(index) : stacked.row.get(index)) ?? 0) * 24;
  const settle = reduceMotion
    ? undefined
    : "transition-[height] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none";
  const loop = useRef(false);
  const playing = useRef(state.playing);
  const plate = useRef<HTMLDivElement>(null);
  const [lanes, setLanes] = useState(false);
  const rowCount = lanes ? Math.max(laneRows.size, 1) : stacked.count;
  const plateHeight = rowCount <= 1 ? 46 : 22 + rowCount * 24;
  const [view, setView] = useState<{ start: number; end: number } | null>(null);
  const viewStart = view?.start ?? 0;
  const viewEnd = view?.end ?? scale;
  const span = Math.max(viewEnd - viewStart, 1);
  const [dragging, setDragging] = useState<number | null>(null);
  const [durationDraft, setDurationDraft] = useState<{ index: number; text: string } | null>(null);
  const skipDurationCommit = useRef(false);
  const copy =
    locale === "en"
      ? { play: "Play", pause: "Pause", replay: "Replay", loop: "Loop", speed: "Speed", track: "Timeline", lanes: "Rows" }
      : { play: "Пуск", pause: "Пауза", replay: "Сначала", loop: "Петля", speed: "Скорость", track: "Таймлайн", lanes: "Ряды" };

  useEffect(() => {
    const was = playing.current;
    playing.current = state.playing;
    if (loop.current && was && !state.playing && state.q >= 0.999) {
      controller.seek(0);
      controller.play(1);
    }
  }, [controller, state.playing, state.q]);

  const mark = tickStep(span);
  const tickCount = Math.ceil(span / mark);
  const now = Math.round(state.q * scale);
  const head = useRef<HTMLButtonElement>(null);
  const [headW, setHeadW] = useState(28);
  const dragKind = useRef<{ kind: "body" | "in" | "out" | "head"; index: number; grab: number } | null>(null);
  const dragStop = useRef<(() => void) | null>(null);
  const moveDrag = useRef<(event: PointerEvent) => void>(() => {});
  const baseLayout = defaults ? layoutOf(defaults) : undefined;
  const storedTotal = totalAuto && isTotalAuto(total) ? TOTAL_AUTO : total;

  useLayoutEffect(() => {
    const width = head.current?.offsetWidth ?? 0;
    if (width > 0 && width !== headW) setHeadW(width);
  }, [headW, now]);

  const wheel = useRef<(event: WheelEvent) => void>(() => {});
  wheel.current = (event) => {
    event.preventDefault();
    const rect = plate.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pointer = msAt(event.clientX);
    const unit = event.deltaMode === 1 ? 16 : 1;
    const deltaX = event.deltaX * unit;
    const deltaY = event.deltaY * unit;
    if (event.shiftKey || Math.abs(deltaX) > Math.abs(deltaY)) {
      const amount = ((event.shiftKey ? deltaY || deltaX : deltaX) / rect.width) * span;
      const maxStart = Math.max(0, scale - span);
      const start = clampNumber(viewStart + amount, 0, maxStart);
      const end = start + span;
      setView(start <= 0.5 && end >= scale - 0.5 ? null : { start, end });
      return;
    }
    const delta = deltaY;
    const nextSpan = clampNumber(span * Math.exp(delta * 0.0015), Math.min(200, scale), scale);
    let start = pointer - (pointer - viewStart) * (nextSpan / span);
    let end = start + nextSpan;
    if (end > scale) {
      start -= end - scale;
      end = scale;
    }
    if (start < 0) {
      end = Math.min(scale, end - start);
      start = 0;
    }
    setView(start <= 0.5 && end >= scale - 0.5 ? null : { start, end });
  };
  useEffect(() => {
    const node = plate.current;
    if (!node) return;
    const handle = (event: WheelEvent) => wheel.current(event);
    node.addEventListener("wheel", handle, { passive: false });
    return () => node.removeEventListener("wheel", handle);
  }, []);

  function ratioAt(clientX: number) {
    const rect = plate.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return clampNumber((clientX - rect.left) / rect.width, 0, 1);
  }

  function msAt(clientX: number, start = viewStart, end = viewEnd) {
    return start + ratioAt(clientX) * Math.max(end - start, 1);
  }

  function seekAt(event: ReactPointerEvent<HTMLDivElement>) {
    const rect = plate.current?.getBoundingClientRect();
    if (!rect || event.clientY - rect.top < 22) return;
    const target = event.target as HTMLElement;
    if (target.closest("button, input, .group\\/clip")) return;
    controller.seek(clampNumber(msAt(event.clientX) / scale, 0, 1));
  }

  function place(ms: number, start = viewStart, end = viewEnd) {
    return `${((ms - start) / Math.max(end - start, 1)) * 100}%`;
  }

  function commitDuration(index: number, start: number, current: number, raw: string) {
    setDurationDraft(null);
    const result = evalNumberExpression(raw, current);
    if (result === null) return;
    const floor = Math.max(min, 1);
    const next = Math.max(floor, snapStep(result, step));
    if (Math.abs(next - current) < 0.5) return;
    writeClip(index, start, next, start + next);
  }

  function writeClip(index: number, start: number, duration: number, ceiling = scale) {
    if (!onChange) return;
    const floor = Math.max(min, 1);
    const limit = Math.max(scale, ceiling, start + duration, 1);
    const nextStart = clampNumber(snapStep(start, step), 0, Math.max(0, limit - floor));
    const nextDur = clampNumber(snapStep(duration, step), floor, Math.max(floor, limit - nextStart));
    const end = nextStart + nextDur;
    const nextTotal = Math.max(end, ceiling) > scale + 0.5 ? snapStep(Math.max(end, ceiling), step) : storedTotal;
    onChange(
      emitClips(
        layout.map((clip, at) =>
          at === index
            ? { ...clip, packed: false, start: nextStart, duration: nextDur, end }
            : clip,
        ),
        nextTotal,
        segments,
      ),
    );
  }

  function snapEdge(time: number, index: number, snapping: boolean) {
    const plain = snapStep(time, step);
    if (!snapping) return plain;
    const rect = plate.current?.getBoundingClientRect();
    const threshold = rect && rect.width > 0 ? (8 / rect.width) * span : step;
    const edges = [0, scale, controller.getState().q * scale];
    layout.forEach((clip, at) => {
      if (at !== index) edges.push(clip.start, clip.end);
    });
    let best = plain;
    let dist = threshold + 1;
    for (const edge of edges) {
      const gap = Math.abs(edge - plain);
      if (gap < dist) {
        dist = gap;
        best = edge;
      }
    }
    return dist <= threshold ? best : plain;
  }

  function slide(clientX: number, grow: boolean) {
    const rect = plate.current?.getBoundingClientRect();
    let start = viewStart;
    let end = viewEnd;
    const windowSpan = Math.max(end - start, 1);
    if (rect && grow) {
      const edge = 32;
      const right = clientX - (rect.right - edge);
      const left = rect.left + edge - clientX;
      const push = right > 0 ? right / edge : left > 0 ? -(left / edge) : 0;
      if (push !== 0) {
        const delta = push * windowSpan * 0.04;
        start = Math.max(0, start + delta);
        end = start + windowSpan;
        if (end > scale) end = snapStep(Math.max(end, scale + step), step);
        start = Math.max(0, end - windowSpan);
        setView({ start, end });
      }
    }
    return { start, end, time: msAt(clientX, start, end) };
  }

  moveDrag.current = (event) => {
    const current = dragKind.current;
    if (!current) return;
    const clip = layout[current.index];
    const snapping = event.metaKey || event.ctrlKey;
    if (current.kind === "head" || !clip) {
      controller.seek(clampNumber(msAt(event.clientX) / scale, 0, 1));
      return;
    }
    const { end: ceiling, time } = slide(event.clientX, true);
    if (current.kind === "body") {
      const raw = time - current.grab;
      const byStart = snapEdge(raw, current.index, snapping);
      const byEnd = snapEdge(raw + clip.duration, current.index, snapping) - clip.duration;
      const start =
        !snapping || Math.abs(byStart - raw) <= Math.abs(byEnd - raw) ? byStart : byEnd;
      writeClip(current.index, start, clip.duration, ceiling);
      return;
    }
    if (current.kind === "in") {
      const start = snapEdge(time, current.index, snapping);
      writeClip(current.index, start, clip.end - start, ceiling);
      return;
    }
    const end = snapEdge(time, current.index, snapping);
    writeClip(current.index, clip.start, end - clip.start, ceiling);
  };

  function beginDrag(
    kind: "body" | "in" | "out" | "head",
    index: number,
    event: ReactPointerEvent<HTMLElement>,
    grab = 0,
  ) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    dragKind.current = { kind, index, grab };
    setDragging(kind === "head" ? null : index);
    dragStop.current?.();
    dragStop.current = bindPointerDrag(event.pointerId, {
      onMove: (pointer) => moveDrag.current(pointer),
      onEnd: () => {
        dragKind.current = null;
        dragStop.current = null;
        setDragging(null);
      },
    });
  }

  const playX = (state.q * scale - viewStart) / span;
  const headHalf = headW / 2 / Math.max(plate.current?.offsetWidth ?? 0, 1);
  const atHeadStart = playX <= headHalf;
  const atHeadEnd = playX >= 1 - headHalf;

  const surface = (
    <div
      data-settings-panel=""
      data-settings-timeline=""
      data-new-ui=""
      data-panel-theme={theme}
      data-panel-font={font}
      role="region"
      aria-label={copy.track}
      aria-hidden={frame ? undefined : !open}
      inert={frame || open ? undefined : true}
      className={cn(
        frame
          ? "relative w-[min(992px,calc(100vw-64px))]"
          : cn(
              "fixed bottom-4 left-1/2 z-[100] w-[min(992px,calc(100vw-32px))] -translate-x-1/2",
              !open && "pointer-events-none",
            ),
      )}
    >
      <div
        data-chrome=""
        className={cn(
          "rounded-2xl bg-white p-2 font-sans text-black",
          frame ? undefined : panelPopClassName({ open, fromBottom: true, skip: reduceMotion }),
        )}
        style={frame ? undefined : panelPopStyle({ open, skip: reduceMotion })}
      >
      <div className="flex h-8 items-center justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <TimelinePick
            label={copy.track}
            value={controller.id}
            options={targets?.length ? targets : [{ id: controller.id, label }]}
            onChange={(id) => onTarget?.(id)}
          />
        </div>
        <div className="flex items-center gap-1">
          <IconButton
            label={state.playing ? copy.pause : copy.play}
            onClick={() => (state.playing ? controller.pause() : controller.play(1))}
          >
            <PanelIcon name={state.playing ? "pause" : "play"} className="size-5" />
          </IconButton>
          <IconButton
            label={copy.replay}
            onClick={() => {
              controller.seek(0);
              controller.play(1);
            }}
          >
            <PanelIcon name="rotate-ccw" className="size-5" />
          </IconButton>
          <span className="inline-flex font-mono">
            <Segment
              surface="paper"
              size="lg"
              value={state.speed === 2 ? "2" : state.speed === 4 ? "4" : "1"}
              options={SPEEDS.map((item) => ({ id: item.id, label: item.label }))}
              onChange={(id) => controller.setSpeed(Number(id))}
            />
          </span>
          <LoopButton
            label={copy.loop}
            onToggle={(on) => {
              loop.current = on;
            }}
          />
          <IconButton label={copy.lanes} pressed={lanes} filled={lanes} onClick={() => setLanes((value) => !value)}>
            <PanelIcon name={lanes ? "rows-3" : "gallery-horizontal"} className="size-5" />
          </IconButton>
        </div>
      </div>
      <div className="mt-1 rounded-lg bg-black p-1 pt-1.5">
      <div className="contents">
      <div
        ref={plate}
        className={cn("relative", settle)}
        style={{ height: plateHeight }}
        onPointerDown={seekAt}
        onDoubleClick={(event) => {
          const rect = plate.current?.getBoundingClientRect();
          if (!rect || event.clientY - rect.top >= 22) return;
          const target = event.target as HTMLElement;
          if (target.closest("button, input")) return;
          setView(null);
        }}
      >
        <div
          className="absolute inset-0 overflow-hidden"
          style={edgeFade(viewStart > 1, viewEnd < scale - 1)}
        >
        {Array.from({ length: tickCount + 2 }, (_, index) => {
          const ms = Math.floor(viewStart / mark) * mark + index * mark;
          if (ms < viewStart - mark || ms > viewEnd + mark) return null;
          const major = ms % 1000 === 0;
          const mid = !major && ms % 500 === 0;
          return (
            <span
              key={ms}
              aria-hidden
              className={cn(
                "absolute w-px",
                major ? "bg-white" : mid ? "bg-white/75" : "bg-white/50",
              )}
              style={{
                left: place(ms),
                top: major ? 14 : mid ? 16 : 17,
                height: major ? 8 : mid ? 6 : 5,
              }}
            />
          );
        })}
        {Array.from({ length: Math.ceil(viewEnd / labelStep(span)) - Math.floor(viewStart / labelStep(span)) + 1 }, (_, index) => {
          const step = labelStep(span);
          const ms = (Math.floor(viewStart / step) + index) * step;
          const x = (ms - viewStart) / span;
          if (x < -0.02 || x > 1.02) return null;
          const atStart = x < 0.03;
          const atEnd = x > 0.97;
          return (
            <span
              key={ms}
              className={cn(
                "absolute top-0 font-mono text-[11px] leading-3 text-white/75",
                atStart ? "left-0" : atEnd ? "right-0" : "-translate-x-1/2",
              )}
              style={atStart || atEnd ? undefined : { left: place(ms) }}
            >
              {labelText(ms, step)}
            </span>
          );
        })}
        {layout.map((clip, index) => {
          const segment = segments[index];
          const base = baseLayout?.[index];
          if (!segment || !base || segment.kind === "pause") return null;
          const moved =
            Math.abs(base.start - clip.start) > 0.5 || Math.abs(base.duration - clip.duration) > 0.5;
          if (!moved || base.duration <= 0) return null;
          return (
            <button
              key={`ghost-${segment.id ?? index}`}
              type="button"
              aria-label={locale === "en" ? "Move the clip back" : "Вернуть клип"}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                if (!onChange) return;
                onChange(
                  emitClips(
                    layout.map((item, at) => (at === index ? base : item)),
                    storedTotal,
                    segments,
                  ),
                );
              }}
              className={cn(
                "absolute z-0 h-5 appearance-none rounded border border-dashed border-white bg-transparent p-0",
                reduceMotion ? undefined : "transition-[top,left,width] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
              )}
              style={{
                top: rowTop(index),
                left: place(base.start),
                width: `${(base.duration / span) * 100}%`,
              }}
            />
          );
        })}
        {layout.map((clip, index) => {
          const segment = segments[index];
          if (!segment || segment.kind === "pause" || clip.duration <= 0) return null;
          const played = Math.min(clip.duration, Math.max(0, state.q * scale - clip.start));
          const base = baseLayout?.[index];
          const moved =
            base != null &&
            (Math.abs(base.start - clip.start) > 0.5 || Math.abs(base.duration - clip.duration) > 0.5);
          return (
            <div
              key={segment.id ?? index}
              className={cn(
                "group/clip absolute z-10 flex h-5 cursor-grab touch-none items-center justify-between gap-1 overflow-hidden rounded bg-black pr-2 active:cursor-grabbing",
                moved ? "pl-1.5" : "pl-2",
                dragging === index ? "z-20" : undefined,
                reduceMotion || dragging === index
                  ? undefined
                  : "transition-[top,left,width] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
              )}
              style={{
                top: rowTop(index),
                left: place(clip.start),
                width: `${(clip.duration / span) * 100}%`,
              }}
              onPointerDown={(event) => beginDrag("body", index, event, msAt(event.clientX) - clip.start)}
            >
              <span aria-hidden className="pointer-events-none absolute inset-0 bg-white/30" />
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 left-0 bg-white"
                style={{ width: `${(played / clip.duration) * 100}%` }}
              />
              {(["in", "out"] as const).map((edge) => (
                <button
                  key={edge}
                  type="button"
                  aria-label={edge === "in" ? `${segment.caption} start` : `${segment.caption} end`}
                  className={cn(
                    "absolute inset-y-0 z-10 w-2.5 !cursor-col-resize touch-none border-0 bg-transparent p-0",
                    edge === "in" ? "left-0" : "right-0",
                  )}
                  onPointerDown={(event) => beginDrag(edge, index, event)}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "absolute top-1/2 block h-[14px] w-0.5 -translate-y-1/2 rounded-[1px] bg-[color:var(--sp-knob-off)] opacity-0 group-hover/clip:opacity-100",
                      edge === "in" ? "left-0.5" : "right-0.5",
                    )}
                  />
                </button>
              ))}
              <span className="relative z-10 flex min-w-0 items-center">
                {moved ? (
                  <button
                    type="button"
                    aria-label={locale === "en" ? `Reset ${segment.caption}` : `Вернуть ${segment.caption}`}
                    className="mr-1 flex size-1 shrink-0 items-center justify-center"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (!onChange || !base) return;
                      onChange(
                        emitClips(
                          layout.map((item, at) => (at === index ? base : item)),
                          storedTotal,
                          segments,
                        ),
                      );
                    }}
                  >
                    <i className={`block size-1 rounded-full ${played > 0 ? "bg-black" : "bg-white"}`} />
                  </button>
                ) : null}
                <span className={`truncate text-[11px] leading-3 ${played > 0 ? "text-black" : "text-white"}`}>
                  {segment.caption}
                </span>
              </span>
              <input
                type="text"
                inputMode="decimal"
                spellCheck={false}
                autoComplete="off"
                aria-label={locale === "en" ? `${segment.caption} duration` : `Длительность ${segment.caption}`}
                value={durationDraft?.index === index ? durationDraft.text : String(Math.round(clip.duration))}
                onPointerDown={(event) => event.stopPropagation()}
                onChange={(event) => setDurationDraft({ index, text: event.target.value })}
                onFocus={(event) => event.currentTarget.select()}
                onBlur={(event) => {
                  if (skipDurationCommit.current) {
                    skipDurationCommit.current = false;
                    setDurationDraft(null);
                    return;
                  }
                  commitDuration(index, clip.start, clip.duration, event.currentTarget.value);
                }}
                onKeyDown={(event) => {
                  event.stopPropagation();
                  if (event.key === "Enter") event.currentTarget.blur();
                  else if (event.key === "Escape") {
                    skipDurationCommit.current = true;
                    setDurationDraft(null);
                    event.currentTarget.blur();
                  } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                    event.preventDefault();
                    const times = event.shiftKey ? 10 : 1;
                    const delta = (event.key === "ArrowUp" ? step : -step) * times;
                    setDurationDraft(null);
                    writeClip(index, clip.start, clip.duration + delta);
                  }
                }}
                style={{
                  width: `${Math.max(3, (durationDraft?.index === index ? durationDraft.text : String(Math.round(clip.duration))).length)}ch`,
                }}
                className={cn(
                  "relative z-10 shrink-0 cursor-text bg-transparent text-right font-mono text-[11px] leading-3 outline-none",
                  played >= clip.duration ? "text-black/50 caret-black" : "text-white caret-white",
                )}
              />
            </div>
          );
        })}
        <span
          aria-hidden
          className={cn("pointer-events-none absolute top-0 w-px bg-white", settle)}
          style={{
            left: atHeadEnd ? "calc(100% - 1px)" : `${playX * 100}%`,
            height: plateHeight,
          }}
        />
        </div>
        <button
          ref={head}
          type="button"
          aria-label={locale === "en" ? "Drag the playhead" : "Тянуть плейхед"}
          className="absolute -top-0.5 z-10 flex h-4 cursor-grab touch-none items-center rounded bg-white px-1 font-mono text-[11px] leading-3 text-black active:cursor-grabbing"
          style={
            atHeadEnd
              ? { right: 0 }
              : { left: atHeadStart ? 0 : `calc(${playX * 100}% - ${headW / 2}px)` }
          }
          onPointerDown={(event) => beginDrag("head", 0, event)}
        >
          {now}
        </button>
      </div>
      </div>
      </div>
      </div>
    </div>
  );

  return frame ? surface : <KitTheme theme={theme === "dark" ? "dark" : "light"}>{surface}</KitTheme>;
}

function TimelinePick({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly { id: string; label: string }[];
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const current = options.find((option) => option.id === value)?.label ?? label;

  return (
    <div className="relative min-w-0">
      <button
        ref={anchor}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="group/pick flex h-8 w-[296px] items-center justify-between gap-2 rounded-lg bg-black px-1 text-[14px] leading-none text-white"
      >
        <span className="truncate py-0.5 leading-4 decoration-1 underline-offset-[3px] fine-hover:group-hover/pick:underline">{label}</span>
        <span className="flex min-w-0 items-center gap-1">
          <span className="truncate">{current}</span>
          <PanelIcon name="chevrons-up-down" className="size-5 shrink-0" />
        </span>
      </button>
      <FloatingMenu open={open} anchor={anchor} onClose={() => setOpen(false)}>
        <div
          role="listbox"
          className="flex flex-col bg-black p-1 text-[14px] leading-none text-white"
        >
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              role="option"
              aria-selected={option.id === value}
              onClick={() => {
                onChange(option.id);
                setOpen(false);
              }}
              className="flex h-6 items-center gap-1 rounded px-0.5 text-left fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"
            >
              <PanelIcon name="check" className={`size-4 ${option.id === value ? "" : "opacity-0"}`} />
              <span className="truncate">{option.label}</span>
            </button>
          ))}
        </div>
      </FloatingMenu>
    </div>
  );
}

function LoopButton({ label, onToggle }: { label: string; onToggle: (on: boolean) => void }) {
  const [on, setOn] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      onClick={() => {
        const next = !on;
        setOn(next);
        onToggle(next);
      }}
      className={cn(
        "flex size-8 items-center justify-center rounded-lg border border-black transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
        on ? "bg-black text-white" : "text-black fine-hover:hover:bg-black fine-hover:hover:text-white",
      )}
    >
      <PanelIcon name="repeat" className="size-5" />
    </button>
  );
}
