<script lang="ts">
  import {
    EASE_OUT,
    SECTION_MS,
    getPrefersReducedMotion,
    subscribeReducedMotion,
  } from "../../core";

  export type StrokeJoinValue = "miter" | "round" | "bevel";

  interface Props {
    value: StrokeJoinValue;
    onChange?: (next: StrokeJoinValue) => void;
    locale?: "ru" | "en";
    surface?: "ink" | "paper";
    size?: "md" | "lg";
    width?: number | "fill";
  }

  let {
    value,
    onChange,
    locale = "ru",
    surface = "ink",
    size = "md",
    width,
  }: Props = $props();

  const JOIN_GLYPHS: Record<StrokeJoinValue, readonly [number, number, string]> = {
    miter: [
      3.4,
      3.4,
      "M 0 9.6 L 0 0.6 C 0 0.27 0.27 0 0.6 0 L 9.6 0 C 9.93 0 10.2 0.27 10.2 0.6 C 10.2 0.93 9.93 1.2 9.6 1.2 L 1.2 1.2 L 1.2 9.6 C 1.2 9.93 0.93 10.2 0.6 10.2 C 0.27 10.2 0 9.93 0 9.6 Z",
    ],
    round: [
      3.4,
      3.4,
      "M 0 9.6 L 0 4.6 C 0 3.17 0.36 1.99 1.18 1.18 C 1.99 0.36 3.17 0 4.6 0 L 9.6 0 C 9.93 0 10.2 0.27 10.2 0.6 C 10.2 0.93 9.93 1.2 9.6 1.2 L 4.6 1.2 C 3.36 1.2 2.54 1.51 2.02 2.02 C 1.51 2.54 1.2 3.36 1.2 4.6 L 1.2 9.6 C 1.2 9.93 0.93 10.2 0.6 10.2 C 0.27 10.2 0 9.93 0 9.6 Z",
    ],
    bevel: [
      3.4,
      3.4,
      "M 0 9.6 L 0 4.6 C 0 4.44 0.06 4.29 0.18 4.18 L 4.18 0.18 L 4.27 0.1 C 4.36 0.04 4.48 0 4.6 0 L 9.6 0 C 9.93 0 10.2 0.27 10.2 0.6 C 10.2 0.93 9.93 1.2 9.6 1.2 L 4.85 1.2 L 1.2 4.85 L 1.2 9.6 C 1.2 9.93 0.93 10.2 0.6 10.2 C 0.27 10.2 0 9.93 0 9.6 Z",
    ],
  };

  const OPTIONS: readonly { id: StrokeJoinValue; ru: string; en: string }[] = [
    { id: "miter", ru: "Острый", en: "Miter" },
    { id: "round", ru: "Круглый", en: "Round" },
    { id: "bevel", ru: "Срез", en: "Bevel" },
  ];

  let rootEl = $state<HTMLSpanElement | null>(null);
  let thumb = $state<{ left: number; width: number } | null>(null);
  let animate = $state(false);
  let reduce = $state(getPrefersReducedMotion());

  const selectedIndex = $derived(
    Math.max(
      0,
      OPTIONS.findIndex((option) => option.id === value),
    ),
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
    void width;
    void size;
    const parent = rootEl;
    if (!parent) return;

    const measure = () => {
      const items = parent.querySelectorAll<HTMLButtonElement>("[data-join-option]");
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
    !animate || reduce
      ? "none"
      : `transform ${SECTION_MS}ms ${EASE_OUT}, width ${SECTION_MS}ms ${EASE_OUT}`,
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

  {#each OPTIONS as option (option.id)}
    {@const selected = value === option.id}
    {@const [x, y, d] = JOIN_GLYPHS[option.id]}
    {@const label = locale === "en" ? option.en : option.ru}
    <button
      type="button"
      data-join-option=""
      aria-pressed={selected}
      aria-label={label}
      title={label}
      onclick={() => onChange?.(option.id)}
      class={`group/pick relative z-10 flex items-center justify-center transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${large ? "size-8" : "size-6"} ${expandItems ? "flex-1" : ""} ${selected ? (onPaper ? "text-white" : "text-black") : onPaper ? "text-black" : "text-white"}`}
    >
      <span
        class={selected
          ? "opacity-100"
          : "opacity-50 transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:group-hover/pick:opacity-100 motion-reduce:transition-none"}
      >
        <svg viewBox="0 0 16 16" class="size-4" aria-hidden="true">
          <path {d} fill="currentColor" fill-rule="evenodd" transform={`translate(${x} ${y})`} />
        </svg>
      </span>
    </button>
  {/each}
</span>
