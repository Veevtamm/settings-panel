<script lang="ts">
  import PanelIcon from "../kit/PanelIcon.svelte";

  const HOVER =
    "transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none";

  interface Props {
    locale?: "ru" | "en";
    onCancel: () => void;
    onConfirm: () => void;
  }

  let { locale = "ru", onCancel, onConfirm }: Props = $props();

  let cancelBtn = $state<HTMLButtonElement | null>(null);

  $effect(() => {
    cancelBtn?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });
</script>

<div class="absolute inset-0 z-20 flex items-center justify-center px-4">
  <div
    role="dialog"
    aria-modal="true"
    aria-labelledby="delete-project-title"
    class="w-full max-w-[240px] rounded-2xl bg-white p-3 text-black shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
  >
    <p id="delete-project-title" class="text-center text-[14px] leading-5">
      {locale === "en" ? "Delete this project?" : "Удалить проект?"}
    </p>
    <div class="mt-3 flex gap-1">
      <button
        bind:this={cancelBtn}
        type="button"
        onclick={onCancel}
        class={`flex h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded-lg border border-black px-2 text-[14px] leading-4 text-black fine-hover:hover:bg-black fine-hover:hover:text-white ${HOVER}`}
      >
        <PanelIcon name="x" class="size-5" />
        {locale === "en" ? "Cancel" : "Отмена"}
      </button>
      <button
        type="button"
        onclick={onConfirm}
        class={`flex h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded-lg border border-[color:var(--sp-danger)] px-2 text-[14px] leading-4 text-[color:var(--sp-danger)] fine-hover:hover:bg-[var(--sp-danger)] fine-hover:hover:text-[color:var(--sp-on-danger)] ${HOVER}`}
      >
        <PanelIcon name="trash-2" class="size-5" />
        {locale === "en" ? "Delete" : "Удалить"}
      </button>
    </div>
  </div>
</div>
