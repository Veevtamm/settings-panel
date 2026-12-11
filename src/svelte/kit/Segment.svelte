<script lang="ts">
  import {
    EASE_OUT,
    SECTION_MS,
    getPrefersReducedMotion,
    subscribeReducedMotion,
    type PanelIconName,
  } from "../../core";
  import PanelIcon from "./PanelIcon.svelte";

  export interface SegmentOption {
    value: string;
    label?: string;
    icon?: PanelIconName;
    ariaLabel?: string;
  }

  interface Props {
    options: readonly SegmentOption[];
    value: string;
    onChange?: (next: string) => void;
    width?: number | "fill";
    surface?: "ink" | "paper";
    size?: "md" | "lg";
  }

  let {
    options,
    value,
    onChange,
    width,
    surface = "ink",
    size = "md",
  }: Props = $props();

  let rootEl = $state<HTMLSpanElement | null>(null);
  let thumb = $state<{ left: number; width: number } | null>(null);
  let animate = $state(false);
  let reduce = $state(getPrefersReducedMotion());

  const selectedIndex = $derived(
    Math.max(
      0,
      options.findIndex((option) => option.value === value),
    ),
  );
  const optionKey = $derived(
    options.map((option) => `${option.value}:${option.label ?? ""}:${option.icon ?? ""}`).join("\0"),
  );
  const onPaper = $derived(surface === "paper");
  const large = $derived(size === "lg");
  const expandItems = $derived(width !== undefined);

  $effect(() => {
    reduce = getPrefersReducedMotion();
    return subscribeReducedMotion(() => {
      reduce = getPrefersReducedMotion();
    });
  });

  $effect(() => {
    const frame = requestAnimationFrame(() => {
      animate = true;
    });
    return () => cancelAnimationFrame(frame);
  });

  $effect(() => {
    const index = selectedIndex;
    void optionKey;
    void width;
    const parent = rootEl;
    if (!parent) return;

    const measure = () => {
      const items = parent.querySelectorAll<HTMLButtonElement>("[data-segment-option]");
      const button = items[index];
      if (!button) return;
      const parentBox = parent.getBoundingClientRect();
      const buttonBox = button.getBoundingClientRect();
      const next = {
        left: buttonBox.left - parentBox.left,
        width: buttonBox.width,
      };
      if (
        !thumb ||
        Math.abs(thumb.left - next.left) >= 0.5 ||
        Math.abs(thumb.width - next.width) >= 0.5
      ) {
        thumb = next;
      }
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    return () => observer.disconnect();
  });

  const thumbTransition = $derived(
    !animate || reduce ? "none" : `transform ${SECTION_MS}ms ${EASE_OUT}, width ${SECTION_MS}ms ${EASE_OUT}`,
  );
</script>

<span
  bind:this={rootEl}
  data-segment=""
  class={`relative flex shrink-0 overflow-hidden whitespace-nowrap inset-ring text-[14px] ${large ? "h-8 rounded-lg" : "h-6 rounded"} ${onPaper ? "inset-ring-black" : "inset-ring-white"} ${width === "fill" ? "w-full" : ""}`}
  style={typeof width === "number" ? `width: ${width}px;` : undefined}
>
  {#if thumb}
    <span
      aria-hidden="true"
      class={`pointer-events-none absolute inset-y-0 left-0 motion-reduce:transition-none ${onPaper ? "bg-black" : "bg-white"}`}
      style={`width: ${thumb.width}px; transform-origin: left center; transform: translate3d(${thumb.left}px, 0, 0); transition: ${thumbTransition};`}
    ></span>
  {/if}

  {#each options as option (option.value)}
    {@const selected = value === option.value}
    {@const drawn = Boolean(option.icon)}
    <button
      type="button"
      data-segment-option=""
      aria-pressed={selected}
      aria-label={option.ariaLabel ?? (drawn ? (option.label ?? option.value) : undefined)}
      onclick={() => onChange?.(option.value)}
      class={`relative z-10 flex items-center justify-center transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${drawn ? `group/pick ${large ? "size-8" : "size-6"}` : large ? "px-2.5" : "px-1.5"} ${expandItems ? "flex-1" : ""} ${selected ? (onPaper ? "text-white" : "text-black") : drawn ? (onPaper ? "text-black" : "text-white") : onPaper ? "text-black/50 fine-hover:hover:text-black" : "text-white/50 fine-hover:hover:text-white"}`}
    >
      {#if option.icon}
        <span
          class={selected
            ? "opacity-100"
            : "opacity-50 transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:group-hover/pick:opacity-100 motion-reduce:transition-none"}
        >
          <PanelIcon name={option.icon} class="size-5" />
        </span>
      {:else}
        {option.label ?? option.value}
      {/if}
    </button>
  {/each}
</span>
