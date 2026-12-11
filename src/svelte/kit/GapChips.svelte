<script lang="ts">
  import { getPrefersReducedMotion } from "../../core";

  interface Props {
    value: string;
    onChange?: (next: string) => void;
    min?: number;
    max?: number;
    maxItems?: number;
    addLabel?: string;
  }

  let {
    value,
    onChange,
    min = 2,
    max = 32,
    maxItems = 6,
    addLabel = "Добавить зазор",
  }: Props = $props();

  let listEl = $state<HTMLSpanElement | null>(null);
  let pulse = $state(0);
  let pulseAt = $state<number | null>(null);
  let editingIndex = $state<number | null>(null);
  let draft = $state("");
  let editInputEl = $state<HTMLInputElement | null>(null);

  const chips = $derived(
    value
      .split(/[,;\s]+/)
      .map((part) => Number.parseInt(part, 10))
      .filter((part) => Number.isFinite(part)),
  );
  const shown = $derived(chips.length > 0 ? chips : [8]);

  function blink(index: number) {
    if (getPrefersReducedMotion()) return;
    pulseAt = index;
    pulse += 1;
  }

  function clamp(n: number): number {
    return Math.min(max, Math.max(min, Math.round(n)));
  }

  function removeAt(index: number) {
    if (shown.length < 2) return;
    editingIndex = null;
    onChange?.(shown.filter((_, itemIndex) => itemIndex !== index).join(", "));
  }

  function startEdit(index: number) {
    editingIndex = index;
    draft = String(shown[index] ?? 8);
  }

  function commitEdit(index: number) {
    if (editingIndex !== index) return;
    const trimmed = draft.trim();
    editingIndex = null;
    if (trimmed === "") {
      removeAt(index);
      return;
    }
    const parsed = Number.parseInt(trimmed, 10);
    if (!Number.isFinite(parsed)) return;
    const clamped = clamp(parsed);
    const next = shown.map((item, itemIndex) => (itemIndex === index ? clamped : item));
    onChange?.(next.join(", "));
  }

  function handleEditKeyDown(
    event: KeyboardEvent & { currentTarget: HTMLInputElement },
    index: number,
  ) {
    if (event.key === "Enter") {
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      editingIndex = null;
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const base = Number.parseInt(draft, 10);
      const current = Number.isFinite(base) ? base : (shown[index] ?? 8);
      const nextVal = clamp(current + (event.key === "ArrowUp" ? 1 : -1));
      draft = String(nextVal);
      const next = shown.map((item, itemIndex) => (itemIndex === index ? nextVal : item));
      onChange?.(next.join(", "));
    }
  }

  $effect(() => {
    if (editingIndex !== null && editInputEl) {
      editInputEl.focus();
      editInputEl.select();
    }
  });

  $effect(() => {
    const list = listEl;
    if (!list) return;
    const onWheel = (event: WheelEvent) => {
      const chip = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-chip]");
      if (!chip) return;
      event.preventDefault();
      if (event.deltaY === 0) return;
      const index = Number(chip.dataset.chip);
      if (!Number.isInteger(index) || index < 0 || index >= shown.length) return;
      const next = shown.map((item, itemIndex) =>
        itemIndex === index ? clamp(item + (event.deltaY < 0 ? 1 : -1)) : item,
      );
      onChange?.(next.join(", "));
      blink(index);
    };
    list.addEventListener("wheel", onWheel, { passive: false });
    return () => list.removeEventListener("wheel", onWheel);
  });
</script>

<span
  bind:this={listEl}
  class="ml-auto flex w-full max-w-[108px] flex-wrap justify-end gap-1 py-1"
>
  {#each shown as item, index (pulseAt === index ? `${index}-${pulse}` : index)}
    {#if editingIndex === index}
      <input
        bind:this={editInputEl}
        type="text"
        inputmode="numeric"
        data-chip={index}
        aria-label={`Gap ${index + 1}`}
        value={draft}
        oninput={(event) => {
          draft = event.currentTarget.value;
        }}
        onblur={() => commitEdit(index)}
        onkeydown={(event) => handleEditKeyDown(event, index)}
        ondblclick={() => removeAt(index)}
        class="flex size-6 shrink-0 items-center justify-center rounded bg-white text-center font-mono text-[14px] leading-none text-black tabular-nums outline-none"
      />
    {:else}
      <button
        type="button"
        data-chip={index}
        onclick={() => startEdit(index)}
        ondblclick={() => removeAt(index)}
        class={`flex size-6 shrink-0 items-center justify-center rounded font-mono text-[14px] text-white tabular-nums inset-ring inset-ring-white transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:bg-white fine-hover:hover:text-black motion-reduce:transition-none${pulseAt === index ? " sp-chip-flash" : ""}`}
      >
        {item}
      </button>
    {/if}
  {/each}

  <button
    type="button"
    aria-label={addLabel}
    disabled={shown.length >= maxItems}
    onclick={() => onChange?.([...shown, shown[shown.length - 1] ?? 8].join(", "))}
    class="group/add relative flex size-6 shrink-0 items-center justify-center rounded text-white transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:bg-white fine-hover:hover:text-black motion-reduce:transition-none"
  >
    <svg
      viewBox="0 0 24 24"
      class="pointer-events-none absolute inset-0 size-6 fine-hover:group-hover/add:hidden"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="0.5"
        y="0.5"
        width="23"
        height="23"
        rx="3.5"
        stroke="currentColor"
        stroke-width="1"
        stroke-dasharray="2 2"
      />
    </svg>
    <svg viewBox="0 0 24 24" class="size-5" aria-hidden="true">
      <path fill="currentColor" d="M11.1 5h1.8v6.1H19v1.8h-6.1V19h-1.8v-6.1H5v-1.8h6.1V5Z" />
    </svg>
  </button>
</span>

<style>
  @keyframes sp-chip-flash {
    0%,
    40% {
      background-color: var(--color-white);
      color: var(--color-black);
    }
    100% {
      background-color: transparent;
      color: var(--color-white);
    }
  }

  .sp-chip-flash {
    animation: sp-chip-flash 240ms cubic-bezier(0.23, 1, 0.32, 1);
  }
</style>
