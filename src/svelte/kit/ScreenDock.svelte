<script lang="ts">
  import type { Snippet } from "svelte";
  import {
    DOCK_DRAG_PX,
    DOCK_INSET,
    bindPointerDrag,
    dockPosForCorner,
    getPrefersReducedMotion,
    lockPanelTextSelect,
    nearestDockCorner,
    projectPoint,
    rubberBand,
    springTo,
    subscribeReducedMotion,
    trackVelocity,
    type DockCorner,
    type PanelIconName,
    type PanelTheme,
  } from "../../core";
  import PanelIcon from "./PanelIcon.svelte";

  export interface DockAnchor {
    x: number;
    y: number;
    w: number;
    h: number;
    corner: DockCorner;
  }

  interface Props {
    corner?: DockCorner;
    onCornerChange?: (corner: DockCorner) => void;
    onAnchor?: (anchor: DockAnchor) => void;
    hidden?: boolean;
    contained?: boolean;
    theme?: PanelTheme;
    locale?: "ru" | "en";
    settingsOpen?: boolean;
    onToggleSettings?: () => void;
    sceneOpen?: boolean;
    sceneIcon?: PanelIconName;
    sceneLabel?: string;
    onToggleScene?: () => void;
    changedCount?: number;
    onReset?: () => void;
    onCopy?: () => void;
    copied?: boolean;
    onCopyLink?: () => void;
    linkCopied?: boolean;
    showSearch?: boolean;
    searchOpen?: boolean;
    searchQuery?: string;
    onSearchOpenChange?: (open: boolean) => void;
    onSearchChange?: (query: string) => void;
    showTimeline?: boolean;
    timelineOpen?: boolean;
    onToggleTimeline?: () => void;
    showMotion?: boolean;
    motionOpen?: boolean;
    onToggleMotion?: () => void;
    showAxis?: boolean;
    axisOpen?: boolean;
    onToggleAxis?: () => void;
    showPalette?: boolean;
    paletteOpen?: boolean;
    onTogglePalette?: () => void;
    toast?: Snippet;
    children?: Snippet;
  }

  let {
    corner = "top-center",
    onCornerChange,
    onAnchor,
    hidden = false,
    contained = false,
    theme,
    locale = "ru",
    settingsOpen = false,
    onToggleSettings,
    sceneOpen = false,
    sceneIcon = "sliders-horizontal",
    sceneLabel,
    onToggleScene,
    changedCount = 0,
    onReset,
    onCopy,
    copied = false,
    onCopyLink,
    linkCopied = false,
    showSearch = false,
    searchOpen = false,
    searchQuery = "",
    onSearchOpenChange,
    onSearchChange,
    showTimeline = false,
    timelineOpen = false,
    onToggleTimeline,
    showMotion = false,
    motionOpen = false,
    onToggleMotion,
    showAxis = false,
    axisOpen = false,
    onToggleAxis,
    showPalette = false,
    paletteOpen = false,
    onTogglePalette,
    toast,
    children,
  }: Props = $props();

  let barEl = $state<HTMLDivElement | null>(null);
  let searchEl = $state<HTMLInputElement | null>(null);
  let activeCorner = $derived<DockCorner>(corner);
  let pos = $state({ x: DOCK_INSET, y: DOCK_INSET, w: 180, h: 36 });
  let placed = $state(false);
  let dragging = $state(false);
  let reduce = $state(getPrefersReducedMotion());

  let moved = false;
  let draggingRef = false;
  let flight: { stop: () => void } | null = null;
  let speed = trackVelocity();
  let posRef = { x: DOCK_INSET, y: DOCK_INSET, w: 180, h: 36 };

  function t(ru: string, en: string): string {
    return locale === "en" ? en : ru;
  }

  function readBarSize() {
    return {
      w: barEl?.offsetWidth ?? 180,
      h: barEl?.offsetHeight ?? 36,
    };
  }

  function getContainer(): HTMLElement | null {
    if (!contained || !barEl) return null;
    const parent = barEl.offsetParent;
    if (parent instanceof HTMLElement) return parent;
    return barEl.parentElement;
  }

  function readBounds() {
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

  function paint(x: number, y: number, w: number, h: number) {
    posRef = { x, y, w, h };
    if (barEl) {
      barEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  }

  function commit(x: number, y: number, w: number, h: number, at: DockCorner) {
    activeCorner = at;
    paint(x, y, w, h);
    pos = { x, y, w, h };
  }

  $effect(() => {
    reduce = getPrefersReducedMotion();
    return subscribeReducedMotion(() => {
      reduce = getPrefersReducedMotion();
    });
  });

  $effect(() => {
    if (!barEl) return;
    const targetCorner = activeCorner;
    const container = getContainer();

    const placeNow = () => {
      if (draggingRef) return;
      const { w, h } = readBarSize();
      const { vw, vh } = readBounds();
      const next = dockPosForCorner(
        targetCorner,
        w,
        vw,
        vh,
        h,
        DOCK_INSET,
      );
      commit(next.x, next.y, w, h, targetCorner);
      placed = true;
    };

    placeNow();
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(placeNow) : null;
    observer?.observe(barEl);
    if (container) observer?.observe(container);
    window.addEventListener("resize", placeNow);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", placeNow);
    };
  });

  $effect(() => {
    if (!placed) return;
    onAnchor?.({ ...pos, corner: activeCorner });
  });

  $effect(() => {
    return () => {
      flight?.stop();
      flight = null;
    };
  });

  function settle(useVelocity: boolean) {
    const { w, h } = readBarSize();
    const { vw, vh } = readBounds();
    const live = posRef;
    const velocity = useVelocity ? speed.read() : { x: 0, y: 0 };
    const aimed =
      !useVelocity || reduce
        ? live
        : projectPoint(live.x, live.y, velocity.x, velocity.y);
    const next = nearestDockCorner(
      aimed.x,
      aimed.y,
      w,
      vw,
      vh,
      h,
      DOCK_INSET,
    );
    const snapped = dockPosForCorner(
      next,
      w,
      vw,
      vh,
      h,
      DOCK_INSET,
    );
    draggingRef = true;
    const finish = () => {
      draggingRef = false;
      flight = null;
      commit(snapped.x, snapped.y, w, h, next);
      onCornerChange?.(next);
    };
    flight = springTo(
      live.x,
      live.y,
      snapped.x,
      snapped.y,
      reduce ? 0 : velocity.x,
      reduce ? 0 : velocity.y,
      reduce,
      (x, y) => paint(x, y, w, h),
      finish,
    );
  }

  function handlePointerDown(event: PointerEvent) {
    if (event.button !== 0 || !barEl) return;
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest("button, a, input, textarea, select, label")
    ) {
      return;
    }
    const caught = flight !== null;
    flight?.stop();
    flight = null;
    draggingRef = caught;
    moved = false;
    const originX = event.clientX;
    const originY = event.clientY;
    const rect = barEl.getBoundingClientRect();
    const startBox = readBounds();
    const offsetX = originX - rect.left;
    const offsetY = originY - rect.top;
    speed = trackVelocity();
    speed.sample(rect.left - startBox.originLeft, rect.top - startBox.originTop);

    bindPointerDrag(event.pointerId, {
      onMove(ev) {
        const liveBox = readBounds();
        const rawX = ev.clientX - offsetX - liveBox.originLeft;
        const rawY = ev.clientY - offsetY - liveBox.originTop;
        speed.sample(rawX, rawY);
        if (
          !moved &&
          Math.hypot(ev.clientX - originX, ev.clientY - originY) < DOCK_DRAG_PX
        ) {
          return;
        }
        if (!moved) {
          moved = true;
          draggingRef = true;
          dragging = true;
          if (barEl) lockPanelTextSelect(barEl, ev.pointerId);
        }
        const { w, h } = readBarSize();
        const maxX = Math.max(DOCK_INSET, liveBox.vw - w - DOCK_INSET);
        const maxY = Math.max(DOCK_INSET, liveBox.vh - h - DOCK_INSET);
        paint(
          rubberBand(rawX, DOCK_INSET, maxX),
          rubberBand(rawY, DOCK_INSET, maxY),
          w,
          h,
        );
      },
      onEnd() {
        delete document.documentElement.dataset.panelMoving;
        dragging = false;
        if (!moved) {
          if (caught) settle(false);
          else draggingRef = false;
          return;
        }
        settle(true);
      },
    });
  }

  function handleClickCapture(event: MouseEvent) {
    if (!moved) return;
    event.preventDefault();
    event.stopPropagation();
    moved = false;
  }

  function toggleSearch() {
    if (searchOpen) {
      onSearchChange?.("");
      onSearchOpenChange?.(false);
      return;
    }
    if (!sceneOpen) onToggleScene?.();
    onSearchOpenChange?.(true);
    window.setTimeout(() => searchEl?.focus(), 0);
  }

  const swapClass = $derived(
    reduce
      ? ""
      : "transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
  );
  const expandClass = $derived(
    reduce
      ? ""
      : "transition-[grid-template-columns,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
  );
  const hasClusterItems = $derived(
    Boolean(onReset) || Boolean(onCopy) || Boolean(onCopyLink) || showSearch,
  );
  const clusterExpanded = $derived(sceneOpen && hasClusterItems);
  const searchExpanded = $derived(showSearch && sceneOpen && searchOpen);
  const hasBuiltInCluster = $derived(Boolean(onToggleScene) || showSearch);
</script>

{#snippet dockButton(
  name: PanelIconName,
  label: string,
  active: boolean,
  onclick?: () => void,
  disabled = false,
  badge?: number,
)}
  {@const showCloseHover = active && !disabled}
  <span class={`relative ${badge !== undefined ? "z-10" : ""}`}>
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      {disabled}
      {onclick}
      class={`group/dock flex size-7 items-center justify-center rounded ${
        disabled
          ? "text-black/50"
          : active
            ? "bg-black text-white"
            : "text-black fine-hover:hover:inset-ring fine-hover:hover:inset-ring-black"
      }`}
    >
      <span class="relative size-5">
        <PanelIcon
          {name}
          style="transform: translateZ(0)"
          class={`absolute inset-0 size-5 ${swapClass} ${
            showCloseHover
              ? `fine-hover:group-hover/dock:opacity-0 ${reduce ? "" : "fine-hover:group-hover/dock:scale-90"}`
              : ""
          }`}
        />
        {#if showCloseHover}
          <PanelIcon
            name="x"
            style="transform: translateZ(0)"
            class={`absolute inset-0 size-5 opacity-0 ${swapClass} fine-hover:group-hover/dock:opacity-100 ${
              reduce ? "" : "scale-90 fine-hover:group-hover/dock:scale-100"
            }`}
          />
        {/if}
      </span>
    </button>
    {#if badge !== undefined && badge > 0}
      <span
        class="pointer-events-none absolute top-[-7px] left-[21px] flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-black px-1 text-[10px] leading-none tabular-nums text-white"
      >
        {badge}
      </span>
    {/if}
  </span>
{/snippet}

<div
  bind:this={barEl}
  data-chrome=""
  data-dock-bar=""
  data-new-ui=""
  data-settings-panel=""
  data-panel-theme={theme}
  aria-hidden={hidden || undefined}
  class={`${contained ? "absolute" : "fixed"} z-[100] flex h-9 touch-none items-center gap-1 rounded-lg bg-white p-1 ${
    hidden ? "pointer-events-none" : ""
  } ${dragging ? "cursor-grabbing select-none" : "cursor-grab"}`}
  style={`font-family: var(--sp-font-areal); font-weight: 400; letter-spacing: normal; top: 0; left: 0; visibility: ${
    placed && !hidden ? "visible" : "hidden"
  };`}
  onpointerdown={handlePointerDown}
  onclickcapture={handleClickCapture}
>
  {#if onToggleSettings}
    {@render dockButton(
      "settings",
      t("Настройки панели", "Panel settings"),
      settingsOpen,
      onToggleSettings,
    )}
    {#if hasBuiltInCluster || showTimeline || showMotion || showAxis || showPalette || children}
      <span class="h-4 w-0.5 rounded-full bg-black/50"></span>
    {/if}
  {/if}

  {#if hasBuiltInCluster}
    <span class="relative z-10">
      <span
        class={`flex h-7 items-center overflow-hidden rounded inset-ring-black transition-[box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${
          sceneOpen || searchOpen ? "inset-ring" : "fine-hover:hover:inset-ring"
        }`}
      >
        {#if onToggleScene}
          <button
            type="button"
            aria-label={sceneLabel ?? t("Параметры сцены", "Scene settings")}
            aria-pressed={sceneOpen}
            onclick={onToggleScene}
            class={`relative flex size-7 shrink-0 items-center justify-center rounded transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${
              sceneOpen ? "bg-black text-white" : "text-black"
            }`}
          >
            <PanelIcon name={sceneIcon} class="size-5" />
          </button>
        {/if}

        {#if hasClusterItems}
          <span
            class={`grid shrink-0 items-center ${expandClass} ${
              clusterExpanded
                ? "grid-cols-[1fr] opacity-100"
                : "pointer-events-none grid-cols-[0fr] opacity-0"
            }`}
            inert={!clusterExpanded}
          >
            <span class="flex min-w-0 items-center overflow-hidden">
              {#if onReset}
                <button
                  type="button"
                  aria-label={t("Сброс", "Reset")}
                  disabled={changedCount === 0}
                  onclick={onReset}
                  class={`flex size-7 shrink-0 items-center justify-center rounded ${
                    changedCount > 0 ? "text-black" : "text-black/50"
                  }`}
                >
                  <PanelIcon name="rotate-ccw" class="size-5" />
                </button>
              {/if}
              {#if onCopy}
                <button
                  type="button"
                  aria-label={t("Копировать", "Copy")}
                  disabled={changedCount === 0}
                  onclick={onCopy}
                  class={`flex size-7 shrink-0 items-center justify-center rounded ${
                    changedCount > 0 ? "text-black" : "text-black/50"
                  }`}
                >
                  <PanelIcon name={copied ? "check" : "copy"} class="size-5" />
                </button>
              {/if}
              {#if onCopyLink}
                <button
                  type="button"
                  aria-label={t("Ссылка", "Link")}
                  onclick={onCopyLink}
                  class="flex size-7 shrink-0 items-center justify-center rounded text-black"
                >
                  <PanelIcon name={linkCopied ? "check" : "link"} class="size-5" />
                </button>
              {/if}

              {#if showSearch}
                <button
                  type="button"
                  aria-label={searchOpen
                    ? t("Закрыть поиск", "Close search")
                    : t("Поиск", "Search")}
                  aria-expanded={searchOpen}
                  onclick={toggleSearch}
                  class={`flex size-7 shrink-0 items-center justify-center rounded transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${
                    searchOpen ? "bg-black text-white" : "text-black"
                  }`}
                >
                  <PanelIcon name="search" class="size-5" />
                </button>
                <span
                  class={`grid shrink-0 items-center ${expandClass} ${
                    searchExpanded
                      ? "grid-cols-[1fr] opacity-100"
                      : "pointer-events-none grid-cols-[0fr] opacity-0"
                  }`}
                  inert={!searchExpanded}
                >
                  <span class="flex min-w-0 items-center overflow-hidden">
                    <input
                      bind:this={searchEl}
                      type="search"
                      value={searchQuery}
                      placeholder={t("Поиск", "Search")}
                      aria-label={t("Поиск", "Search")}
                      autocomplete="off"
                      oninput={(event) => onSearchChange?.(event.currentTarget.value)}
                      onkeydown={(event) => {
                        if (event.key !== "Escape") return;
                        event.preventDefault();
                        if (searchQuery) onSearchChange?.("");
                        else onSearchOpenChange?.(false);
                      }}
                      onpointerdown={(event) => event.stopPropagation()}
                      class="h-7 w-[136px] shrink-0 bg-transparent pr-2 pl-1 text-[14px] leading-[18px] text-black outline-none placeholder:text-black/50 [&::-webkit-search-cancel-button]:hidden"
                    />
                  </span>
                </span>
              {/if}
            </span>
          </span>
        {/if}
      </span>

      {#if !sceneOpen && changedCount > 0}
        <span
          class="pointer-events-none absolute top-[-7px] left-[21px] flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-black px-1 text-[10px] leading-none tabular-nums text-white"
        >
          {changedCount}
        </span>
      {/if}
    </span>
  {/if}

  {#if showTimeline && onToggleTimeline}
    {@render dockButton(
      "timeline",
      t("Таймлайн", "Timeline"),
      timelineOpen,
      onToggleTimeline,
    )}
  {/if}

  {#if showMotion && onToggleMotion}
    {@render dockButton(
      "spline",
      t("Движение", "Motion"),
      motionOpen,
      onToggleMotion,
    )}
  {/if}

  {#if showAxis && onToggleAxis}
    {@render dockButton(
      "waypoints",
      t("Ось", "Axis"),
      axisOpen,
      onToggleAxis,
    )}
  {/if}

  {#if showPalette && onTogglePalette}
    {@render dockButton(
      "palette",
      t("Палитра", "Palette"),
      paletteOpen,
      onTogglePalette,
    )}
  {/if}

  {#if children}
    {@render children()}
  {/if}

  {#if toast}
    <div
      class={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 ${
        activeCorner.startsWith("bottom") ? "bottom-full mb-2" : "top-full mt-2"
      }`}
    >
      {@render toast()}
    </div>
  {/if}
</div>
