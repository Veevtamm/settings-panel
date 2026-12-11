<script lang="ts">
  import PanelIcon from "../kit/PanelIcon.svelte";
  import type { AdminProjectRowStatus } from "./types";

  interface Props {
    title: string;
    meta: string;
    status?: AdminProjectRowStatus;
    tone?: string;
    image?: string;
    alone?: boolean;
    edge?: "first" | "last";
    cue?: boolean;
    locale?: "ru" | "en";
    onGripPointerDown?: (event: PointerEvent) => void;
  }

  let {
    title,
    meta,
    status,
    tone = "bg-white/25",
    image,
    alone = false,
    edge,
    cue = true,
    locale = "ru",
    onGripPointerDown,
  }: Props = $props();

  const radius = $derived(
    alone ? "rounded-lg" : edge === "first" ? "rounded-t-lg" : edge === "last" ? "rounded-b-lg" : "",
  );
  const veiled = $derived(status === "draft" || status === "hidden" || status === "removed");
</script>

<div class={`group relative flex h-11 w-full items-center gap-2 bg-black p-1 text-white ${radius}`}>
  {#if onGripPointerDown}
    <button
      type="button"
      data-grip=""
      data-no-press=""
      tabindex={-1}
      aria-label={locale === "en" ? "Drag" : "Перетащить"}
      onpointerdown={onGripPointerDown}
      class="group/grip absolute inset-y-0 -left-2 z-10 flex w-2 cursor-grab touch-none items-center justify-center bg-transparent p-0"
    >
      <span class="hidden flex-col gap-[2.5px] group-hover/grip:flex">
        <i class="size-[3px] rounded-full bg-black"></i>
        <i class="size-[3px] rounded-full bg-black"></i>
        <i class="size-[3px] rounded-full bg-black"></i>
      </span>
    </button>
  {/if}

  <span data-photo-edge="on-ink" class="relative size-9 shrink-0 overflow-hidden rounded">
    {#if image}
      <img
        src={image}
        alt=""
        draggable={false}
        class={`absolute inset-0 size-full object-cover ${veiled ? "scale-125 blur-[8px]" : ""}`}
      />
    {:else}
      <span
        class={`absolute rounded ${tone} ${veiled ? "inset-[-4px] blur-[8px]" : "inset-0"}`}
      ></span>
    {/if}

    {#if status === "draft"}
      <PanelIcon
        name="file-text"
        class="absolute top-1/2 left-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2"
        strokeWidth={1.25}
      />
    {:else if status === "hidden"}
      <PanelIcon
        name="eye-off"
        class="absolute top-1/2 left-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2"
        strokeWidth={1.25}
      />
    {:else if status === "removed"}
      <PanelIcon
        name="trash-2"
        tone="danger"
        class="absolute top-1/2 left-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2"
        strokeWidth={1.25}
      />
    {/if}
  </span>

  <span class="flex min-w-0 flex-1 flex-col">
    <span class="truncate text-[14px] leading-4">{title}</span>
    <span class="truncate text-[11px] leading-3 text-white/75">{meta}</span>
  </span>

  {#if cue}
    <PanelIcon
      name="chevron-right"
      class="size-4 shrink-0 opacity-0 transition-opacity duration-150 group-hover:opacity-100 motion-reduce:transition-none"
    />
  {/if}
</div>
