<script lang="ts">
  import { evalNumberExpression, startNumberScrub } from "../../core";
  import { trimNum } from "./tokens";

  interface Props {
    value: number;
    min?: number;
    max?: number;
    step?: number;
    unit?: string;
    readOnly?: boolean;
    readOnlyLabel?: string;
    ariaLabel?: string;
    onChange?: (next: number) => void;
  }

  let {
    value,
    min,
    max,
    step = 1,
    unit,
    readOnly = false,
    readOnlyLabel,
    ariaLabel,
    onChange,
  }: Props = $props();

  let editing = $state(false);
  let draft = $state("");
  let cancel = false;
  let inputEl = $state<HTMLInputElement | null>(null);

  const formatted = $derived(trimNum(value));
  const shown = $derived(editing ? draft : formatted);

  function clamp(next: number): number {
    const low = min ?? -Infinity;
    const high = max ?? Infinity;
    return Math.min(high, Math.max(low, next));
  }

  function emit(raw: string) {
    const parsed = evalNumberExpression(raw, value);
    if (parsed == null) return;
    onChange?.(clamp(parsed));
  }

  function stepBy(dir: 1 | -1, times: number) {
    const next = clamp(Number((value + dir * step * times).toFixed(6)));
    onChange?.(next);
    editing = false;
  }

  function handlePointerDown(event: PointerEvent) {
    if (readOnly) return;
    startNumberScrub(event, {
      value,
      step,
      min,
      max,
      span: min != null && max != null,
      onChange(next) {
        editing = false;
        onChange?.(next);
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

{#if readOnly}
  <span
    aria-label={ariaLabel}
    class="relative inline-flex h-4 cursor-default items-center gap-1 select-none"
  >
    <span class="font-mono text-[14px] leading-4 whitespace-nowrap tabular-nums text-white/50">
      {readOnlyLabel ?? formatted}
    </span>
    {#if unit}
      <span class="font-mono text-[14px] leading-4 whitespace-nowrap text-white/50">{unit}</span>
    {/if}
  </span>
{:else}
  <span
    role="group"
    class={`relative inline-flex h-4 items-center gap-1 ${editing ? "cursor-text" : "cursor-ew-resize touch-none select-none"}`}
    onpointerdown={handlePointerDown}
  >
    <span class="group/value relative inline-flex h-4 items-center">
      <span
        class={`font-mono text-[14px] leading-4 whitespace-nowrap tabular-nums text-white decoration-1 underline-offset-[3px] group-hover/value:underline ${editing ? "underline" : ""}`}
      >
        {shown || "0"}
      </span>
      <input
        bind:this={inputEl}
        type="text"
        inputmode="decimal"
        aria-label={ariaLabel}
        value={shown}
        onfocus={handleFocus}
        oninput={handleInput}
        onblur={handleBlur}
        onkeydown={handleKeyDown}
        class="absolute inset-0 m-0 h-full w-full appearance-none border-0 bg-transparent p-0 text-left font-mono text-[14px] leading-none tabular-nums text-transparent caret-white outline-none"
      />
    </span>
    {#if unit}
      <span class="font-mono text-[14px] leading-4 whitespace-nowrap text-white/50">{unit}</span>
    {/if}
  </span>
{/if}
