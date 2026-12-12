<script lang="ts">
  const CELLS = 6;

  interface Props {
    error?: boolean;
    disabled?: boolean;
    locale?: "ru" | "en";
    onChange?: (code: string) => void;
  }

  let {
    error = false,
    disabled = false,
    locale = "ru",
    onChange,
  }: Props = $props();

  let digits = $state<string[]>(Array(CELLS).fill(""));
  const cells = $state<(HTMLInputElement | null)[]>(Array(CELLS).fill(null));

  function commit(next: string[]) {
    digits = next;
    onChange?.(next.join(""));
  }

  function write(index: number, raw: string) {
    const chars = raw.replace(/\D/g, "").slice(0, CELLS - index).split("");
    if (chars.length === 0) return;
    const next = [...digits];
    chars.forEach((char, offset) => {
      if (index + offset < CELLS) next[index + offset] = char;
    });
    commit(next);
    cells[Math.min(index + chars.length, CELLS - 1)]?.focus();
  }

  function handleKeyDown(index: number, event: KeyboardEvent) {
    if (event.key === "Backspace") {
      event.preventDefault();
      const next = [...digits];
      const had = Boolean(next[index]);
      if (had) next[index] = "";
      else if (index > 0) next[index - 1] = "";
      commit(next);
      if (!had && index > 0) cells[index - 1]?.focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      cells[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < CELLS - 1) {
      cells[index + 1]?.focus();
    }
  }
</script>

<span class="grid w-full grid-cols-6 gap-1">
  {#each digits as digit, index (index)}
    <input
      bind:this={cells[index]}
      inputmode="numeric"
      autocomplete={index === 0 ? "one-time-code" : "off"}
      aria-label={locale === "en" ? `Digit ${index + 1}` : `Цифра ${index + 1}`}
      aria-invalid={error || undefined}
      {disabled}
      value={digit}
      oninput={(event) => write(index, event.currentTarget.value)}
      onfocus={(event) => event.currentTarget.select()}
      onkeydown={(event) => handleKeyDown(index, event)}
      class={`font-areal-mono h-8 w-full min-w-0 rounded-lg bg-black py-2 text-center text-[14px] leading-4 text-white outline-none ${
        error
          ? "inset-ring inset-ring-[color:var(--sp-danger)] focus:inset-ring-[color:var(--sp-danger)]"
          : "focus:inset-ring focus:inset-ring-white"
      }`}
    />
  {/each}
</span>
