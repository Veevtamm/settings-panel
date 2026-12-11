<script lang="ts">
  import {
    DOCK_INSET,
    EASE_OUT,
    PANEL_DOCK_GAP,
    PANEL_ENTER_MS,
    PANEL_EXIT_MS,
    TOTAL_AUTO,
    bindPointerDrag,
    clampNumber,
    emitClips,
    evalNumberExpression,
    getPrefersReducedMotion,
    isTotalAuto,
    layoutOf,
    lockPanelTextSelect,
    resolveTotal,
    snapStep,
    subscribeReducedMotion,
    type ClipStagger,
    type DockCorner,
    type PanelLocale,
    type PanelTheme,
    type PlayerClipsChange,
    type PlayerController,
    type PlayerSegment,
    type PlayerState,
    type TimelineTargetOption,
  } from "../../core";
  import FloatingMenu from "../kit/FloatingMenu.svelte";
  import PanelIcon from "../kit/PanelIcon.svelte";
  import Segment from "../kit/Segment.svelte";

  const SPEEDS = [
    { value: "1", label: "100%" },
    { value: "2", label: "50%" },
    { value: "4", label: "25%" },
  ] as const;

  const MS_TICK_STEPS = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000] as const;
  const VH_TICK_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500] as const;
  const MS_LABEL_STEPS = [100, 200, 500, 1000, 2000, 5000] as const;
  const VH_LABEL_STEPS = [10, 20, 50, 100, 200, 500] as const;

  const DOCK_BAR_CLEARANCE = DOCK_INSET + 36 + PANEL_DOCK_GAP;
  const TIMELINE_SNAP_PX = 24;

  const INITIAL_PLAYER_STATE: PlayerState = {
    q: 0,
    playing: false,
    direction: 1,
    speed: 1,
    scrollView: false,
    open: false,
    pins: [],
    solo: null,
  };

  interface DefaultSegment {
    value: number;
    start?: number;
    stagger?: ClipStagger;
  }

  interface Props {
    open?: boolean;
    theme?: PanelTheme;
    locale?: PanelLocale;
    segments: readonly PlayerSegment[];
    total: number;
    totalAuto?: boolean;
    min?: number;
    step?: number;
    unit?: string;
    onChange?: (next: PlayerClipsChange) => void;
    defaults?: readonly DefaultSegment[];
    controller: PlayerController;
    label: string;
    targets?: readonly TimelineTargetOption[];
    onTarget?: (id: string) => void;
    /** Sits inline in a kit frame instead of fixed at the viewport bottom. */
    frame?: boolean;
    /** Positions relative to the nearest positioned container instead of the viewport. */
    contained?: boolean;
    dockCorner?: DockCorner;
    timelineTop?: number | null;
    onTimelineTopChange?: (top: number | null) => void;
    class?: string;
  }

  let {
    open = true,
    theme,
    locale = "ru",
    segments,
    total,
    totalAuto = false,
    min = 10,
    step = 10,
    unit = "ms",
    onChange,
    defaults,
    controller,
    label,
    targets,
    onTarget,
    frame = false,
    contained = false,
    dockCorner,
    timelineTop,
    onTimelineTopChange,
    class: className = "",
  }: Props = $props();

  let reduce = $state(getPrefersReducedMotion());
  let playerState = $state<PlayerState>(INITIAL_PLAYER_STATE);
  let lanes = $state(false);
  let loop = $state(false);
  let view = $state<{ start: number; end: number } | null>(null);
  let dragging = $state<number | null>(null);
  let durationDraft = $state<{ index: number; text: string } | null>(null);
  let headW = $state(28);
  let plateWidth = $state(0);
  let targetMenuOpen = $state(false);

  let mounted = $state(false);
  let shown = $state(false);

  let rootEl = $state<HTMLDivElement | null>(null);
  let plateEl = $state<HTMLDivElement | null>(null);
  let headEl = $state<HTMLButtonElement | null>(null);
  let targetAnchorEl = $state<HTMLButtonElement | null>(null);

  let dragTop = $state<number | null>(null);
  let uncontrolledTop = $state<number | null>(null);
  let boundsHeight = $state(typeof window === "undefined" ? 800 : window.innerHeight);
  let rootHeight = $state(0);

  let wasPlaying = false;
  let skipDurationCommit = false;
  let dragKind: { kind: "body" | "in" | "out" | "head"; index: number; grab: number } | null = null;
  let dragStop: (() => void) | null = null;
  let moveDragStop: (() => void) | null = null;

  const bottomClearance = $derived(
    dockCorner?.startsWith("bottom") ? DOCK_BAR_CLEARANCE : DOCK_INSET,
  );
  const topClearance = $derived(
    dockCorner?.startsWith("top") ? DOCK_BAR_CLEARANCE : DOCK_INSET,
  );
  const effectiveTimelineTop = $derived(
    timelineTop !== undefined ? timelineTop : uncontrolledTop,
  );
  const resolvedTop = $derived.by(() => {
    const raw = dragTop !== null ? dragTop : effectiveTimelineTop;
    if (raw === null) return null;
    if (boundsHeight > 0 && rootHeight > 0) {
      const maxTop = Math.max(topClearance, boundsHeight - rootHeight - bottomClearance);
      return clampNumber(raw, topClearance, maxTop);
    }
    return Math.max(topClearance, raw);
  });
  const wrapperStyle = $derived.by(() => {
    if (frame) return undefined;
    if (resolvedTop !== null) return `top: ${resolvedTop}px;`;
    return `bottom: ${bottomClearance}px;`;
  });

  const isMs = $derived(unit === "ms");
  const layout = $derived(layoutOf(segments));
  const baseLayout = $derived(defaults ? layoutOf(defaults) : undefined);
  const scale = $derived(Math.max(resolveTotal(total, layout, min, totalAuto), 1));
  const storedTotal = $derived(totalAuto && isTotalAuto(total) ? TOTAL_AUTO : total);

  const laneRows = $derived.by(() => {
    const rows: (number | undefined)[] = [];
    let count = 0;
    for (let index = 0; index < layout.length; index += 1) {
      const segment = segments[index];
      const clip = layout[index];
      if (!segment || !clip || segment.kind === "pause" || clip.duration <= 0) continue;
      rows[index] = count;
      count += 1;
    }
    return { rows, count };
  });

  const stacked = $derived.by(() =>
    stackRows(
      layout.map((clip, index) => {
        const segment = segments[index];
        if (!segment || segment.kind === "pause" || clip.duration <= 0) {
          return { start: clip.start, end: clip.start };
        }
        return clip;
      }),
    ),
  );

  const rowCount = $derived(lanes ? Math.max(laneRows.count, 1) : stacked.count);
  const plateHeight = $derived(rowCount <= 1 ? 46 : 22 + rowCount * 24);
  const viewStart = $derived(view?.start ?? 0);
  const viewEnd = $derived(view?.end ?? scale);
  const span = $derived(Math.max(viewEnd - viewStart, 1));
  const now = $derived(Math.round(playerState.q * scale));

  const mark = $derived(tickStep(span, isMs));
  const ticks = $derived.by(() => {
    const out: { value: number; major: boolean; mid: boolean }[] = [];
    const tickCount = Math.ceil(span / mark);
    const base = Math.floor(viewStart / mark) * mark;
    const majorMod = isMs ? 1000 : 100;
    const midMod = isMs ? 500 : 50;
    for (let index = 0; index < tickCount + 2; index += 1) {
      const value = base + index * mark;
      if (value < viewStart - mark || value > viewEnd + mark) continue;
      const major = value % majorMod === 0;
      const mid = !major && value % midMod === 0;
      out.push({ value, major, mid });
    }
    return out;
  });

  const rulerLabels = $derived.by(() => {
    const stepSize = labelStep(span, isMs);
    const first = Math.floor(viewStart / stepSize);
    const last = Math.ceil(viewEnd / stepSize);
    const out: { value: number; text: string; atStart: boolean; atEnd: boolean }[] = [];
    for (let index = first; index <= last; index += 1) {
      const value = index * stepSize;
      const x = (value - viewStart) / span;
      if (x < -0.02 || x > 1.02) continue;
      out.push({
        value,
        text: labelText(value, stepSize, unit),
        atStart: x < 0.03,
        atEnd: x > 0.97,
      });
    }
    return out;
  });

  const playX = $derived((playerState.q * scale - viewStart) / span);
  const headHalf = $derived(headW / 2 / Math.max(plateWidth, 1));
  const atHeadStart = $derived(playX <= headHalf);
  const atHeadEnd = $derived(playX >= 1 - headHalf);

  const settleClass = $derived(
    reduce
      ? ""
      : "transition-[height] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
  );

  const copy = $derived(
    locale === "en"
      ? {
          play: "Play",
          pause: "Pause",
          replay: "Replay",
          loop: "Loop",
          track: "Timeline",
          lanes: "Rows",
          dragPlayhead: "Drag the playhead",
          resetClip: "Move the clip back",
        }
      : {
          play: "Пуск",
          pause: "Пауза",
          replay: "Сначала",
          loop: "Петля",
          track: "Таймлайн",
          lanes: "Ряды",
          dragPlayhead: "Тянуть плейхед",
          resetClip: "Вернуть клип",
        },
  );

  const targetOptions = $derived<readonly TimelineTargetOption[]>(
    targets && targets.length > 0 ? targets : [{ id: controller.id, label }],
  );
  const hasMultipleTargets = $derived(targetOptions.length > 1);
  const currentTargetLabel = $derived(
    targetOptions.find((option) => option.id === controller.id)?.label ?? label,
  );
  const speedValue = $derived(
    playerState.speed === 2 ? "2" : playerState.speed === 4 ? "4" : "1",
  );
  const maskStyle = $derived(edgeFade(viewStart > 1, viewEnd < scale - 1));

  $effect(() => {
    reduce = getPrefersReducedMotion();
    return subscribeReducedMotion(() => {
      reduce = getPrefersReducedMotion();
    });
  });

  $effect(() => {
    const ctrl = controller;
    playerState = ctrl.getState();
    return ctrl.subscribe((next) => {
      playerState = next;
    });
  });

  $effect(() => {
    if (frame) {
      mounted = true;
      shown = true;
      return;
    }
    if (open) {
      mounted = true;
      if (reduce) {
        shown = true;
        return;
      }
      const raf = requestAnimationFrame(() => {
        shown = true;
      });
      return () => cancelAnimationFrame(raf);
    }
    shown = false;
    if (reduce) {
      mounted = false;
      return;
    }
    const timer = window.setTimeout(() => {
      mounted = false;
    }, PANEL_EXIT_MS);
    return () => window.clearTimeout(timer);
  });

  $effect(() => {
    const isPlaying = playerState.playing;
    const atEnd = playerState.q >= 0.999;
    if (loop && wasPlaying && !isPlaying && atEnd) {
      controller.seek(0);
      controller.play(1);
    }
    wasPlaying = isPlaying;
  });

  $effect(() => {
    void now;
    const node = headEl;
    if (!node) return;
    const width = node.offsetWidth;
    if (width > 0 && width !== headW) headW = width;
  });

  $effect(() => {
    const node = plateEl;
    if (!node) return;
    const measure = () => {
      plateWidth = node.offsetWidth;
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  });

  $effect(() => {
    const node = plateEl;
    if (!node) return;
    const handle = (event: WheelEvent) => handleWheel(event);
    node.addEventListener("wheel", handle, { passive: false });
    return () => node.removeEventListener("wheel", handle);
  });

  $effect(() => {
    if (frame || !rootEl) return;
    const el = rootEl;
    const measure = () => {
      const box = readContainerBox();
      boundsHeight = box.vh;
      rootHeight = el.offsetHeight;
    };
    measure();
    window.addEventListener("resize", measure);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(measure);
      observer.observe(el);
      const container = getContainer();
      if (container) observer.observe(container);
    }
    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  });

  $effect(() => {
    return () => {
      dragStop?.();
      dragStop = null;
      dragKind = null;
      moveDragStop?.();
      moveDragStop = null;
      delete document.documentElement.dataset.panelMoving;
    };
  });

  function getContainer(): HTMLElement | null {
    if (!contained || !rootEl) return null;
    const parent = rootEl.offsetParent;
    if (parent instanceof HTMLElement) return parent;
    return rootEl.parentElement;
  }

  function readContainerBox() {
    const container = getContainer();
    if (container) {
      const rect = container.getBoundingClientRect();
      return {
        vh: container.clientHeight,
        originTop: rect.top + container.clientTop,
      };
    }
    return {
      vh: typeof window === "undefined" ? 800 : window.innerHeight,
      originTop: 0,
    };
  }

  function isInteractiveTarget(target: EventTarget | null): boolean {
    return (
      target instanceof Element &&
      Boolean(
        target.closest(
          "button, input, textarea, select, a, [data-panel-no-move], [role='listbox'], [role='option']",
        ),
      )
    );
  }

  function commitTimelineTop(next: number | null) {
    if (timelineTop === undefined) {
      uncontrolledTop = next;
    }
    onTimelineTopChange?.(next);
  }

  function handleMovePointerDown(event: PointerEvent) {
    if (frame || event.button !== 0 || !rootEl) return;
    if (isInteractiveTarget(event.target)) return;

    const el = rootEl;
    const rect = el.getBoundingClientRect();
    const startBox = readContainerBox();
    const originX = event.clientX;
    const originY = event.clientY;
    const offsetY = originY - rect.top;
    let moving = false;
    let lastClampedTop = rect.top - startBox.originTop;

    moveDragStop?.();
    moveDragStop = bindPointerDrag(event.pointerId, {
      onMove(ev) {
        if (!moving && Math.hypot(ev.clientX - originX, ev.clientY - originY) < 4) {
          return;
        }
        const liveBox = readContainerBox();
        const h = el.offsetHeight;
        const minTop = topClearance;
        const maxTop = Math.max(minTop, liveBox.vh - h - bottomClearance);
        const rawTop = ev.clientY - offsetY - liveBox.originTop;
        const clamped = clampNumber(rawTop, minTop, maxTop);
        if (!moving) {
          moving = true;
          lockPanelTextSelect(el, ev.pointerId);
        }
        lastClampedTop = clamped;
        dragTop = clamped;
      },
      onEnd() {
        moveDragStop = null;
        delete document.documentElement.dataset.panelMoving;
        if (!moving) return;
        const liveBox = readContainerBox();
        const h = el.offsetHeight;
        const minTop = topClearance;
        const maxTop = Math.max(minTop, liveBox.vh - h - bottomClearance);
        const clamped = Math.round(clampNumber(lastClampedTop, minTop, maxTop));
        dragTop = null;
        if (maxTop - clamped <= TIMELINE_SNAP_PX) {
          commitTimelineTop(null);
        } else if (clamped - minTop <= TIMELINE_SNAP_PX) {
          commitTimelineTop(minTop);
        } else {
          commitTimelineTop(clamped);
        }
      },
    });
  }

  function handleMoveDblClick(event: MouseEvent) {
    if (frame) return;
    if (isInteractiveTarget(event.target)) return;
    dragTop = null;
    commitTimelineTop(null);
  }

  function tickStep(currentSpan: number, msUnit: boolean): number {
    const steps = msUnit ? MS_TICK_STEPS : VH_TICK_STEPS;
    const target = currentSpan / 40;
    return steps.find((candidate) => candidate >= target) ?? steps[steps.length - 1];
  }

  function labelStep(currentSpan: number, msUnit: boolean): number {
    const steps = msUnit ? MS_LABEL_STEPS : VH_LABEL_STEPS;
    const target = currentSpan / 6;
    return steps.find((candidate) => candidate >= target) ?? steps[steps.length - 1];
  }

  function labelText(value: number, stepSize: number, currentUnit: string): string {
    if (currentUnit === "ms") {
      if (stepSize >= 1000) return `00:${String(Math.round(value / 1000)).padStart(2, "0")}`;
      const places = stepSize < 100 ? 2 : 1;
      return (value / 1000).toFixed(places);
    }
    return `${Math.round(value)}${currentUnit}`;
  }

  function fadeStops(edge: "left" | "right"): string {
    const width = 10;
    const count = 8;
    return Array.from({ length: count + 1 }, (_, index) => {
      const t = index / count;
      const rise = 1 - (1 - t) ** 3;
      const alpha = edge === "left" ? rise : 1 - rise;
      const at = edge === "left" ? `${t * width}px` : `calc(100% - ${(1 - t) * width}px)`;
      return `rgb(0 0 0 / ${alpha.toFixed(3)}) ${at}`;
    }).join(", ");
  }

  function edgeFade(left: boolean, right: boolean): string {
    if (!left && !right) return "";
    const solid = "rgb(0 0 0 / 1)";
    const mask =
      left && right
        ? `linear-gradient(to right, ${fadeStops("left")}, ${solid} 10px, ${solid} calc(100% - 10px), ${fadeStops("right")})`
        : left
          ? `linear-gradient(to right, ${fadeStops("left")}, ${solid})`
          : `linear-gradient(to right, ${solid} 0, ${solid} calc(100% - 10px), ${fadeStops("right")})`;
    return `mask-image: ${mask}; -webkit-mask-image: ${mask};`;
  }

  function stackRows(clips: readonly { start: number; end: number }[]) {
    const ends: number[] = [];
    const row: number[] = [];
    const order = clips
      .map((_, index) => index)
      .sort((a, b) => clips[a].start - clips[b].start || clips[a].end - clips[b].end);
    for (const index of order) {
      const clip = clips[index];
      let lane = ends.findIndex((end) => end <= clip.start + 0.5);
      if (lane < 0) {
        lane = ends.length;
        ends.push(clip.end);
      } else {
        ends[lane] = clip.end;
      }
      row[index] = lane;
    }
    return { row, count: Math.max(ends.length, 1) };
  }

  function rowTop(index: number): number {
    return 26 + ((lanes ? laneRows.rows[index] : stacked.row[index]) ?? 0) * 24;
  }

  function ratioAt(clientX: number): number {
    const rect = plateEl?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return clampNumber((clientX - rect.left) / rect.width, 0, 1);
  }

  function msAt(clientX: number, start = viewStart, end = viewEnd): number {
    return start + ratioAt(clientX) * Math.max(end - start, 1);
  }

  function place(ms: number, start = viewStart, end = viewEnd): string {
    return `${((ms - start) / Math.max(end - start, 1)) * 100}%`;
  }

  function handleWheel(event: WheelEvent) {
    event.preventDefault();
    const rect = plateEl?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pointer = msAt(event.clientX);
    const mult = event.deltaMode === 1 ? 16 : 1;
    const deltaX = event.deltaX * mult;
    const deltaY = event.deltaY * mult;

    if (event.shiftKey || Math.abs(deltaX) > Math.abs(deltaY)) {
      const amount = ((event.shiftKey ? deltaY || deltaX : deltaX) / rect.width) * span;
      const maxStart = Math.max(0, scale - span);
      const start = clampNumber(viewStart + amount, 0, maxStart);
      const end = start + span;
      view = start <= 0.5 && end >= scale - 0.5 ? null : { start, end };
      return;
    }

    const minSpan = Math.min(isMs ? 200 : 20, scale);
    const nextSpan = clampNumber(span * Math.exp(deltaY * 0.0015), minSpan, scale);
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
    view = start <= 0.5 && end >= scale - 0.5 ? null : { start, end };
  }

  function seekAt(event: PointerEvent) {
    const rect = plateEl?.getBoundingClientRect();
    if (!rect || event.clientY - rect.top < 22) return;
    const target = event.target;
    if (target instanceof Element && target.closest("button, input, .group\\/clip")) return;
    controller.seek(clampNumber(msAt(event.clientX) / scale, 0, 1));
  }

  function resetZoomOnDblClick(event: MouseEvent) {
    const rect = plateEl?.getBoundingClientRect();
    if (!rect || event.clientY - rect.top >= 22) return;
    const target = event.target;
    if (target instanceof Element && target.closest("button, input")) return;
    view = null;
  }

  function writeClip(index: number, start: number, duration: number, ceiling = scale) {
    if (!onChange) return;
    const floor = Math.max(min, 1);
    const limit = Math.max(scale, ceiling, start + duration, 1);
    const nextStart = clampNumber(snapStep(start, step), 0, Math.max(0, limit - floor));
    const nextDur = clampNumber(snapStep(duration, step), floor, Math.max(floor, limit - nextStart));
    const end = nextStart + nextDur;
    const nextTotal =
      Math.max(end, ceiling) > scale + 0.5 ? snapStep(Math.max(end, ceiling), step) : storedTotal;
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

  function restoreClip(index: number) {
    const base = baseLayout?.[index];
    if (!onChange || !base) return;
    onChange(
      emitClips(
        layout.map((item, at) => (at === index ? base : item)),
        storedTotal,
        segments,
      ),
    );
  }

  function commitDuration(index: number, start: number, current: number, raw: string) {
    durationDraft = null;
    const result = evalNumberExpression(raw, current);
    if (result === null) return;
    const floor = Math.max(min, 1);
    const next = Math.max(floor, snapStep(result, step));
    if (Math.abs(next - current) < 0.5) return;
    writeClip(index, start, next, start + next);
  }

  function snapEdge(time: number, index: number, snapping: boolean): number {
    const plain = snapStep(time, step);
    if (!snapping) return plain;
    const rect = plateEl?.getBoundingClientRect();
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
    const rect = plateEl?.getBoundingClientRect();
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
        view = { start, end };
      }
    }
    return { start, end, time: msAt(clientX, start, end) };
  }

  function handleDragMove(event: PointerEvent) {
    const current = dragKind;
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
  }

  function beginDrag(
    kind: "body" | "in" | "out" | "head",
    index: number,
    event: PointerEvent,
    grab = 0,
  ) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    dragKind = { kind, index, grab };
    dragging = kind === "head" ? null : index;
    dragStop?.();
    dragStop = bindPointerDrag(event.pointerId, {
      onMove: (pointer) => handleDragMove(pointer),
      onEnd: () => {
        dragKind = null;
        dragStop = null;
        dragging = null;
      },
    });
  }

  const cardStyle = $derived.by(() => {
    if (frame) return "";
    const transition = reduce
      ? ""
      : `transition-duration: ${shown ? PANEL_ENTER_MS : PANEL_EXIT_MS}ms; transition-timing-function: ${EASE_OUT};`;
    const transform = shown ? "" : "transform: translateY(8px) scale(0.98);";
    return `${transition} ${transform}`;
  });
</script>

{#if mounted}
  <div
    bind:this={rootEl}
    data-settings-panel=""
    data-settings-timeline=""
    data-new-ui=""
    data-panel-theme={theme}
    role="region"
    aria-label={copy.track}
    aria-hidden={frame ? undefined : !open}
    inert={frame || open ? undefined : true}
    style={wrapperStyle}
    class={`${
      frame
        ? "relative w-full"
        : `${
            contained
              ? "absolute left-1/2 z-[100] w-[min(992px,calc(100%-32px))] -translate-x-1/2"
              : "fixed left-1/2 z-[100] w-[min(992px,calc(100vw-32px))] -translate-x-1/2"
          } ${open ? "" : "pointer-events-none"}`
    } ${className}`}
  >
    <div
      data-chrome=""
      class={`relative rounded-2xl bg-white p-2 font-sans text-black ${
        frame
          ? ""
          : `${reduce ? "" : "transition-[opacity,transform]"} ${shown ? "opacity-100" : "opacity-0"}`
      }`}
      style={cardStyle}
    >
      {#if !frame}
        <div
          data-panel-move=""
          role="presentation"
          class="absolute inset-x-0 -top-2 z-20 h-4 cursor-grab touch-none active:cursor-grabbing"
          onpointerdown={handleMovePointerDown}
          ondblclick={handleMoveDblClick}
        ></div>
      {/if}
      <div
        data-panel-move={frame ? undefined : ""}
        role="presentation"
        class={`flex h-8 items-center justify-between gap-2 ${
          frame ? "" : "cursor-grab touch-none select-none active:cursor-grabbing"
        }`}
        onpointerdown={frame ? undefined : handleMovePointerDown}
        ondblclick={frame ? undefined : handleMoveDblClick}
      >
        <div class="relative flex min-w-0 items-center gap-2">
          {#if hasMultipleTargets}
            <button
              bind:this={targetAnchorEl}
              type="button"
              aria-label={copy.track}
              aria-haspopup="listbox"
              aria-expanded={targetMenuOpen}
              onclick={() => {
                targetMenuOpen = !targetMenuOpen;
              }}
              class="group/pick flex h-8 w-[296px] max-w-full items-center justify-between gap-2 rounded-lg bg-black px-2 text-[14px] leading-none text-white"
            >
              <span class="truncate py-0.5 leading-4 decoration-1 underline-offset-[3px] fine-hover:group-hover/pick:underline">
                {copy.track}
              </span>
              <span class="flex min-w-0 items-center gap-1">
                <span class="truncate">{currentTargetLabel}</span>
                <PanelIcon name="chevrons-up-down" class="size-5 shrink-0" />
              </span>
            </button>
            <FloatingMenu
              open={targetMenuOpen}
              anchor={targetAnchorEl}
              onClose={() => {
                targetMenuOpen = false;
              }}
            >
              <div
                role="listbox"
                class="flex flex-col bg-black p-1 text-[14px] leading-none text-white"
              >
                {#each targetOptions as option (option.id)}
                  <button
                    type="button"
                    role="option"
                    aria-selected={option.id === controller.id}
                    onclick={() => {
                      onTarget?.(option.id);
                      targetMenuOpen = false;
                    }}
                    class="flex h-6 items-center gap-1 rounded px-0.5 text-left fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"
                  >
                    <PanelIcon
                      name="check"
                      class={`size-4 ${option.id === controller.id ? "" : "opacity-0"}`}
                    />
                    <span class="truncate">{option.label}</span>
                  </button>
                {/each}
              </div>
            </FloatingMenu>
          {:else}
            <div class="flex h-8 w-[296px] max-w-full min-w-0 items-center justify-between gap-2 rounded-lg bg-black px-2 text-[14px] leading-none text-white">
              <span class="truncate text-white/60">{copy.track}</span>
              <span class="truncate">{currentTargetLabel}</span>
            </div>
          {/if}
        </div>

        <div class="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label={playerState.playing ? copy.pause : copy.play}
            onclick={() => (playerState.playing ? controller.pause() : controller.play(1))}
            class="flex size-8 items-center justify-center rounded-lg border border-black text-black transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:bg-black fine-hover:hover:text-white"
          >
            <PanelIcon name={playerState.playing ? "pause" : "play"} class="size-5" />
          </button>

          <button
            type="button"
            aria-label={copy.replay}
            onclick={() => {
              controller.seek(0);
              controller.play(1);
            }}
            class="flex size-8 items-center justify-center rounded-lg border border-black text-black transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:bg-black fine-hover:hover:text-white"
          >
            <PanelIcon name="rotate-ccw" class="size-5" />
          </button>

          <span class="inline-flex font-mono">
            <Segment
              surface="paper"
              size="lg"
              value={speedValue}
              options={SPEEDS}
              onChange={(next) => controller.setSpeed(Number(next))}
            />
          </span>

          <button
            type="button"
            aria-label={copy.loop}
            aria-pressed={loop}
            onclick={() => {
              loop = !loop;
            }}
            class={`flex size-8 items-center justify-center rounded-lg border border-black transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
              loop
                ? "bg-black text-white"
                : "text-black fine-hover:hover:bg-black fine-hover:hover:text-white"
            }`}
          >
            <PanelIcon name="repeat" class="size-5" />
          </button>

          <button
            type="button"
            aria-label={copy.lanes}
            aria-pressed={lanes}
            onclick={() => {
              lanes = !lanes;
            }}
            class={`flex size-8 items-center justify-center rounded-lg border border-black transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
              lanes
                ? "bg-black text-white"
                : "text-black fine-hover:hover:bg-black fine-hover:hover:text-white"
            }`}
          >
            <PanelIcon name={lanes ? "rows-3" : "gallery-horizontal"} class="size-5" />
          </button>
        </div>
      </div>

      <div class="mt-1 rounded-lg bg-black p-1 pt-1.5 text-white">
        <div
          bind:this={plateEl}
          role="presentation"
          class={`relative select-none ${settleClass}`}
          style={`height: ${plateHeight}px;`}
          onpointerdown={seekAt}
          ondblclick={resetZoomOnDblClick}
        >
          <div class="absolute inset-0 overflow-hidden" style={maskStyle}>
            {#each ticks as tick (tick.value)}
              <span
                aria-hidden="true"
                class={`absolute w-px ${
                  tick.major ? "bg-white" : tick.mid ? "bg-white/75" : "bg-white/50"
                }`}
                style={`left: ${place(tick.value)}; top: ${tick.major ? 14 : tick.mid ? 16 : 17}px; height: ${tick.major ? 8 : tick.mid ? 6 : 5}px;`}
              ></span>
            {/each}

            {#each rulerLabels as item (item.value)}
              <span
                class={`absolute top-0 font-mono text-[11px] leading-3 tabular-nums text-white/75 ${
                  item.atStart ? "left-0" : item.atEnd ? "right-0" : "-translate-x-1/2"
                }`}
                style={item.atStart || item.atEnd ? undefined : `left: ${place(item.value)};`}
              >
                {item.text}
              </span>
            {/each}

            {#each layout as clip, index (segments[index]?.id ?? index)}
              {@const segment = segments[index]}
              {@const base = baseLayout?.[index]}
              {@const moved =
                base != null &&
                (Math.abs(base.start - clip.start) > 0.5 ||
                  Math.abs(base.duration - clip.duration) > 0.5)}
              {#if segment && base && segment.kind !== "pause" && moved && base.duration > 0}
                <button
                  type="button"
                  aria-label={copy.resetClip}
                  onpointerdown={(event) => event.stopPropagation()}
                  onclick={(event) => {
                    event.stopPropagation();
                    restoreClip(index);
                  }}
                  class={`absolute z-0 h-5 appearance-none rounded border border-dashed border-white bg-transparent p-0 ${
                    reduce
                      ? ""
                      : "transition-[top,left,width] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
                  }`}
                  style={`top: ${rowTop(index)}px; left: ${place(base.start)}; width: ${(base.duration / span) * 100}%;`}
                ></button>
              {/if}
            {/each}

            {#each layout as clip, index (segments[index]?.id ?? index)}
              {@const segment = segments[index]}
              {#if segment && segment.kind !== "pause" && clip.duration > 0}
                {@const played = Math.min(clip.duration, Math.max(0, playerState.q * scale - clip.start))}
                {@const base = baseLayout?.[index]}
                {@const moved =
                  base != null &&
                  (Math.abs(base.start - clip.start) > 0.5 ||
                    Math.abs(base.duration - clip.duration) > 0.5)}
                {@const draftText =
                  durationDraft?.index === index
                    ? durationDraft.text
                    : String(Math.round(clip.duration))}
                <div
                  role="presentation"
                  class={`group/clip absolute flex h-5 cursor-grab touch-none items-center justify-between gap-1 overflow-hidden rounded bg-black pr-2 active:cursor-grabbing ${
                    moved ? "pl-1.5" : "pl-2"
                  } ${dragging === index ? "z-20" : "z-10"} ${
                    reduce || dragging === index
                      ? ""
                      : "transition-[top,left,width] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
                  }`}
                  style={`top: ${rowTop(index)}px; left: ${place(clip.start)}; width: ${(clip.duration / span) * 100}%;`}
                  onpointerdown={(event) =>
                    beginDrag("body", index, event, msAt(event.clientX) - clip.start)}
                >
                  <span aria-hidden="true" class="pointer-events-none absolute inset-0 bg-white/30"></span>
                  <span
                    aria-hidden="true"
                    class="pointer-events-none absolute inset-y-0 left-0 bg-white"
                    style={`width: ${(played / clip.duration) * 100}%;`}
                  ></span>

                  <button
                    type="button"
                    aria-label={`${segment.caption} start`}
                    class="absolute inset-y-0 left-0 z-10 w-2.5 !cursor-col-resize touch-none border-0 bg-transparent p-0"
                    onpointerdown={(event) => beginDrag("in", index, event)}
                  >
                    <span
                      aria-hidden="true"
                      class={`absolute top-1/2 left-0.5 block h-[14px] w-0.5 -translate-y-1/2 rounded-[1px] opacity-0 group-hover/clip:opacity-100 ${
                        played > 0 ? "bg-black/60" : "bg-white/75"
                      }`}
                    ></span>
                  </button>

                  <button
                    type="button"
                    aria-label={`${segment.caption} end`}
                    class="absolute inset-y-0 right-0 z-10 w-2.5 !cursor-col-resize touch-none border-0 bg-transparent p-0"
                    onpointerdown={(event) => beginDrag("out", index, event)}
                  >
                    <span
                      aria-hidden="true"
                      class={`absolute top-1/2 right-0.5 block h-[14px] w-0.5 -translate-y-1/2 rounded-[1px] opacity-0 group-hover/clip:opacity-100 ${
                        played >= clip.duration ? "bg-black/60" : "bg-white/75"
                      }`}
                    ></span>
                  </button>

                  <span class="relative z-10 flex min-w-0 items-center">
                    {#if moved}
                      <button
                        type="button"
                        aria-label={locale === "en"
                          ? `Reset ${segment.caption}`
                          : `Вернуть ${segment.caption}`}
                        class="mr-1 flex size-1 shrink-0 items-center justify-center"
                        onpointerdown={(event) => event.stopPropagation()}
                        onclick={(event) => {
                          event.stopPropagation();
                          restoreClip(index);
                        }}
                      >
                        <i
                          class={`block size-1 rounded-full ${played > 0 ? "bg-black" : "bg-white"}`}
                        ></i>
                      </button>
                    {/if}
                    <span
                      class={`truncate text-[11px] leading-3 ${
                        played > 0 ? "text-black" : "text-white"
                      }`}
                    >
                      {segment.caption}
                    </span>
                  </span>

                  <input
                    type="text"
                    inputmode="decimal"
                    spellcheck={false}
                    autocomplete="off"
                    aria-label={locale === "en"
                      ? `${segment.caption} duration`
                      : `Длительность ${segment.caption}`}
                    value={draftText}
                    onpointerdown={(event) => event.stopPropagation()}
                    oninput={(event) => {
                      durationDraft = { index, text: event.currentTarget.value };
                    }}
                    onfocus={(event) => event.currentTarget.select()}
                    onblur={(event) => {
                      if (skipDurationCommit) {
                        skipDurationCommit = false;
                        durationDraft = null;
                        return;
                      }
                      commitDuration(index, clip.start, clip.duration, event.currentTarget.value);
                    }}
                    onkeydown={(event) => {
                      event.stopPropagation();
                      if (event.key === "Enter") {
                        event.currentTarget.blur();
                      } else if (event.key === "Escape") {
                        skipDurationCommit = true;
                        durationDraft = null;
                        event.currentTarget.blur();
                      } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                        event.preventDefault();
                        const times = event.shiftKey ? 10 : 1;
                        const delta = (event.key === "ArrowUp" ? step : -step) * times;
                        durationDraft = null;
                        writeClip(index, clip.start, clip.duration + delta);
                      }
                    }}
                    style={`width: ${Math.max(3, draftText.length)}ch;`}
                    class={`relative z-10 shrink-0 cursor-text bg-transparent text-right font-mono text-[11px] leading-3 tabular-nums outline-none ${
                      played >= clip.duration ? "text-black/50 caret-black" : "text-white caret-white"
                    }`}
                  />
                </div>
              {/if}
            {/each}

            <span
              aria-hidden="true"
              class={`pointer-events-none absolute top-0 w-px bg-white ${settleClass}`}
              style={`left: ${atHeadEnd ? "calc(100% - 1px)" : `${playX * 100}%`}; height: ${plateHeight}px;`}
            ></span>
          </div>

          <button
            bind:this={headEl}
            type="button"
            aria-label={copy.dragPlayhead}
            class="absolute -top-0.5 z-10 flex h-4 cursor-grab touch-none items-center rounded bg-white px-1 font-mono text-[11px] leading-3 tabular-nums text-black active:cursor-grabbing"
            style={atHeadEnd
              ? "right: 0;"
              : `left: ${atHeadStart ? "0px" : `calc(${playX * 100}% - ${headW / 2}px)`};`}
            onpointerdown={(event) => beginDrag("head", 0, event)}
          >
            {now}
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}
