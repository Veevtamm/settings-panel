<script lang="ts">
  import type { FieldOption } from "./RadioGroup.svelte";

  interface Props {
    label: string;
    value: readonly string[];
    options: readonly FieldOption[];
    onChange?: (ids: string[]) => void;
  }

  let { label, value, options, onChange }: Props = $props();

  const labelId = `sp-check-${Math.random().toString(36).slice(2, 9)}`;
  const picked = $derived(new Set(value));

  function toggle(id: string) {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange?.(options.map((option) => option.id).filter((optionId) => next.has(optionId)));
  }
</script>

<span
  role="group"
  aria-labelledby={labelId}
  class="flex w-full flex-col gap-1 rounded-lg bg-black p-1 inset-ring inset-ring-white"
>
  <span id={labelId} class="flex h-6 items-center px-1 text-[14px] leading-4 text-white/50">
    {label}
  </span>
  {#each options as option (option.id)}
    {@const on = picked.has(option.id)}
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      onclick={() => toggle(option.id)}
      class="group/choice flex h-5 items-center gap-1.5 px-1 text-left text-[14px] leading-4 text-white"
    >
      <svg viewBox="0 0 12 12" class="size-5 shrink-0" aria-hidden="true">
        {#if on}
          <rect width="12" height="12" rx="2" class="fill-white" />
          <path
            d="M3 6.2 L5.1 8.1 L9 3.9"
            fill="none"
            stroke="currentColor"
            class="text-black"
            stroke-width="1.25"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        {:else}
          <rect
            x="0.5"
            y="0.5"
            width="11"
            height="11"
            rx="2"
            fill="none"
            stroke="currentColor"
            class="text-white"
          />
        {/if}
      </svg>
      <span class="decoration-1 underline-offset-[3px] group-hover/choice:underline">
        {option.label}
      </span>
    </button>
  {/each}
</span>
