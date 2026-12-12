<script lang="ts">
  import type { Snippet } from "svelte";
  import {
    DOCK_INSET,
    PANEL_HEIGHT_MIN,
    bindPointerDrag,
    getPrefersReducedMotion,
    lockPanelTextSelect,
    rubberBand,
    springTo,
    subscribeReducedMotion,
    trackVelocity,
    type PanelIconName,
    type PanelTheme,
  } from "../../core";
  import { reveal, windowFade } from "./transitions";
  import PanelIcon from "./PanelIcon.svelte";

  const MIN_WIDTH_DEFAULT = 296;

  interface Props {
    open?: boolean;
    title?: string;
    icon?: PanelIconName;
    note?: string;
    onClose?: () => void;
    width?: number;
    height?: number;
    minWidth?: number;
    maxWidth?: number;
    minHeight?: number;
    maxHeight?: number;
    resizable?: boolean;
    onResize?: (next: { width?: number; height?: number }) => void;
    initialX?: number;
    initialY?: number;
    resetKey?: number;
    contained?: boolean;
    theme?: PanelTheme;
    locale?: "ru" | "en";
    class?: string;
    headerExtra?: Snippet;
    footer?: Snippet;
    footerVisible?: boolean;
    overlay?: Snippet;
    children?: Snippet;
  }

  let {
    open = true,
    title,
    icon,
    note,
    onClose,
    width = MIN_WIDTH_DEFAULT,
    height,
    minWidth = MIN_WIDTH_DEFAULT,
    maxWidth,
    minHeight = PANEL_HEIGHT_MIN,
    maxHeight,
    resizable = true,
    onResize,
    initialX,
    initialY,
    resetKey = 0,
    contained = false,
    theme,
    locale = "ru",
    class: className = "",
    headerExtra,
    footer,
    footerVisible = true,
    overlay,
    children,
  }: Props = $props();

  let rootEl = $state<HTMLDivElement | null>(null);
  let headerEl = $state<HTMLElement | null>(null);
  let bodyEl = $state<HTMLDivElement | null>(null);
  let footerEl = $state<HTMLDivElement | null>(null);
  let reduce = $state(getPrefersReducedMotion());
  let draggedPos = $state<{ x: number; y: number } | null>(null);
  let liveWidth = $state<number | undefined>();
  let heightCap = $state<number | undefined>();
  let chrome = $state(0);
  let frameW = $state(0);
  let frameH = $state(0);

  let flight: { stop: () => void } | null = null;
  let posRef: { x: number; y: number; w: number; h: number } | null = null;

  const widthCap = $derived(maxWidth ?? minWidth * 2);
  const screenMaxWidth = $derived(
    frameW > 0 ? Math.max(0, frameW - DOCK_INSET * 2) : widthCap,
  );
  const screenMaxHeight = $derived(
    frameH > 0 ? Math.max(0, frameH - DOCK_INSET * 2) : undefined,
  );
  const effectiveWidth = $derived.by(() => {
    const limit = Math.min(widthCap, screenMaxWidth);
    const requested = liveWidth ?? width;
    return Math.min(limit, Math.max(Math.min(minWidth, limit), requested));
  });
  const heightLimit = $derived.by(() => {
    const parts = [maxHeight, heightCap, screenMaxHeight].filter(
      (value): value is number => value != null && Number.isFinite(value),
    );
    if (parts.length === 0) return undefined;
    return Math.min(...parts);
  });
  const bodyMax = $derived(
    heightLimit == null ? undefined : Math.max(0, heightLimit - chrome),
  );
  const effectiveX = $derived(draggedPos?.x ?? initialX);
  const effectiveY = $derived(draggedPos?.y ?? initialY);
  const isFixed = $derived(
    draggedPos !== null || initialX !== undefined || initialY !== undefined,
  );
  const hasHeader = $derived(
    title !== undefined ||
      icon !== undefined ||
      onClose !== undefined ||
      headerExtra !== undefined,
  );
  const closeAriaLabel = $derived(locale === "en" ? "Close" : "Закрыть");

  $effect(() => {
    reduce = getPrefersReducedMotion();
    return subscribeReducedMotion(() => {
      reduce = getPrefersReducedMotion();
    });
  });

  $effect(() => {
    const el = rootEl;
    if (!el) return;
    const read = () => {
      const box = readContainerBox();
      frameW = box.vw;
      frameH = box.vh;
    };
    read();
    const target = getContainer() ?? document.documentElement;
    const observer = new ResizeObserver(read);
    observer.observe(target);
    return () => observer.disconnect();
  });

  $effect(() => {
    const el = rootEl;
    if (!el || !isFixed || frameW <= 0 || frameH <= 0) return;
    const w = effectiveWidth;
    const h = el.offsetHeight;
    const x = effectiveX;
    const y = effectiveY;
    if (x == null || y == null || h <= 0) return;
    const maxX = Math.max(DOCK_INSET, frameW - w - DOCK_INSET);
    const maxY = Math.max(DOCK_INSET, frameH - h - DOCK_INSET);
    const nextX = Math.min(maxX, Math.max(DOCK_INSET, x));
    const nextY = Math.min(maxY, Math.max(DOCK_INSET, y));
    if (Math.abs(nextX - x) < 1 && Math.abs(nextY - y) < 1) return;
    draggedPos = { x: nextX, y: nextY };
  });

  $effect(() => {
    liveWidth = width;
  });

  $effect(() => {
    heightCap = height;
  });

  $effect(() => {
    const header = headerEl;
    const body = bodyEl;
    const footer = footerEl;
    const read = () => {
      const margin = body ? Number.parseFloat(getComputedStyle(body).marginTop) || 0 : 0;
      chrome = (header?.offsetHeight ?? 0) + (footer?.offsetHeight ?? 0) + margin;
    };
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    if (header) observer.observe(header);
    if (footer) observer.observe(footer);
    return () => observer.disconnect();
  });

  $effect(() => {
    void resetKey;
    flight?.stop();
    flight = null;
    posRef = null;
    draggedPos = null;
  });

  $effect(() => {
    return () => {
      flight?.stop();
      flight = null;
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
        vw: container.clientWidth,
        vh: container.clientHeight,
        originLeft: rect.left + container.clientLeft,
        originTop: rect.top + container.clientTop,
      };
    }
    return {
      vw: typeof window === "undefined" ? 1280 : window.innerWidth,
      vh: typeof window === "undefined" ? 800 : window.innerHeight,
      originLeft: 0,
      originTop: 0,
    };
  }

  function screenWidthLimit(left: number, right: number, fromLeft: boolean, vw: number) {
    const room = fromLeft ? right - DOCK_INSET : vw - DOCK_INSET - left;
    return Math.max(0, room);
  }

  function limits(w: number, h: number) {
    const { vw, vh } = readContainerBox();
    return {
      minX: DOCK_INSET,
      maxX: Math.max(DOCK_INSET, vw - w - DOCK_INSET),
      minY: DOCK_INSET,
      maxY: Math.max(DOCK_INSET, vh - h - DOCK_INSET),
    };
  }

  function paintPos(next: { x: number; y: number; w: number; h: number }) {
    posRef = next;
    draggedPos = { x: next.x, y: next.y };
  }

  function handleMovePointerDown(event: PointerEvent) {
    if (event.button !== 0 || !rootEl) return;
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest(
        "button, input, textarea, a, [data-panel-no-move], [data-plot], [data-row], [data-section], [data-sort-id], [data-grip], [data-panel-resize], [role='slider'], [data-color-drag]",
      )
    ) {
      return;
    }

    const el = rootEl;
    flight?.stop();
    flight = null;

    const rect = el.getBoundingClientRect();
    const startBox = readContainerBox();
    const edge = event.clientY - rect.top <= 12;
    const originX = event.clientX;
    const originY = event.clientY;
    const offsetX = originX - rect.left;
    const offsetY = originY - rect.top;
    const speed = trackVelocity();
    speed.sample(rect.left - startBox.originLeft, rect.top - startBox.originTop);
    let moving = false;

    if (edge) event.preventDefault();

    bindPointerDrag(event.pointerId, {
      onMove(ev) {
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        const liveBox = readContainerBox();
        const rawX = ev.clientX - offsetX - liveBox.originLeft;
        const rawY = ev.clientY - offsetY - liveBox.originTop;
        speed.sample(rawX, rawY);
        if (
          !moving &&
          !edge &&
          Math.hypot(ev.clientX - originX, ev.clientY - originY) < 4
        ) {
          return;
        }
        const box = limits(w, h);
        const next = {
          x: rubberBand(rawX, box.minX, box.maxX),
          y: rubberBand(rawY, box.minY, box.maxY),
          w,
          h,
        };
        if (!moving) {
          moving = true;
          lockPanelTextSelect(el, ev.pointerId);
        }
        paintPos(next);
      },
      onEnd() {
        delete document.documentElement.dataset.panelMoving;
        const live = posRef;
        if (!moving || !live) return;
        const box = limits(live.w, live.h);
        const x = Math.min(box.maxX, Math.max(box.minX, live.x));
        const y = Math.min(box.maxY, Math.max(box.minY, live.y));
        const velocity = speed.read();
        if (x === live.x && y === live.y) {
          paintPos(live);
          return;
        }
        flight = springTo(
          live.x,
          live.y,
          x,
          y,
          reduce ? 0 : velocity.x,
          reduce ? 0 : velocity.y,
          reduce,
          (nx, ny) => paintPos({ ...live, x: nx, y: ny }),
          () => {
            flight = null;
            paintPos({ ...live, x, y });
          },
        );
      },
    });
  }

  function startResize(
    edge: "y" | "xy-nesw" | "xy-nwse",
    event: PointerEvent,
  ) {
    if (!resizable || event.button !== 0 || !rootEl) return;
    event.preventDefault();
    event.stopPropagation();
    flight?.stop();
    flight = null;

    const el = rootEl;
    const rect = el.getBoundingClientRect();
    const cbox = readContainerBox();
    const originX = event.clientX;
    const originY = event.clientY;
    const startW = rect.width;
    const startH = rect.height;
    const startLeft = rect.left - cbox.originLeft;
    const startTop = rect.top - cbox.originTop;
    const startRight = rect.right - cbox.originLeft;
    const fromLeft = edge === "xy-nesw";
    const fromRight = edge === "xy-nwse";
    const vh = cbox.vh;
    const room = Math.max(minHeight, vh - startTop - DOCK_INSET);
    const capH = maxHeight !== undefined ? Math.min(maxHeight, room) : room;
    const pinned = draggedPos !== null || initialX !== undefined || initialY !== undefined;
    const screenMax = screenWidthLimit(startLeft, startRight, fromLeft, cbox.vw);

    const clampW = (w: number) => {
      const limit = Math.min(widthCap, screenMax);
      return Math.min(limit, Math.max(Math.min(minWidth, limit), w));
    };
    const clampH = (h: number) => Math.min(capH, Math.max(minHeight, h));

    document.documentElement.dataset.panelResizing = edge;

    const apply = (w: number, h: number, commitHeight: boolean) => {
      const nextW = Math.round(clampW(w));
      const nextH = Math.round(clampH(h));
      const patch: { width?: number; height?: number } = {};
      if (commitHeight) {
        heightCap = nextH;
        patch.height = nextH;
      }
      if (fromLeft || fromRight) {
        liveWidth = nextW;
        patch.width = nextW;
      }
      if (fromLeft && pinned) {
        paintPos({
          x: startRight - nextW,
          y: posRef?.y ?? startTop,
          w: nextW,
          h: nextH,
        });
      }
      onResize?.(patch);
    };

    bindPointerDrag(event.pointerId, {
      onMove(ev) {
        const rawW = fromLeft
          ? startW - (ev.clientX - originX)
          : fromRight
            ? startW + (ev.clientX - originX)
            : startW;
        const dy = ev.clientY - originY;
        apply(rawW, startH + dy, Math.abs(dy) >= 1);
      },
      onEnd() {
        delete document.documentElement.dataset.panelResizing;
      },
    });
  }

  const windowStyle = $derived.by(() => {
    const parts = [
      "font-family: var(--sp-font-areal)",
      "font-weight: 400",
      "letter-spacing: normal",
      `width: ${effectiveWidth}px`,
      `min-width: ${minWidth}px`,
      `max-width: ${widthCap}px`,
      "height: fit-content",
    ];
    if (heightLimit !== undefined) {
      parts.push(`max-height: ${heightLimit}px`);
    }
    if (isFixed) {
      parts.push(`position: ${contained ? "absolute" : "fixed"}`);
      parts.push("z-index: 95");
      if (effectiveX !== undefined) parts.push(`left: ${effectiveX}px`);
      if (effectiveY !== undefined) parts.push(`top: ${effectiveY}px`);
    }
    return parts.join("; ");
  });
</script>

{#if open}
  <div
    transition:windowFade|global
    bind:this={rootEl}
    data-chrome=""
    data-new-ui=""
    data-settings-panel=""
    data-panel-theme={theme}
    class={`pointer-events-auto relative flex shrink-0 flex-col rounded-2xl bg-white text-black ${className}`}
    style={windowStyle}
  >
    <div
      data-panel-move=""
      role="presentation"
      class="absolute inset-x-0 -top-4 z-20 h-6 cursor-grab touch-none"
      onpointerdown={handleMovePointerDown}
    ></div>

    {#if hasHeader}
      <header
        bind:this={headerEl}
        data-panel-move=""
        role="presentation"
        class="flex shrink-0 cursor-grab items-center justify-between gap-1 px-2 pt-2 pb-0.5 select-none touch-none"
        onpointerdown={handleMovePointerDown}
      >
        <span class="flex h-5 min-w-0 flex-1 items-center gap-1">
          {#if icon}
            <PanelIcon name={icon} />
          {/if}
          {#if title !== undefined}
            <span class="min-w-0 flex-1 truncate text-[14px] leading-4">{title}</span>
          {/if}
        </span>
        {#if note !== undefined}
          <span class="shrink-0 text-[11px] leading-3 tabular-nums text-black/50">{note}</span>
        {/if}
        {#if headerExtra}
          <span data-panel-no-move="" class="flex shrink-0 items-center gap-1">
            {@render headerExtra()}
          </span>
        {/if}
        {#if onClose}
          <button
            type="button"
            data-panel-no-move=""
            aria-label={closeAriaLabel}
            onclick={onClose}
            class="flex size-5 shrink-0 items-center justify-center rounded text-black sp-header-button"
          >
            <PanelIcon name="x" />
          </button>
        {/if}
      </header>
    {/if}

    <div
      bind:this={bodyEl}
      class={`${hasHeader ? "mt-1" : "pt-2"} min-h-0 min-w-0 overflow-x-clip overflow-y-auto overscroll-y-contain px-2 pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden`}
      style={bodyMax !== undefined ? `max-height: ${bodyMax}px` : undefined}
    >
      {#if children}
        {@render children()}
      {/if}
    </div>

    {#if footer && footerVisible}
      <div transition:reveal bind:this={footerEl} class="shrink-0 p-2 empty:hidden">
        {@render footer()}
      </div>
    {/if}

    {#if overlay}
      {@render overlay()}
    {/if}

    {#if resizable}
      <div
        data-panel-resize="y"
        role="presentation"
        class="absolute inset-x-4 -bottom-4 z-40 h-6 cursor-ns-resize touch-none"
        onpointerdown={(event) => startResize("y", event)}
      ></div>
      <div
        data-panel-resize="xy-nesw"
        role="presentation"
        class="absolute -bottom-4 -left-4 z-40 size-11 cursor-nesw-resize touch-none"
        onpointerdown={(event) => startResize("xy-nesw", event)}
      ></div>
      <div
        data-panel-resize="xy-nwse"
        role="presentation"
        class="absolute -right-4 -bottom-4 z-40 size-11 cursor-nwse-resize touch-none"
        onpointerdown={(event) => startResize("xy-nwse", event)}
      ></div>
    {/if}
  </div>
{/if}
