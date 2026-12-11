<script lang="ts">
  import { SCRUB_MAX_TICK_STOPS, bindPointerDrag, type Copy } from "../../core";
  import { trimNum } from "./tokens";

  export interface TrackTickStop {
    value: number;
    label?: Copy | string;
  }

  interface Props {
    min: number;
    max: number;
    value?: number;
    onChange?: (next: number) => void;
    from?: number;
    to?: number;
    onRangeChange?: (from: number, to: number) => void;
    step?: number;
    tickStops?: readonly TrackTickStop[];
    tickSnap?: boolean;
    home?: number;
    homeEnd?: number;
    ariaLabel?: string;
  }

  let {
    min,
    max,
    value,
    onChange,
    from,
    to,
    onRangeChange,
    step,
    tickStops,
    tickSnap = true,
    home,
    homeEnd,
    ariaLabel,
  }: Props = $props();

  const handleSize = 4;
  const handleInset = 2;
  const handleTravel = handleInset * 2 + handleSize;

  let startCaptionW = $state(0);
  let endCaptionW = $state(0);
  let combinedCaptionW = $state(0);

  const dual = $derived(from !== undefined && to !== undefined);
  const start = $derived(dual ? (from as number) : (value ?? min));
  const end = $derived(dual ? (to as number) : start);
  const span = $derived(max - min || 1);

  function toRatio(v: number): number {
    return Math.min(1, Math.max(0, (v - min) / span));
  }

  function handleLeft(ratio: number): string {
    return `calc(${handleInset}px + (100% - ${handleTravel}px) * ${ratio})`;
  }

  function tickLeft(ratio: number): string {
    return `calc(3px + (100% - ${handleTravel}px) * ${ratio})`;
  }

  function valueLeft(ratio: number): string {
    return `calc(4px + (100% - ${handleTravel}px) * ${ratio})`;
  }

  function captionStyle(center: string, width: number): string {
    return width > 0
      ? `left: clamp(0px, calc(${center} - ${width / 2}px), calc(100% - ${width}px));`
      : `left: ${center};`;
  }

  const marks = $derived.by(() => {
    if (tickStops && tickStops.length > 0) {
      return tickStops
        .map((stop) => stop.value)
        .filter((v) => v >= min && v <= max);
    }
    if (step == null || step <= 0 || max <= min) return [];
    const count = Math.round((max - min) / step) + 1;
    if (count < 2 || count > SCRUB_MAX_TICK_STOPS) return [];
    return Array.from({ length: count }, (_, index) =>
      Number((min + index * step).toFixed(6)),
    );
  });

  const startRatio = $derived(toRatio(start));
  const endRatio = $derived(toRatio(end));
  const handlesClose = $derived(dual && Math.abs(endRatio - startRatio) < 0.22);
  const captionRatios = $derived(
    dual ? (handlesClose ? [(startRatio + endRatio) / 2] : [startRatio, endRatio]) : [startRatio],
  );
  const showMin = $derived(captionRatios.every((ratio) => ratio > 0.18));
  const showMax = $derived(captionRatios.every((ratio) => ratio < 0.82));

  function onFill(ratio: number): boolean {
    if (!dual) return ratio < startRatio - 0.001;
    const low = Math.min(startRatio, endRatio);
    const high = Math.max(startRatio, endRatio);
    return ratio > low + 0.001 && ratio < high - 0.001;
  }

  function markHidden(mark: number): boolean {
    const onMark = (current: number) => Math.abs(current - mark) < 0.001;
    return onMark(start) || (dual && onMark(end));
  }

  function valueFromX(clientX: number, el: HTMLDivElement): number {
    const rect = el.getBoundingClientRect();
    const border = (rect.width - el.clientWidth) / 2;
    const inner = el.clientWidth;
    const travelPx = Math.max(inner - handleTravel, 1);
    const origin = handleInset + handleSize / 2;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left - border - origin) / travelPx));
    const raw = min + ratio * span;
    if (marks.length > 0 && tickSnap) {
      return marks.reduce((best, stop) =>
        Math.abs(stop - raw) < Math.abs(best - raw) ? stop : best,
      );
    }
    if (step != null && step > 0) {
      const snapped = min + Math.round((raw - min) / step) * step;
      return Math.min(max, Math.max(min, Number(snapped.toFixed(6))));
    }
    return Math.min(max, Math.max(min, Math.round(raw)));
  }

  function handlePointerDown(event: PointerEvent & { currentTarget: HTMLDivElement }) {
    if (event.button !== 0) return;
    event.preventDefault();
    const el = event.currentTarget;
    let liveFrom = start;
    let liveTo = end;

    const firstValue = valueFromX(event.clientX, el);
    const which: "start" | "end" =
      !dual || Math.abs(firstValue - liveFrom) <= Math.abs(firstValue - liveTo)
        ? "start"
        : "end";

    const commit = (next: number) => {
      if (!dual) {
        liveFrom = next;
        liveTo = next;
        onChange?.(next);
        return;
      }
      if (which === "start") {
        liveFrom = Math.min(next, liveTo);
      } else {
        liveTo = Math.max(next, liveFrom);
      }
      onRangeChange?.(liveFrom, liveTo);
    };

    commit(firstValue);
    bindPointerDrag(event.pointerId, {
      onMove(ev) {
        commit(valueFromX(ev.clientX, el));
      },
      onEnd() {},
    });
  }

  const fillStyle = $derived(
    dual
      ? `left: calc((100% - ${handleTravel}px) * ${toRatio(Math.min(start, end))}); width: calc((100% - ${handleTravel}px) * ${Math.abs(endRatio - startRatio)} + ${handleTravel}px);`
      : `left: 0px; width: calc((100% - ${handleTravel}px) * ${startRatio} + ${handleTravel}px);`,
  );

  const captionClass =
    "pointer-events-none absolute top-0 text-[11px] leading-3 whitespace-nowrap tabular-nums text-white/50";
</script>

<div class="flex w-full flex-col gap-1">
  <div
    role="slider"
    tabindex="0"
    aria-label={ariaLabel ?? (dual ? "Диапазон" : "Значение")}
    aria-valuemin={min}
    aria-valuemax={max}
    aria-valuenow={start}
    aria-valuetext={dual ? `${trimNum(start)}–${trimNum(end)}` : trimNum(start)}
    onpointerdown={handlePointerDown}
    class="relative isolate box-border h-6 cursor-ew-resize touch-none overflow-hidden rounded inset-ring inset-ring-white select-none"
  >
    <div
      class="pointer-events-none absolute inset-y-0 rounded bg-white"
      style={fillStyle}
    ></div>

    {#each marks as mark (mark)}
      <span
        class="pointer-events-none absolute top-2 h-2 w-0.5 rounded-[1px] bg-white/50"
        style={`left: ${tickLeft(toRatio(mark))}; opacity: ${markHidden(mark) ? 0 : 1};`}
      ></span>
    {/each}

    {#if home != null && home >= min && home <= max}
      {@const ratio = toRatio(home)}
      <span
        class={`pointer-events-none absolute top-1 h-4 w-0.5 rounded-[1px] ${onFill(ratio) ? "bg-black" : "bg-white"}`}
        style={`left: ${tickLeft(ratio)}; opacity: ${markHidden(home) ? 0 : 1};`}
      ></span>
    {/if}

    {#if dual && homeEnd != null && homeEnd >= min && homeEnd <= max}
      {@const ratio = toRatio(homeEnd)}
      <span
        class={`pointer-events-none absolute top-1 h-4 w-0.5 rounded-[1px] ${onFill(ratio) ? "bg-black" : "bg-white"}`}
        style={`left: ${tickLeft(ratio)}; opacity: ${markHidden(homeEnd) ? 0 : 1};`}
      ></span>
    {/if}

    <span
      class="pointer-events-none absolute top-[3px] h-[18px] w-1 rounded-[1px] bg-black"
      style={`left: ${handleLeft(startRatio)};`}
    ></span>

    {#if dual}
      <span
        class="pointer-events-none absolute top-[3px] h-[18px] w-1 rounded-[1px] bg-black"
        style={`left: ${handleLeft(endRatio)};`}
      ></span>
    {/if}
  </div>

  <div aria-hidden="true" class="relative h-4">
    <span class={`${captionClass} left-1 ${showMin ? "" : "opacity-0"}`}>{trimNum(min)}</span>

    {#if handlesClose}
      <span
        bind:offsetWidth={combinedCaptionW}
        class={captionClass}
        style={captionStyle(valueLeft((startRatio + endRatio) / 2), combinedCaptionW)}
      >
        {trimNum(start)}–{trimNum(end)}
      </span>
    {:else}
      <span
        bind:offsetWidth={startCaptionW}
        class={captionClass}
        style={captionStyle(valueLeft(startRatio), startCaptionW)}
      >
        {trimNum(start)}
      </span>
      {#if dual}
        <span
          bind:offsetWidth={endCaptionW}
          class={captionClass}
          style={captionStyle(valueLeft(endRatio), endCaptionW)}
        >
          {trimNum(end)}
        </span>
      {/if}
    {/if}

    <span class={`${captionClass} right-1 ${showMax ? "" : "opacity-0"}`}>{trimNum(max)}</span>
  </div>
</div>
