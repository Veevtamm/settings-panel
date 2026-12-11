<script lang="ts">
  import { evalNumberExpression, startNumberScrub } from "../../core";
  import { trimNum } from "./tokens";

  interface Props {
    value: number;
    min: number;
    max: number;
    step?: number;
    label: string;
    lessLabel?: string;
    moreLabel?: string;
    onChange?: (next: number) => void;
  }

  let {
    value,
    min,
    max,
    step = 1,
    label,
    lessLabel,
    moreLabel,
    onChange,
  }: Props = $props();

  let editing = $state(false);
  let draft = $state("");
  let cancel = false;
  let inputEl = $state<HTMLInputElement | null>(null);

  const atMin = $derived(value <= min);
  const atMax = $derived(value >= max);
  const formatted = $derived(trimNum(value));
  const shown = $derived(editing ? draft : formatted);

  function commit(next: number) {
    onChange?.(Math.min(max, Math.max(min, Number(next.toFixed(6)))));
  }

  function emit(raw: string) {
    const parsed = evalNumberExpression(raw, value);
    if (parsed == null) return;
    commit(parsed);
  }

  function stepBy(dir: 1 | -1, times: number) {
    commit(value + dir * step * times);
    editing = false;
  }

  function handlePointerDown(event: PointerEvent) {
    startNumberScrub(event, {
      value,
      step,
      min,
      max,
      onChange(next) {
        editing = false;
        commit(next);
      },
      onTap() {
        inputEl?.focus();
      },
    });
  }

  function handleFocus(event: FocusEvent & { currentTarget: HTMLInputElement }) {
    draft = formatted;
    editing = true;
    event.currentTarget.select();
  }

  function handleInput(event: Event & { currentTarget: HTMLInputElement }) {
    draft = event.currentTarget.value;
  }

  function handleBlur(event: FocusEvent & { currentTarget: HTMLInputElement }) {
    const raw = event.currentTarget.value.trim();
    if (!cancel && raw !== "") emit(raw);
    cancel = false;
    editing = false;
  }

  function handleKeyDown(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
    if (event.key === "Enter") {
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      cancel = true;
      editing = false;
      event.currentTarget.blur();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      stepBy(event.key === "ArrowUp" ? 1 : -1, event.shiftKey ? 10 : 1);
    }
  }
</script>

<span class="flex h-6 w-[84px] items-center justify-between rounded text-white inset-ring inset-ring-white">
  <button
    type="button"
    aria-label={lessLabel ?? label}
    disabled={atMin}
    onclick={() => commit(value - step)}
    class="flex size-6 shrink-0 items-center justify-center rounded text-white inset-ring inset-ring-white transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none fine-hover:hover:bg-white fine-hover:hover:text-black disabled:pointer-events-none disabled:opacity-30"
  >
    <svg viewBox="0 0 16 16" class="size-4" aria-hidden="true">
      <rect x="3.5" y="7.4" width="9" height="1.2" rx="0.6" fill="currentColor" />
    </svg>
  </button>

  <span
    role="spinbutton"
    tabindex="-1"
    aria-label={label}
    aria-valuemin={min}
    aria-valuemax={max}
    aria-valuenow={value}
    onpointerdown={handlePointerDown}
    class={`relative flex h-full min-w-0 flex-1 items-center justify-center px-1 tabular-nums ${editing ? "cursor-text" : "cursor-ew-resize touch-none select-none"}`}
  >
    <span
      class={`text-[14px] leading-4 whitespace-nowrap tabular-nums decoration-1 underline-offset-[3px] fine-hover:hover:underline ${editing ? "underline" : ""}`}
    >
      {shown || "0"}
    </span>
    <input
      bind:this={inputEl}
      type="text"
      inputmode="decimal"
      aria-label={label}
      value={shown}
      onfocus={handleFocus}
      oninput={handleInput}
      onblur={handleBlur}
      onkeydown={handleKeyDown}
      class="absolute inset-0 m-0 h-full w-full appearance-none border-0 bg-transparent p-0 text-center text-[14px] leading-none tabular-nums text-transparent caret-white outline-none"
    />
  </span>

  <button
    type="button"
    aria-label={moreLabel ?? label}
    disabled={atMax}
    onclick={() => commit(value + step)}
    class="flex size-6 shrink-0 items-center justify-center rounded text-white inset-ring inset-ring-white transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none fine-hover:hover:bg-white fine-hover:hover:text-black disabled:pointer-events-none disabled:opacity-30"
  >
    <svg viewBox="0 0 16 16" class="size-4" aria-hidden="true">
      <rect x="3.5" y="7.4" width="9" height="1.2" rx="0.6" fill="currentColor" />
      <rect x="7.4" y="3.5" width="1.2" height="9" rx="0.6" fill="currentColor" />
    </svg>
  </button>
</span>
