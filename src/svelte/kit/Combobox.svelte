<script lang="ts">
  import { reveal } from "./transitions";
  import { menuHoverClass } from "./tokens";

  interface Props {
    label: string;
    query: string;
    options: readonly string[];
    placeholder?: string;
    onQuery?: (next: string) => void;
    onPick?: (option: string) => void;
  }

  let {
    label,
    query,
    options,
    placeholder,
    onQuery,
    onPick,
  }: Props = $props();

  const listId = `sp-combo-${Math.random().toString(36).slice(2, 9)}`;
  const shown = $derived.by(() => {
    const needle = query.trim().toLowerCase();
    return needle
      ? options.filter((option) => option.toLowerCase().includes(needle))
      : options;
  });
</script>

<span class="flex w-full flex-col">
  <label
    class="flex h-8 items-center justify-between gap-2 rounded-lg bg-black px-1 text-[14px] leading-4 text-white"
  >
    <span class="shrink-0">{label}</span>
    <input
      role="combobox"
      aria-expanded={shown.length > 0}
      aria-controls={listId}
      aria-autocomplete="list"
      aria-label={label}
      {placeholder}
      value={query}
      oninput={(event) => onQuery?.(event.currentTarget.value)}
      class={`min-w-0 flex-1 bg-transparent text-right text-white outline-none placeholder:text-white/50 decoration-1 underline-offset-[3px] ${
        query ? "underline" : ""
      }`}
    />
  </label>

  {#if shown.length > 0}
    <span
      transition:reveal
      id={listId}
      role="listbox"
      class="mt-1 flex flex-col rounded-lg bg-black p-1 inset-ring inset-ring-white"
    >
      {#each shown as option (option)}
        <button
          type="button"
          transition:reveal
          role="option"
          aria-selected={option === query}
          onclick={() => onPick?.(option)}
          class={`flex h-6 items-center rounded px-1 text-left text-[14px] leading-4 text-white ${menuHoverClass}`}
        >
          {option}
        </button>
      {/each}
    </span>
  {/if}
</span>
