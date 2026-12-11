<script lang="ts">
  import CodeField from "../kit/CodeField.svelte";
  import PanelIcon from "../kit/PanelIcon.svelte";
  import { dangerTextClass } from "../kit/tokens";
  import type { AdminSignInKind } from "./types";

  interface Props {
    attempt: number;
    error: boolean;
    busy: boolean;
    kind: AdminSignInKind;
    locale: "ru" | "en";
    onSubmit: (secret: string) => void;
  }

  let {
    attempt,
    error,
    busy,
    kind,
    locale,
    onSubmit,
  }: Props = $props();

  let rootEl = $state<HTMLDivElement | null>(null);
  let value = $state("");
  let show = $state(false);

  $effect(() => {
    void attempt;
    void kind;
    value = "";
    const firstInput = rootEl?.querySelector<HTMLInputElement>("input");
    firstInput?.focus();
  });

  const hint = $derived.by(() => {
    if (value.length > 0) return null;
    if (error) {
      if (kind === "password") {
        return locale === "en" ? "Wrong password" : "Неверный пароль";
      }
      return locale === "en" ? "Wrong code" : "Неверный код";
    }
    if (kind === "password") {
      return locale === "en" ? "Enter the password" : "Введите пароль";
    }
    return locale === "en" ? "Enter the code" : "Введите код";
  });
</script>

<div bind:this={rootEl} data-admin-gate="" class="flex flex-col gap-1.5">
  {#if kind === "password"}
    <form
      onsubmit={(event) => {
        event.preventDefault();
        if (!busy && value.length > 0) onSubmit(value);
      }}
      class={`flex h-8 w-full items-center gap-1 rounded-lg bg-black px-2 text-white ${
        error && value.length === 0
          ? "inset-ring inset-ring-[color:var(--sp-danger)]"
          : "focus-within:inset-ring focus-within:inset-ring-white"
      }`}
    >
      <input
        type={show ? "text" : "password"}
        autocomplete="current-password"
        aria-label={locale === "en" ? "Password" : "Пароль"}
        aria-invalid={(error && value.length === 0) || undefined}
        placeholder={locale === "en" ? "Password" : "Пароль"}
        disabled={busy}
        bind:value
        class="h-full min-w-0 flex-1 bg-transparent text-[14px] leading-4 text-white outline-none placeholder:text-white/50"
      />
      <button
        type="button"
        aria-label={show
          ? locale === "en"
            ? "Hide password"
            : "Скрыть пароль"
          : locale === "en"
            ? "Show password"
            : "Показать пароль"}
        onclick={() => {
          show = !show;
        }}
        class="flex size-5 shrink-0 items-center justify-center text-white/50 hover:text-white"
      >
        <PanelIcon name={show ? "eye-off" : "eye"} class="size-4" />
      </button>
    </form>
  {:else}
    {#key attempt}
      <CodeField
        {locale}
        disabled={busy}
        error={error && value.length === 0}
        onChange={(code) => {
          value = code;
          if (!busy) onSubmit(code);
        }}
      />
    {/key}
  {/if}

  {#if hint}
    <p class={`px-1 text-[14px] leading-4 ${error ? dangerTextClass : "text-black/50"}`}>
      {hint}
    </p>
  {/if}
</div>
