<script lang="ts">
  import { getContext, type Snippet } from "svelte";
  import { getPrefersReducedMotion, subscribeReducedMotion } from "../../core";
  import PanelIcon from "./PanelIcon.svelte";
  import { SORT_CONTEXT_KEY, type SortContext } from "./sort-context";
  import { rowBaseClass, rowLabelClass, rowLayouts, type RowLayout } from "./tokens";

  interface Props {
    layout?: RowLayout;
    radius?: boolean;
    bind?: string;
    label?: string;
    changed?: boolean;
    onReset?: () => void;
    hint?: string;
    locale?: "ru" | "en";
    children?: Snippet;
  }

  let {
    layout = "row",
    radius = true,
    bind,
    label,
    changed = false,
    onReset,
    hint,
    locale = "ru",
    children,
  }: Props = $props();

  const sort = getContext<SortContext | null | undefined>(SORT_CONTEXT_KEY);

  let reduce = $state(getPrefersReducedMotion());
  let anchorEl = $state<HTMLDivElement | null>(null);
  let tipEl = $state<HTMLParagraphElement | null>(null);
  let tipBox = $state<{ top: number; left: number } | null>(null);
  let hoverTimer: number | null = null;

  $effect(() => {
    reduce = getPrefersReducedMotion();
    return subscribeReducedMotion(() => {
      reduce = getPrefersReducedMotion();
    });
  });

  $effect(() => {
    return () => {
      if (hoverTimer !== null) {
        window.clearTimeout(hoverTimer);
        hoverTimer = null;
      }
    };
  });

  $effect(() => {
    if (!tipBox || !tipEl) return;
    const rect = tipEl.getBoundingClientRect();
    const pad = 8;
    let top = tipBox.top;
    let left = tipBox.left;
    if (rect.bottom > window.innerHeight - pad) {
      const host = anchorEl?.getBoundingClientRect();
      if (host) top = Math.max(pad, host.top - 6 - rect.height);
    }
    if (rect.right > window.innerWidth - pad) {
      left -= rect.right - (window.innerWidth - pad);
    }
    if (left < pad) left = pad;
    if (top !== tipBox.top || left !== tipBox.left) {
      tipBox = { top, left };
    }
  });

  function showHint() {
    if (!anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    tipBox = { top: rect.bottom + 6, left: rect.left };
  }

  function handleMouseEnter() {
    if (!hint) return;
    if (hoverTimer !== null) window.clearTimeout(hoverTimer);
    hoverTimer = window.setTimeout(showHint, 500);
  }

  function handleMouseLeave() {
    if (hoverTimer !== null) {
      window.clearTimeout(hoverTimer);
      hoverTimer = null;
    }
    tipBox = null;
  }

  const canReset = $derived(changed && Boolean(onReset));
  const resetHeightClass = $derived(layout === "wrap" ? "h-6" : "h-8");
  const resetAriaLabel = $derived(
    label ? (locale === "en" ? `Reset ${label}` : `Вернуть ${label}`) : undefined,
  );
  const dotMotionClass = $derived(
    reduce ? "" : "transition-[width,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
  );
</script>

<div
  data-row=""
  data-bind={bind}
  data-changed={changed ? "true" : "false"}
  class={`${rowBaseClass} ${radius ? "rounded-lg" : ""} bg-black ${rowLayouts[layout]}`}
>
  {#if sort}
    <button
      type="button"
      data-grip=""
      data-no-press=""
      tabindex={-1}
      aria-label={locale === "en" ? "Drag" : "Перетащить"}
      class="group/grip pointer-events-auto absolute inset-y-0 -left-2 z-10 flex w-2 cursor-grab touch-none items-center justify-center bg-transparent p-0"
      onpointerdown={(event) => {
        if (event.button !== 0) return;
        const itemEl = event.currentTarget.closest("[data-sort-id]");
        const id = itemEl?.getAttribute("data-sort-id");
        if (!id) return;
        event.preventDefault();
        event.stopPropagation();
        sort.start(id, event);
      }}
    >
      <span class="hidden flex-col gap-[2.5px] group-hover/grip:flex">
        <i class="size-[3px] rounded-full bg-black"></i>
        <i class="size-[3px] rounded-full bg-black"></i>
        <i class="size-[3px] rounded-full bg-black"></i>
      </span>
    </button>
  {/if}

  {#if label !== undefined}
    <div
      bind:this={anchorEl}
      role="group"
      class={`flex w-fit min-w-0 items-center gap-1 ${layout === "wrap" ? "h-6" : ""}`}
      onmouseenter={hint ? handleMouseEnter : undefined}
      onmouseleave={hint ? handleMouseLeave : undefined}
    >
      {#if onReset}
        <button
          type="button"
          data-no-press=""
          disabled={!canReset}
          aria-label={canReset ? resetAriaLabel : undefined}
          tabindex={canReset ? 0 : -1}
          onpointerdown={(event) => {
            if (canReset) event.stopPropagation();
          }}
          onclick={(event) => {
            if (!canReset) return;
            event.stopPropagation();
            onReset();
          }}
          class={`group/reset relative flex min-w-0 items-center bg-transparent p-0 text-left text-inherit ${canReset ? `z-20 ${resetHeightClass} cursor-pointer` : "cursor-default"}`}
        >
          <span
            class={`flex shrink-0 overflow-hidden ${dotMotionClass}`}
            style:width={canReset ? "16px" : "0px"}
            style:opacity={canReset ? 1 : 0}
          >
            <span class={`flex ${resetHeightClass} w-4 shrink-0 items-center pl-1 pr-2`}>
              <i
                class="size-1 rounded-full bg-white transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:group-hover/reset:scale-150 motion-reduce:transition-none"
              ></i>
            </span>
          </span>
          <span class={rowLabelClass}>{label}</span>
        </button>
      {:else}
        <span class={rowLabelClass}>{label}</span>
      {/if}

      {#if hint}
        <PanelIcon name="info" class="size-3.5 shrink-0 text-white/50" />
      {/if}

      {#if hint && tipBox}
        <p
          bind:this={tipEl}
          data-chrome=""
          class="pointer-events-none fixed z-[200] flex h-[22px] w-fit items-center rounded border border-white bg-black px-1 text-[11px] leading-[8px] text-white"
          style={`top: ${tipBox.top}px; left: ${tipBox.left}px; font-family: var(--sp-font-areal); font-weight: 400; letter-spacing: normal;`}
        >
          {hint}
        </p>
      {/if}
    </div>
  {/if}

  {#if children}
    {@render children()}
  {/if}
</div>
