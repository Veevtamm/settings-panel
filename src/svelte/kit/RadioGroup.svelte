<script lang="ts">
  export interface FieldOption {
    id: string;
    label: string;
  }

  interface Props {
    label: string;
    value: string;
    options: readonly FieldOption[];
    onChange?: (id: string) => void;
  }

  let { label, value, options, onChange }: Props = $props();

  const labelId = `sp-radio-${Math.random().toString(36).slice(2, 9)}`;

  function handleKeyDown(event: KeyboardEvent) {
    if (!(event.target instanceof HTMLElement)) return;
    let dir: 1 | -1 | 0 = 0;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") dir = 1;
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft") dir = -1;
    if (dir === 0 || options.length === 0) return;

    event.preventDefault();
    const index = Math.max(0, options.findIndex((option) => option.id === value));
    const nextIndex = (index + dir + options.length) % options.length;
    const next = options[nextIndex];
    if (!next) return;
    onChange?.(next.id);
    const buttons = event.target.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    buttons?.[nextIndex]?.focus();
  }
</script>

<span
  role="radiogroup"
  aria-labelledby={labelId}
  tabindex="-1"
  onkeydown={handleKeyDown}
  class="flex w-full flex-col gap-1 rounded-lg bg-black p-1 inset-ring inset-ring-white"
>
  <span id={labelId} class="flex h-6 items-center px-1 text-[14px] leading-4 text-white/50">
    {label}
  </span>
  {#each options as option (option.id)}
    {@const on = option.id === value}
    <button
      type="button"
      role="radio"
      aria-checked={on}
      tabindex={on ? 0 : -1}
      onclick={() => onChange?.(option.id)}
      class="group/choice flex h-5 items-center gap-1.5 px-1 text-left text-[14px] leading-4 text-white"
    >
      <svg viewBox="0 0 12 12" class="size-5 shrink-0 text-white" aria-hidden="true">
        <circle cx="6" cy="6" r="5" fill="none" stroke="currentColor" />
        {#if on}
          <circle cx="6" cy="6" r="2.5" fill="currentColor" />
        {/if}
      </svg>
      <span class="decoration-1 underline-offset-[3px] group-hover/choice:underline">
        {option.label}
      </span>
    </button>
  {/each}
</span>
