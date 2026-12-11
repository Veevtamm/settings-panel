<script lang="ts">
  import {
    AXIS_X0,
    AXIS_X1,
    bindPointerDrag,
    ensureAxisHandles,
    isCornerHandle,
    moveAxisPoint,
    sampleAxisPath,
    segmentControls,
    type AxisHandle,
    type AxisPoint,
  } from "../../core";
  import NumberStepper from "./NumberStepper.svelte";
  import PanelIcon from "./PanelIcon.svelte";
  import Row from "./Row.svelte";
  import Segment from "./Segment.svelte";
  import { rowLabelClass } from "./tokens";

  export type AxisEditorPoint = { x: number; y: number };
  export type AxisLineStyle = "corner" | "smooth";

  interface ScreenFrame {
    x: number;
    y: number;
    w: number;
    h: number;
    screenW: number;
    screenH: number;
  }

  interface Props {
    points: readonly AxisEditorPoint[];
    onPointsChange?: (next: AxisEditorPoint[]) => void;
    handles?: readonly AxisHandle[];
    onHandlesChange?: (next: AxisHandle[]) => void;
    selected?: number;
    onSelect?: (index: number) => void;
    lineStyle?: AxisLineStyle;
    onLineStyleChange?: (next: AxisLineStyle) => void;
    turned?: boolean;
    bare?: boolean;
    locale?: "ru" | "en";
  }

  let {
    points,
    onPointsChange,
    handles = [],
    onHandlesChange,
    selected = 0,
    onSelect,
    lineStyle = "smooth",
    onLineStyleChange,
    turned = false,
    bare = false,
    locale = "ru",
  }: Props = $props();

  const VOID = "var(--color-black)";
  const SILVER = "var(--color-white)";
  const GRID_STEPS = [0.25, 0.5, 0.75] as const;

  let aspect = $state(16 / 9);

  $effect(() => {
    if (typeof window === "undefined") return;
    const sync = () => {
      aspect = Math.max(
        0.45,
        Math.min(2.6, window.innerWidth / Math.max(1, window.innerHeight)),
      );
    };
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  });

  function t(ru: string, en: string): string {
    return locale === "en" ? en : ru;
  }

  function layoutScreen(width: number, ratio: number): ScreenFrame {
    const screenW = width;
    const screenH = width / ratio;
    const padY = 14;
    const span = AXIS_X1 - AXIS_X0;
    const w = screenW * span;
    return {
      x: -((0 - AXIS_X0) / span) * w,
      y: padY,
      w,
      h: Math.max(1, screenH - padY * 2),
      screenW,
      screenH,
    };
  }

  function plotPoint(point: AxisEditorPoint, screenFrame?: ScreenFrame) {
    if (screenFrame) {
      const span = AXIS_X1 - AXIS_X0;
      return {
        x: screenFrame.x + ((point.y - AXIS_X0) / span) * screenFrame.w,
        y: screenFrame.y + point.x * screenFrame.h,
      };
    }
    return { x: 8 + point.x * 224, y: 8 + point.y * 144 };
  }

  function toAxisPts(list: readonly AxisEditorPoint[]): AxisPoint[] {
    return list.map((pt) => [pt.x, pt.y]);
  }

  function cloneHandles(hsInput: readonly AxisHandle[]): AxisHandle[] {
    return hsInput.map((h) => (Array.isArray(h) ? ([...h] as AxisHandle) : h));
  }

  function computeArms(
    list: readonly AxisEditorPoint[],
    hsInput: readonly AxisHandle[],
    index: number,
    screenFrame?: ScreenFrame,
  ) {
    const pts = toAxisPts(list);
    const hs = ensureAxisHandles(pts, cloneHandles(hsInput));
    if (isCornerHandle(hs[index])) return { inn: null, out: null };
    const out = index < pts.length - 1 ? segmentControls(pts, hs, index)[0] : null;
    const inn = index > 0 ? segmentControls(pts, hs, index - 1)[1] : null;
    return {
      out: out ? plotPoint({ x: out[0], y: out[1] }, screenFrame) : null,
      inn: inn ? plotPoint({ x: inn[0], y: inn[1] }, screenFrame) : null,
    };
  }

  function splitWhiskers(
    list: readonly AxisEditorPoint[],
    hsInput: readonly AxisHandle[],
    index: number,
    screenFrame?: ScreenFrame,
  ) {
    const pts = toAxisPts(list);
    const knot = pts[index] ?? [0, 0];
    const arms = computeArms(list, hsInput, index, screenFrame);
    const fromPlot = (
      arm: { x: number; y: number } | null,
      sign: 1 | -1,
    ): [number, number] => {
      if (!arm) return [0.08, 0];
      const span = AXIS_X1 - AXIS_X0;
      const u = screenFrame ? (arm.y - screenFrame.y) / screenFrame.h : (arm.x - 8) / 224;
      const val = screenFrame
        ? AXIS_X0 + ((arm.x - screenFrame.x) / screenFrame.w) * span
        : (arm.y - 8) / 144;
      return [
        Math.round((u - knot[0]) * sign * 200) / 200,
        Math.round((val - knot[1]) * sign * 200) / 200,
      ];
    };
    return { out: fromPlot(arms.out, 1), inn: fromPlot(arms.inn, -1) };
  }

  const frame = $derived(turned ? layoutScreen(240, aspect) : undefined);
  const gridBox = $derived(
    frame
      ? { x: 0, y: 0, width: frame.screenW, height: frame.screenH }
      : { x: 8, y: 8, width: 224, height: 144 },
  );

  const curvePathD = $derived.by(() => {
    const samples = sampleAxisPath(
      toAxisPts(points),
      cloneHandles(handles),
      64,
      lineStyle === "smooth" ? 0 : 1,
    );
    return samples
      .map((sample, index) => {
        const at = plotPoint({ x: sample.t, y: sample.x }, frame);
        return `${index === 0 ? "M" : "L"}${at.x} ${at.y}`;
      })
      .join(" ");
  });

  const selectedKnot = $derived(
    points[selected] ? plotPoint(points[selected]!, frame) : null,
  );
  const selectedArms = $derived(
    lineStyle === "smooth" && points[selected]
      ? computeArms(points, handles, selected, frame)
      : { inn: null, out: null },
  );

  const lineOptions = $derived([
    { value: "corner", label: t("Угловая", "Corner") },
    { value: "smooth", label: t("Гладкая", "Smooth") },
  ]);

  function setPointCount(nextCount: number) {
    const targetCount = Math.min(12, Math.max(2, Math.round(nextCount)));
    let list = points.map((pt) => ({ ...pt }));
    let sel = selected;
    while (list.length < targetCount && list.length < 12) {
      let gap = 0;
      let index = 0;
      for (let i = 0; i < list.length - 1; i += 1) {
        const size = list[i + 1]!.x - list[i]!.x;
        if (size > gap) {
          gap = size;
          index = i;
        }
      }
      list.splice(index + 1, 0, {
        x: (list[index]!.x + list[index + 1]!.x) / 2,
        y: (list[index]!.y + list[index + 1]!.y) / 2,
      });
      sel = index + 1;
    }
    while (list.length > targetCount && list.length > 2) {
      const index = sel > 0 && sel < list.length - 1 ? sel : 1;
      list = list.filter((_, i) => i !== index);
      sel = Math.max(0, index - 1);
    }
    onPointsChange?.(list);
    onSelect?.(sel);
  }

  function handlePlotPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    event.stopPropagation();
    const svg = event.currentTarget;
    if (!(svg instanceof SVGSVGElement)) return;
    const rect = svg.getBoundingClientRect();
    const boxW = frame ? frame.screenW : 240;
    const boxH = frame ? frame.screenH : 160;

    const toView = (clientX: number, clientY: number) => ({
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * boxW,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * boxH,
    });

    const toLocal = (clientX: number, clientY: number) => {
      const at = toView(clientX, clientY);
      if (frame) {
        const span = AXIS_X1 - AXIS_X0;
        return {
          x: Math.min(1, Math.max(0, (at.y - frame.y) / frame.h)),
          y: Math.min(
            AXIS_X1,
            Math.max(AXIS_X0, AXIS_X0 + ((at.x - frame.x) / frame.w) * span),
          ),
        };
      }
      return {
        x: Math.min(1, Math.max(0, (at.x - 8) / 224)),
        y: Math.min(1, Math.max(0, (at.y - 8) / 144)),
      };
    };

    const start = toView(event.clientX, event.clientY);
    const arms =
      lineStyle === "smooth"
        ? computeArms(points, handles, selected, frame)
        : { inn: null, out: null };
    const distTo = (arm: { x: number; y: number } | null) =>
      arm ? Math.hypot(arm.x - start.x, arm.y - start.y) : Infinity;
    const outDist = distTo(arms.out);
    const inDist = distTo(arms.inn);
    const activeArm =
      outDist < 14 && outDist <= inDist ? "out" : inDist < 14 ? "in" : null;

    const hit = toLocal(event.clientX, event.clientY);
    let nearest = selected;
    if (!activeArm) {
      let best = Infinity;
      points.forEach((pt, idx) => {
        const dx = pt.x - hit.x;
        const dy = pt.y - hit.y;
        const dist = dx * dx + dy * dy;
        if (dist < best) {
          best = dist;
          nearest = idx;
        }
      });
      onSelect?.(nearest);
    }

    const sides = splitWhiskers(points, handles, selected, frame);
    const initialPoints = points.map((pt) => ({ ...pt }));
    const initialHandles = cloneHandles(handles);

    bindPointerDrag(event.pointerId, {
      onMove(ev) {
        const place = toLocal(ev.clientX, ev.clientY);
        if (activeArm) {
          const knot = initialPoints[selected];
          if (!knot) return;
          const prev = initialPoints[selected - 1];
          const next = initialPoints[selected + 1];
          const out: [number, number] = [...sides.out];
          const inn: [number, number] = [...sides.inn];
          if (activeArm === "out") {
            const lo = knot.x + 0.04;
            const hi = (next?.x ?? 1) - 0.04;
            const x = hi > lo ? Math.min(hi, Math.max(lo, place.x)) : knot.x + 0.04;
            out[0] = Math.round((x - knot.x) * 200) / 200;
            out[1] = Math.round((place.y - knot.y) * 200) / 200;
          } else {
            const lo = (prev?.x ?? 0) + 0.04;
            const hi = knot.x - 0.04;
            const x = hi > lo ? Math.min(hi, Math.max(lo, place.x)) : knot.x - 0.04;
            inn[0] = Math.round((knot.x - x) * 200) / 200;
            inn[1] = Math.round((knot.y - place.y) * 200) / 200;
          }
          const nextHandles = ensureAxisHandles(toAxisPts(initialPoints), initialHandles);
          nextHandles[selected] = [out[0], out[1], inn[0], inn[1]];
          onHandlesChange?.(nextHandles);
          return;
        }
        const moved = moveAxisPoint(
          toAxisPts(initialPoints),
          initialHandles,
          nearest,
          place.x,
          place.y,
        );
        const nextPoints = moved.pts.map(([x, y]) => ({ x, y }));
        onPointsChange?.(nextPoints);
        onHandlesChange?.(moved.handles);
      },
      onEnd() {},
    });
  }
</script>

<section
  data-chrome=""
  class={bare
    ? "flex w-full flex-col gap-1.5 text-black"
    : "flex w-[296px] shrink-0 flex-col gap-1.5 rounded-2xl bg-white p-2 text-black"}
>
  {#if !bare}
    <header class="flex h-5 items-center">
      <span class="flex min-w-0 items-center gap-1">
        <PanelIcon name="waypoints" class="size-5" />
        <span class="text-[14px] leading-4">{t("Ось", "Axis")}</span>
      </span>
    </header>
  {/if}

  <div class="overflow-hidden rounded-lg bg-black">
    <svg
      data-plot=""
      role="application"
      aria-label={t("Кривая оси", "Axis curve")}
      viewBox={frame ? `0 0 ${frame.screenW} ${frame.screenH}` : "0 0 240 160"}
      class="block w-full touch-none"
      style={frame ? `aspect-ratio: ${aspect};` : undefined}
      onpointerdown={handlePlotPointerDown}
    >
      <g stroke={SILVER} opacity="0.5">
        {#each GRID_STEPS as step (step)}
          <g stroke-width="0.5">
            <line
              x1={gridBox.x + gridBox.width * step}
              x2={gridBox.x + gridBox.width * step}
              y1={gridBox.y}
              y2={gridBox.y + gridBox.height}
            />
            <line
              x1={gridBox.x}
              x2={gridBox.x + gridBox.width}
              y1={gridBox.y + gridBox.height * step}
              y2={gridBox.y + gridBox.height * step}
            />
          </g>
        {/each}
        <line
          x1={gridBox.x}
          y1={gridBox.y + gridBox.height}
          x2={gridBox.x + gridBox.width}
          y2={gridBox.y}
          stroke-width="0.75"
          stroke-dasharray="4 4"
        />
        <rect
          x={gridBox.x}
          y={gridBox.y}
          width={gridBox.width}
          height={gridBox.height}
          fill="none"
          stroke-width="0.75"
        />
      </g>

      <path
        data-axis-path=""
        d={curvePathD}
        fill="none"
        stroke={SILVER}
        stroke-width="1.5"
      />

      {#if lineStyle === "smooth" && selectedKnot}
        <g stroke={SILVER} stroke-opacity="0.5" stroke-width="1">
          {#if selectedArms.inn}
            <line
              data-arm-line="in"
              x1={selectedKnot.x}
              y1={selectedKnot.y}
              x2={selectedArms.inn.x}
              y2={selectedArms.inn.y}
            />
            <rect
              data-arm="in"
              x={selectedArms.inn.x - 3}
              y={selectedArms.inn.y - 3}
              width="6"
              height="6"
              fill={SILVER}
              stroke={VOID}
              transform={`rotate(45 ${selectedArms.inn.x} ${selectedArms.inn.y})`}
            />
          {/if}
          {#if selectedArms.out}
            <line
              data-arm-line="out"
              x1={selectedKnot.x}
              y1={selectedKnot.y}
              x2={selectedArms.out.x}
              y2={selectedArms.out.y}
            />
            <rect
              data-arm="out"
              x={selectedArms.out.x - 3}
              y={selectedArms.out.y - 3}
              width="6"
              height="6"
              fill={SILVER}
              stroke={VOID}
              transform={`rotate(45 ${selectedArms.out.x} ${selectedArms.out.y})`}
            />
          {/if}
        </g>
      {/if}

      {#each points as point, index (index)}
        {@const at = plotPoint(point, frame)}
        <circle
          data-knot={index}
          cx={at.x}
          cy={at.y}
          r={index === selected ? 4 : 3}
          fill={VOID}
          stroke={SILVER}
          stroke-width="1.5"
        />
      {/each}
    </svg>

    <Row>
      <span class={rowLabelClass}>{t("Точки", "Points")}</span>
      <NumberStepper
        value={points.length}
        min={2}
        max={12}
        step={1}
        label={t("Точки", "Points")}
        lessLabel={t("Меньше", "Less")}
        moreLabel={t("Больше", "More")}
        onChange={setPointCount}
      />
    </Row>

    <Row>
      <span class={rowLabelClass}>{t("Линия", "Line")}</span>
      <Segment
        value={lineStyle}
        options={lineOptions}
        onChange={(next) =>
          onLineStyleChange?.(next === "corner" ? "corner" : "smooth")}
      />
    </Row>
  </div>
</section>
