<script lang="ts">
  import { getContext, setContext, type Snippet } from "svelte";
  import {
    CHEVRON_MS,
    EASE_OUT,
    SECTION_MS,
    getPrefersReducedMotion,
    subscribeReducedMotion,
    type PanelIconName,
  } from "../../core";
  import PanelIcon from "./PanelIcon.svelte";
  import { SORT_CONTEXT_KEY, type SortContext } from "./sort-context";

  interface Props {
    title: string;
    icon?: PanelIconName;
    open?: boolean;
    onToggle?: (next: boolean) => void;
    changed?: boolean;
    locale?: "ru" | "en";
    action?: Snippet;
    children?: Snippet;
  }

  let {
    title,
    icon,
    open = $bindable(true),
    onToggle,
    changed = false,
    locale = "ru",
    action,
    children,
  }: Props = $props();

  const sort = getContext<SortContext | null | undefined>(SORT_CONTEXT_KEY);
  setContext(SORT_CONTEXT_KEY, null);

  let reduce = $state(getPrefersReducedMotion());
  let mounted = $state(true);

  $effect(() => {
    reduce = getPrefersReducedMotion();
    return subscribeReducedMotion(() => {
      reduce = getPrefersReducedMotion();
    });
  });

  $effect(() => {
    if (open) {
      mounted = true;
      return;
    }
    if (reduce) {
      mounted = false;
      return;
    }
    const timer = window.setTimeout(() => {
      mounted = false;
    }, SECTION_MS);
    return () => window.clearTimeout(timer);
  });

  function toggleOpen() {
    open = !open;
    onToggle?.(open);
  }

  const chevronLabel = $derived(
    locale === "en"
      ? open
        ? "Collapse"
        : "Expand"
      : open
        ? "Свернуть"
        : "Развернуть",
  );

  const chevronStyle = $derived(
    reduce ? undefined : `transition-duration: ${CHEVRON_MS}ms; transition-timing-function: ${EASE_OUT};`,
  );

  const gridStyle = $derived(
    reduce ? undefined : `transition-duration: ${SECTION_MS}ms; transition-timing-function: ${EASE_OUT};`,
  );

  const bodyOpacityStyle = $derived(
    reduce
      ? undefined
      : `transition-duration: ${open ? SECTION_MS : Math.round(SECTION_MS * 0.7)}ms; transition-timing-function: ${EASE_OUT};`,
  );
</script>

<div class="flex flex-col" data-section={title} data-changed={changed ? "true" : "false"}>
  <div
    class="relative -ml-2 flex h-5 w-[calc(100%+16px)] items-center px-2 text-black"
  >
    {#if sort}
      <button
        type="button"
        data-grip=""
        data-no-press=""
        tabindex={-1}
        aria-label={locale === "en" ? "Drag" : "Перетащить"}
        class="group/grip pointer-events-auto absolute inset-y-0 left-0 z-10 flex w-2 cursor-grab touch-none items-center justify-center bg-transparent p-0"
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

    <button
      type="button"
      onclick={toggleOpen}
      class="group/sec flex min-w-0 flex-1 items-center gap-1 rounded text-left"
    >
      {#if icon}
        <PanelIcon name={icon} class="size-5" />
      {/if}
      <span
        class="text-[14px] leading-4 decoration-1 underline-offset-[3px] fine-hover:group-hover/sec:underline"
      >
        {title}
      </span>
    </button>

    <span class="flex items-center gap-2">
      {#if action}
        {@render action()}
      {/if}
      <button
        type="button"
        aria-expanded={open}
        aria-label={chevronLabel}
        onclick={toggleOpen}
        class="flex size-5 items-center justify-center rounded"
      >
        <PanelIcon
          name="chevron-up"
          class={`size-5 ${reduce ? "" : "transition-transform"} ${open ? "" : "rotate-180"}`}
          style={chevronStyle}
        />
      </button>
    </span>
  </div>

  <div
    class={`-ml-2 grid w-[calc(100%+8px)] ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"} ${reduce ? "" : "transition-[grid-template-rows]"}`}
    style={gridStyle}
    inert={!open}
  >
    <div class="min-h-0 overflow-hidden">
      <div
        class={reduce ? undefined : `transition-opacity ${open ? "opacity-100" : "opacity-0"}`}
        style={bodyOpacityStyle}
      >
        {#if mounted}
          <div class="pt-1.5 pl-2">
            <div data-capsule="" class="relative flex flex-col rounded-lg bg-black">
              {#if children}
                {@render children()}
              {/if}
            </div>
          </div>
        {/if}
      </div>
    </div>
  </div>
</div>
