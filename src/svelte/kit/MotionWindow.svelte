<script lang="ts">
  import {
    COPY_DONE_MS,
    EASING_PRESET_GROUPS,
    EASING_PRESET_LABELS,
    EASING_PREVIEW_FRAMES,
    EASING_PREVIEW_MS,
    SPRING_PRESET_GROUPS,
    bindPointerDrag,
    copyText,
    cubicBezierSpeed,
    curveScale,
    curveValueAt,
    easingForPreset,
    easingFrameValues,
    formatBezierInput,
    getPrefersReducedMotion,
    matchEasingPreset,
    matchSpringPreset,
    parseBezierInput,
    presetCurvePath,
    sampleCubicBezier,
    springSettleMs,
    springValue,
    subscribeReducedMotion,
  } from "../../core";
  import FloatingMenu from "./FloatingMenu.svelte";
  import Menu from "./Menu.svelte";
  import PanelIcon from "./PanelIcon.svelte";
  import Row from "./Row.svelte";
  import Segment from "./Segment.svelte";
  import ValueField from "./ValueField.svelte";
  import { rowLabelClass, rowMenuClass } from "./tokens";

  export type MotionMode = "easing" | "physics";
  export type CurveTuple = [number, number, number, number];
  export type SpringValues = { stiffness: number; damping: number; mass: number };

  interface Props {
    mode?: MotionMode;
    onModeChange?: (next: MotionMode) => void;
    modes?: readonly MotionMode[];
    curve?: CurveTuple;
    onCurveChange?: (next: CurveTuple) => void;
    spring?: SpringValues;
    onSpringChange?: (next: SpringValues) => void;
    locale?: "ru" | "en";
    bare?: boolean;
  }

  let {
    mode = "easing",
    onModeChange,
    modes = ["easing", "physics"],
    curve = [0.23, 1, 0.32, 1],
    onCurveChange,
    spring = { stiffness: 300, damping: 24, mass: 1 },
    onSpringChange,
    locale = "ru",
    bare = false,
  }: Props = $props();

  const VOID = "var(--color-black)";
  const SILVER = "var(--color-white)";
  const SPEED = "rgb(232 162 60)";
  const PLOT_BOX = 240;
  const PLOT_PAD = 8;
  const PLOT_SPAN = 224;
  const FRAME_STRIP = 14;
  const FRAME_TICK = 2;
  const FRAME_GAP = 10;
  const SPRING_H = 168;
  const GRID_STEPS = [0.25, 0.5, 0.75] as const;

  const PRESET_CURVE_D: Record<string, string> = {
    linear: "M0.75 14.75L14.75 0.75",
    ease: "M0.75 14.75C4.25 13.35 4.25 0.75 14.75 0.75",
    "ease-in": "M0.75 14.75C6.63 14.75 14.75 0.75 14.75 0.75",
    "ease-out": "M0.75 14.75C0.75 14.75 8.87 0.75 14.75 0.75",
    "ease-in-out": "M0.75 14.75C6.63 14.75 8.87 0.75 14.75 0.75",
    easeOutQuad: "M0.75 14.75C7.75 0.75 13.21 0.75 14.75 0.75",
    easeOutCubic: "M0.75 14.75C5.37 0.75 10.27 0.75 14.75 0.75",
    easeOutQuart: "M0.75 14.75C4.25 0.75 7.75 0.75 14.75 0.75",
    easeOutExpo: "M0.75 14.75C2.99 0.75 4.95 0.75 14.75 0.75",
    easeInOutQuart: "M0.75 14.75C11.39 14.75 4.11 0.75 14.75 0.75",
    easeInOutExpo: "M0.75 14.75C12.93 14.75 2.57 0.75 14.75 0.75",
    easeInOutBack: "M0.75 13.538C10.27 20.483 5.23 -4.983 14.75 1.962",
  };

  const PRESET_GROUPS = EASING_PRESET_GROUPS.map((group) =>
    group.ids.map((id) => {
      const bezier = parseBezierInput(easingForPreset(id) ?? "");
      const curveTuple: CurveTuple = [
        bezier?.x1 ?? 0,
        bezier?.y1 ?? 0,
        bezier?.x2 ?? 1,
        bezier?.y2 ?? 1,
      ];
      return {
        id,
        label: EASING_PRESET_LABELS[id],
        curve: curveTuple,
        pathD:
          PRESET_CURVE_D[id] ??
          (bezier ? presetCurvePath(bezier) : "M0.75 14.75L14.75 0.75"),
      };
    }),
  );

  const easePresetGroups: readonly (readonly string[])[] = PRESET_GROUPS.map((group) =>
    group.map((item) => item.label),
  );
  const easeByLabel = new Map(
    PRESET_GROUPS.flat().map((item) => [item.label, item] as const),
  );

  let activeMode = $derived<MotionMode>(mode);
  let reduce = $state(getPrefersReducedMotion());
  let playing = $state(false);
  let loop = $state(false);
  let showSpeed = $state(false);
  let time = $state(0);
  let easeMenuOpen = $state(false);
  let springMenuOpen = $state(false);
  let easeAnchorEl = $state<HTMLElement | null>(null);
  let springAnchorEl = $state<HTMLElement | null>(null);
  let coordsCopied = $state(false);

  let copyTimer: number | null = null;

  function attachEaseAnchor(node: HTMLElement) {
    easeAnchorEl = node;
    return () => {
      if (easeAnchorEl === node) easeAnchorEl = null;
    };
  }

  function attachSpringAnchor(node: HTMLElement) {
    springAnchorEl = node;
    return () => {
      if (springAnchorEl === node) springAnchorEl = null;
    };
  }

  const springPresetGroups = $derived<readonly (readonly string[])[]>(
    SPRING_PRESET_GROUPS.map((group) =>
      group.presets.map((preset) => (locale === "en" ? preset.en : preset.ru)),
    ),
  );

  function chooseEasePreset(label: string) {
    const item = easeByLabel.get(label);
    if (item) onCurveChange?.(item.curve);
    easeMenuOpen = false;
  }

  function chooseSpringPreset(label: string) {
    const found = SPRING_PRESET_GROUPS.flatMap((g) => g.presets).find(
      (preset) => (locale === "en" ? preset.en : preset.ru) === label,
    );
    if (found) {
      onSpringChange?.({
        stiffness: found.stiffness,
        damping: found.damping,
        mass: found.mass,
      });
    }
    springMenuOpen = false;
  }

  function t(ru: string, en: string): string {
    return locale === "en" ? en : ru;
  }

  $effect(() => {
    reduce = getPrefersReducedMotion();
    return subscribeReducedMotion(() => {
      reduce = getPrefersReducedMotion();
    });
  });

  $effect(() => {
    return () => {
      if (copyTimer !== null) window.clearTimeout(copyTimer);
    };
  });

  const modeOptions = $derived(
    (
      [
        { value: "easing", label: t("Кривая", "Easing") },
        { value: "physics", label: t("Пружина", "Physics") },
      ] as const
    ).filter((opt) => modes.includes(opt.value)),
  );

  const springSettle = $derived(springSettleMs(spring));
  const springSpan = $derived(Math.max(springSettle / 1000, 0.35) * 1.2);
  const previewDurationMs = $derived(
    activeMode === "physics" ? springSpan * 1000 : EASING_PREVIEW_MS,
  );

  $effect(() => {
    if (!playing || reduce) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      let next = time + dt / previewDurationMs;
      if (next >= 1) {
        if (loop) {
          next %= 1;
        } else {
          time = 1;
          playing = false;
          return;
        }
      }
      time = next;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  });

  function togglePlay() {
    if (reduce) {
      time = time >= 0.999 ? 0 : 1;
      return;
    }
    if (playing) {
      playing = false;
      return;
    }
    if (time >= 0.999) time = 0;
    playing = true;
  }

  function handleModeChange(next: string) {
    const resolved: MotionMode = next === "physics" ? "physics" : "easing";
    activeMode = resolved;
    easeMenuOpen = false;
    springMenuOpen = false;
    onModeChange?.(resolved);
  }

  // Easing plot geometry
  const scale = $derived(curveScale(curve[1], curve[3]));
  const plotX = (u: number) => PLOT_PAD + u * PLOT_SPAN;
  const plotY = (v: number) => PLOT_PAD + ((scale.yMax - v) / scale.ySpan) * PLOT_SPAN;

  const startPt = $derived({ x: plotX(0), y: plotY(0) });
  const endPt = $derived({ x: plotX(1), y: plotY(1) });
  const p1 = $derived({ x: plotX(curve[0]), y: plotY(curve[1]) });
  const p2 = $derived({ x: plotX(curve[2]), y: plotY(curve[3]) });
  const bezierD = $derived(
    `M ${startPt.x} ${startPt.y} C ${p1.x} ${p1.y} ${p2.x} ${p2.y} ${endPt.x} ${endPt.y}`,
  );
  const bezierObj = $derived({ x1: curve[0], y1: curve[1], x2: curve[2], y2: curve[3] });
  const easedNow = $derived(sampleCubicBezier(bezierObj, time));
  const easingFrames = $derived(easingFrameValues(bezierObj));

  const speedCurve = $derived.by(() => {
    const steps = 32;
    const samples = Array.from({ length: steps + 1 }, (_, index) =>
      cubicBezierSpeed(bezierObj, index / steps),
    );
    const peak = Math.max(...samples.map((v) => Math.abs(v)), 1e-4);
    const line = samples
      .map(
        (v, index) =>
          `${index === 0 ? "M" : "L"}${plotX(index / steps)} ${plotY(v / peak)}`,
      )
      .join(" ");
    const fill = `${line} L ${plotX(1)} ${plotY(0)} L ${plotX(0)} ${plotY(0)} Z`;
    return { line, fill };
  });

  const stripUnder = (frameBottom: number) => {
    const top = frameBottom + FRAME_GAP - FRAME_TICK;
    return {
      top,
      mid: top + FRAME_STRIP / 2,
      height: top + FRAME_STRIP + FRAME_GAP - FRAME_TICK,
    };
  };

  const curveStrip = $derived(
    stripUnder(Math.max(plotY(0), PLOT_PAD + PLOT_SPAN - (FRAME_GAP - FRAME_TICK * 2))),
  );

  // Spring plot geometry
  const springPlotX = (u: number) => PLOT_PAD + u * PLOT_SPAN;
  const springPlotY = (v: number) => ((104 - v * 84) * SPRING_H) / 120;
  const springStrip = stripUnder((112 * SPRING_H) / 120);

  const springPath = $derived.by(() => {
    const steps = 180;
    const parts: string[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const at = (springSpan * i) / steps;
      const val = springValue(spring, at);
      parts.push(`${i === 0 ? "M" : "L"}${springPlotX(at / springSpan)} ${springPlotY(val)}`);
    }
    return parts.join(" ");
  });

  const springNow = $derived(springValue(spring, time * springSpan));
  const springFrames = $derived(
    Array.from({ length: EASING_PREVIEW_FRAMES }, (_, index) =>
      springValue(spring, (springSpan * index) / (EASING_PREVIEW_FRAMES - 1)),
    ),
  );

  const springSpeedCurve = $derived.by(() => {
    const steps = 32;
    const speeds = Array.from({ length: steps + 1 }, (_, index) => {
      const at = (springSpan * index) / steps;
      const step = 0.001;
      const ahead = springValue(spring, at + step);
      const behind = springValue(spring, Math.max(0, at - step));
      return (ahead - behind) / (at < step ? step : at + step - Math.max(0, at - step));
    });
    const peak = Math.max(...speeds.map((v) => Math.abs(v)), 1e-4);
    const line = speeds
      .map(
        (v, index) =>
          `${index === 0 ? "M" : "L"}${springPlotX(index / steps)} ${springPlotY(v / peak)}`,
      )
      .join(" ");
    const fill = `${line} L ${springPlotX(1)} ${springPlotY(0)} L ${springPlotX(0)} ${springPlotY(0)} Z`;
    return { line, fill };
  });

  // Preset matching
  const presetId = $derived(matchEasingPreset(bezierObj));
  const presetLabel = $derived(
    EASING_PRESET_LABELS[presetId as keyof typeof EASING_PRESET_LABELS] ??
      EASING_PRESET_LABELS.custom,
  );

  const springHit = $derived(matchSpringPreset(spring));
  const springLabel = $derived.by(() => {
    const found = SPRING_PRESET_GROUPS.flatMap((g) => g.presets).find(
      (p) => p.id === springHit,
    );
    if (!found) return "Custom";
    return locale === "en" ? found.en : found.ru;
  });

  function startHandleDrag(which: 0 | 1, event: PointerEvent) {
    if (event.button !== 0) return;
    const target = event.currentTarget;
    if (!(target instanceof SVGCircleElement)) return;
    const svg = target.ownerSVGElement;
    if (!svg) return;
    event.preventDefault();
    event.stopPropagation();

    const localPoint = (clientX: number, clientY: number) => {
      const ctm = svg.getScreenCTM();
      if (!ctm) return { x: 0, y: 0 };
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      return pt.matrixTransform(ctm.inverse());
    };

    const apply = (ev: PointerEvent) => {
      const local = localPoint(ev.clientX, ev.clientY);
      const py = (local.y - PLOT_PAD) / PLOT_SPAN;
      const other = which === 0 ? curve[3] : curve[1];
      const u = Math.min(1, Math.max(0, (local.x - PLOT_PAD) / PLOT_SPAN));
      const v = Math.round(curveValueAt(py, other) * 1000) / 1000;
      const next: CurveTuple = [...curve] as CurveTuple;
      next[which * 2] = Math.round(u * 1000) / 1000;
      next[which * 2 + 1] = v;
      onCurveChange?.(next);
    };

    apply(event);
    bindPointerDrag(event.pointerId, {
      onMove: apply,
      onEnd() {},
    });
  }

  function handleCopyCoords() {
    const text = formatBezierInput(bezierObj);
    void copyText(text);
    coordsCopied = true;
    if (copyTimer !== null) window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      coordsCopied = false;
    }, COPY_DONE_MS);
  }

  function chipClass(on: boolean): string {
    const face = on
      ? "bg-white text-black"
      : "text-white fine-hover:hover:bg-white fine-hover:hover:text-black";
    return `flex h-6 items-center rounded border border-white px-1.5 text-[14px] leading-4 transition-[color,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${face}`;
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
        <PanelIcon name="spline" class="size-5" />
        <span class="text-[14px] leading-4">{t("Движение", "Motion")}</span>
      </span>
    </header>
  {/if}

  <div class="overflow-hidden rounded-lg bg-black">
    {#if modeOptions.length > 1}
      <div class="px-1 pt-1">
        <Segment
          width="fill"
          value={activeMode}
          options={modeOptions}
          onChange={handleModeChange}
        />
      </div>
    {/if}

    <svg
      data-plot=""
      viewBox={`0 0 ${PLOT_BOX} ${activeMode === "physics" ? springStrip.height : curveStrip.height}`}
      class="block w-full touch-none"
    >
      {#if activeMode === "physics"}
        <g stroke={SILVER} opacity="0.5">
          {#each GRID_STEPS as step (step)}
            <g stroke-width="0.5">
              <line
                x1={8 + 224 * step}
                x2={8 + 224 * step}
                y1={(8 * SPRING_H) / 120}
                y2={(112 * SPRING_H) / 120}
              />
              <line
                x1="8"
                x2="232"
                y1={(8 * SPRING_H) / 120 + ((104 * SPRING_H) / 120) * step}
                y2={(8 * SPRING_H) / 120 + ((104 * SPRING_H) / 120) * step}
              />
            </g>
          {/each}
          <line
            x1="8"
            y1={(112 * SPRING_H) / 120}
            x2="232"
            y2={(8 * SPRING_H) / 120}
            stroke-width="0.75"
            stroke-dasharray="4 4"
          />
          <rect
            x="8"
            y={(8 * SPRING_H) / 120}
            width="224"
            height={(104 * SPRING_H) / 120}
            fill="none"
            stroke-width="0.75"
          />
        </g>

        {#if showSpeed}
          <g pointer-events="none">
            <path d={springSpeedCurve.fill} fill={SPEED} opacity="0.18" />
            <path d={springSpeedCurve.line} fill="none" stroke={SPEED} stroke-width="1.5" />
          </g>
        {/if}

        <line
          x1="8"
          x2="232"
          y1={springPlotY(1)}
          y2={springPlotY(1)}
          stroke={SILVER}
          stroke-dasharray="2 3"
          stroke-opacity="0.5"
        />
        <path d={springPath} fill="none" stroke={SILVER} stroke-width="1.5" />
        <circle
          cx={springPlotX(time)}
          cy={springPlotY(springNow)}
          r="4"
          fill={SILVER}
          pointer-events="none"
        />
        <g pointer-events="none" stroke={SILVER} stroke-width="1">
          {#each springFrames as val, idx (idx)}
            <line
              x1={springPlotX(val)}
              x2={springPlotX(val)}
              y1={springStrip.top + FRAME_TICK}
              y2={springStrip.top + FRAME_STRIP - FRAME_TICK}
            />
          {/each}
          <circle
            cx={springPlotX(springNow)}
            cy={springStrip.mid}
            r="3"
            fill={SILVER}
            stroke="none"
          />
        </g>
      {:else}
        <g stroke={SILVER} opacity="0.5">
          {#each GRID_STEPS as step (step)}
            <g stroke-width="0.5">
              <line x1={plotX(step)} x2={plotX(step)} y1={plotY(0)} y2={plotY(1)} />
              <line x1={plotX(0)} x2={plotX(1)} y1={plotY(step)} y2={plotY(step)} />
            </g>
          {/each}
          <rect
            x={plotX(0)}
            y={plotY(1)}
            width={plotX(1) - plotX(0)}
            height={plotY(0) - plotY(1)}
            fill="none"
            stroke-width="0.75"
          />
          <line
            x1={plotX(0)}
            y1={plotY(0)}
            x2={plotX(1)}
            y2={plotY(1)}
            stroke-width="0.75"
            stroke-dasharray="4 4"
          />
        </g>

        {#if showSpeed}
          <g pointer-events="none">
            <path d={speedCurve.fill} fill={SPEED} opacity="0.18" />
            <path d={speedCurve.line} fill="none" stroke={SPEED} stroke-width="1.5" />
          </g>
        {/if}

        <path d={bezierD} fill="none" stroke={SILVER} stroke-width="1.5" />
        <line
          x1={startPt.x}
          y1={startPt.y}
          x2={p1.x}
          y2={p1.y}
          stroke={SILVER}
          stroke-opacity="0.5"
        />
        <line
          x1={endPt.x}
          y1={endPt.y}
          x2={p2.x}
          y2={p2.y}
          stroke={SILVER}
          stroke-opacity="0.5"
        />

        <g pointer-events="none">
          <line
            x1={plotX(time)}
            x2={plotX(time)}
            y1={plotY(0)}
            y2={plotY(1)}
            stroke={SILVER}
            stroke-opacity="0.85"
          />
          <circle cx={plotX(time)} cy={plotY(easedNow)} r="4" fill={SILVER} />
        </g>

        <circle
          cx={startPt.x}
          cy={startPt.y}
          r="3"
          fill={VOID}
          stroke={SILVER}
          stroke-width="1.5"
        />
        <circle
          cx={endPt.x}
          cy={endPt.y}
          r="3"
          fill={VOID}
          stroke={SILVER}
          stroke-width="1.5"
        />

        <circle
          role="slider"
          tabindex="0"
          aria-label="P1"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(curve[0] * 100)}
          aria-valuetext={`${curve[0]}, ${curve[1]}`}
          cx={p1.x}
          cy={p1.y}
          r="5"
          fill={VOID}
          stroke={SILVER}
          stroke-width="1.5"
          class="cursor-grab"
          onpointerdown={(event) => startHandleDrag(0, event)}
        />
        <circle
          role="slider"
          tabindex="0"
          aria-label="P2"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(curve[2] * 100)}
          aria-valuetext={`${curve[2]}, ${curve[3]}`}
          cx={p2.x}
          cy={p2.y}
          r="5"
          fill={VOID}
          stroke={SILVER}
          stroke-width="1.5"
          class="cursor-grab"
          onpointerdown={(event) => startHandleDrag(1, event)}
        />

        <g pointer-events="none" stroke={SILVER} stroke-width="1">
          {#each easingFrames as val, idx (idx)}
            <line
              x1={plotX(val)}
              x2={plotX(val)}
              y1={curveStrip.top + FRAME_TICK}
              y2={curveStrip.top + FRAME_STRIP - FRAME_TICK}
            />
          {/each}
          <circle
            cx={plotX(easedNow)}
            cy={curveStrip.mid}
            r="3"
            fill={SILVER}
            stroke="none"
          />
        </g>
      {/if}
    </svg>

    <div class="flex items-center gap-1 px-1 pb-1">
      <button
        type="button"
        aria-label={playing ? t("Пауза", "Pause") : t("Воспроизвести", "Play")}
        aria-pressed={playing}
        onclick={togglePlay}
        class="flex size-6 shrink-0 items-center justify-center rounded text-white inset-ring inset-ring-white transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:bg-white fine-hover:hover:text-black motion-reduce:transition-none"
      >
        <PanelIcon name={playing ? "pause" : "play"} class="size-4" />
      </button>
      <button
        type="button"
        aria-pressed={loop}
        onclick={() => {
          loop = !loop;
        }}
        class={chipClass(loop)}
      >
        {t("Зациклить", "Loop")}
      </button>
      <button
        type="button"
        aria-pressed={showSpeed}
        onclick={() => {
          showSpeed = !showSpeed;
        }}
        class={chipClass(showSpeed)}
      >
        {t("Скорость", "Speed")}
      </button>
    </div>

    {#if activeMode === "easing"}
      <Row layout="stack">
        <span class="flex h-8 w-full items-center justify-between">
          <span class={rowLabelClass}>{t("Координаты", "Coords")}</span>
          <button
            type="button"
            aria-label={t("Копировать координаты", "Copy coordinates")}
            onclick={handleCopyCoords}
            class="flex size-6 items-center justify-center rounded text-white transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"
          >
            <PanelIcon name={coordsCopied ? "check" : "file"} class="size-5" />
          </button>
        </span>
        <span class="grid h-6 w-full grid-cols-4 gap-1 pt-1">
          {#each curve as coordVal, idx (idx)}
            <span
              class="flex h-6 min-w-0 items-center justify-center rounded px-1 inset-ring inset-ring-white"
            >
              <ValueField
                value={coordVal}
                min={idx % 2 === 0 ? 0 : -2}
                max={idx % 2 === 0 ? 1 : 2}
                step={0.01}
                ariaLabel={`c${idx + 1}`}
                onChange={(next) => {
                  const copy: CurveTuple = [...curve] as CurveTuple;
                  copy[idx] = next;
                  onCurveChange?.(copy);
                }}
              />
            </span>
          {/each}
        </span>
      </Row>

      <button
        {@attach attachEaseAnchor}
        type="button"
        onclick={() => {
          easeMenuOpen = !easeMenuOpen;
        }}
        class={`block w-full text-left ${rowMenuClass}`}
      >
        <Row>
          <span class={rowLabelClass}>{t("Кривая", "Ease")}</span>
          <span class="flex items-center gap-1">
            {presetLabel}
            <PanelIcon name="chevrons-up-down" class="size-5" />
          </span>
        </Row>
      </button>

      <FloatingMenu
        open={easeMenuOpen}
        anchor={easeAnchorEl}
        onClose={() => {
          easeMenuOpen = false;
        }}
      >
        <Menu
          groups={easePresetGroups}
          value={presetLabel}
          onChange={chooseEasePreset}
        >
          {#snippet mark(option)}
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              class="size-[14px] shrink-0 overflow-hidden"
            >
              <path
                d={easeByLabel.get(option)?.pathD ?? "M0.75 14.75L14.75 0.75"}
                fill="none"
                stroke="currentColor"
                stroke-width="1.37"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          {/snippet}
        </Menu>
      </FloatingMenu>
    {:else}
      <Row>
        <span class={rowLabelClass}>{t("Жёсткость", "Stiffness")}</span>
        <ValueField
          value={spring.stiffness}
          min={1}
          max={1000}
          step={1}
          ariaLabel={t("Жёсткость", "Stiffness")}
          onChange={(next) => onSpringChange?.({ ...spring, stiffness: next })}
        />
      </Row>
      <Row>
        <span class={rowLabelClass}>{t("Затухание", "Damping")}</span>
        <ValueField
          value={spring.damping}
          min={0}
          max={100}
          step={0.5}
          ariaLabel={t("Затухание", "Damping")}
          onChange={(next) => onSpringChange?.({ ...spring, damping: next })}
        />
      </Row>
      <Row>
        <span class={rowLabelClass}>{t("Масса", "Mass")}</span>
        <ValueField
          value={spring.mass}
          min={0.1}
          max={10}
          step={0.1}
          ariaLabel={t("Масса", "Mass")}
          onChange={(next) => onSpringChange?.({ ...spring, mass: next })}
        />
      </Row>
      <Row>
        <span class={rowLabelClass}>{t("Длительность", "Duration")}</span>
        <span class="font-mono text-[14px] tabular-nums text-white/50">
          {springSettle} ms
        </span>
      </Row>

      <button
        {@attach attachSpringAnchor}
        type="button"
        onclick={() => {
          springMenuOpen = !springMenuOpen;
        }}
        class={`block w-full text-left ${rowMenuClass}`}
      >
        <Row>
          <span class={rowLabelClass}>{t("Пресет", "Preset")}</span>
          <span class="flex items-center gap-1">
            {springLabel}
            <PanelIcon name="chevrons-up-down" class="size-5" />
          </span>
        </Row>
      </button>

      <FloatingMenu
        open={springMenuOpen}
        anchor={springAnchorEl}
        onClose={() => {
          springMenuOpen = false;
        }}
      >
        <Menu
          groups={springPresetGroups}
          value={springLabel}
          onChange={chooseSpringPreset}
        />
      </FloatingMenu>
    {/if}
  </div>
</section>
