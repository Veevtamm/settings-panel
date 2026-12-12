<script lang="ts">
  import PanelIcon from "../kit/PanelIcon.svelte";

  const HOVER =
    "transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none";

  interface Props {
    busy?: boolean;
    locale?: "ru" | "en";
    onReset: () => void;
    onSave?: () => void;
    onPublish: () => void;
  }

  let {
    busy = false,
    locale = "ru",
    onReset,
    onSave,
    onPublish,
  }: Props = $props();
</script>

<span class="flex w-full items-center gap-1">
  <button
    type="button"
    aria-label={locale === "en" ? "Reset" : "Сбросить"}
    onclick={onReset}
    class={`flex size-8 shrink-0 items-center justify-center rounded-lg border border-black text-black fine-hover:hover:bg-black fine-hover:hover:text-white ${HOVER}`}
  >
    <PanelIcon name="rotate-ccw" class="size-5" />
  </button>

  {#if onSave}
    <button
      type="button"
      aria-label={locale === "en" ? "Save" : "Сохранить"}
      disabled={busy}
      onclick={onSave}
      class={`flex size-8 shrink-0 items-center justify-center rounded-lg border border-black text-black fine-hover:hover:bg-black fine-hover:hover:text-white disabled:opacity-50 ${HOVER}`}
    >
      <PanelIcon name="save" class="size-5" />
    </button>
  {/if}

  <button
    type="button"
    disabled={busy}
    onclick={onPublish}
    class={`flex h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded-lg border border-black px-2.5 text-[14px] leading-4 text-black fine-hover:hover:bg-black fine-hover:hover:text-white disabled:opacity-50 ${HOVER}`}
  >
    <PanelIcon name="publish" class="size-5" />
    {locale === "en" ? "Publish" : "Опубликовать"}
  </button>
</span>
