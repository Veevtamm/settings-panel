<script lang="ts">
  import FloatingMenu from "../kit/FloatingMenu.svelte";
  import Menu from "../kit/Menu.svelte";
  import PanelIcon from "../kit/PanelIcon.svelte";
  import type { AdminRole } from "./types";

  const HOVER =
    "transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none";

  interface Props {
    role: AdminRole;
    catalog: readonly string[];
    locale?: "ru" | "en";
    onChange: (next: AdminRole) => void;
    onRemove: () => void;
    onCatalog: (next: string[]) => void;
    onGripPointerDown?: (event: PointerEvent) => void;
  }

  let {
    role,
    catalog,
    locale = "ru",
    onChange,
    onRemove,
    onCatalog,
    onGripPointerDown,
  }: Props = $props();

  let menuOpen = $state(false);
  let menuAnchor = $state<HTMLElement | null>(null);

  function openMenu(target: HTMLElement) {
    if (menuOpen && menuAnchor === target) {
      menuOpen = false;
      menuAnchor = null;
      return;
    }
    menuAnchor = target;
    menuOpen = true;
  }
</script>

<div class="relative w-full">
  {#if onGripPointerDown}
    <button
      type="button"
      data-grip=""
      data-no-press=""
      tabindex={-1}
      aria-label={locale === "en" ? "Drag" : "Перетащить"}
      onpointerdown={onGripPointerDown}
      class="group/grip absolute inset-y-0 -left-2 z-10 flex w-2 cursor-grab touch-none items-center justify-center bg-transparent p-0"
    >
      <span class="hidden flex-col gap-[2.5px] group-hover/grip:flex">
        <i class="size-[3px] rounded-full bg-black"></i>
        <i class="size-[3px] rounded-full bg-black"></i>
        <i class="size-[3px] rounded-full bg-black"></i>
      </span>
    </button>
  {/if}

  <div class="flex flex-col gap-1.5 rounded-lg bg-black p-1 text-white">
    <span class="flex items-center gap-2">
      <input
        value={role.name}
        aria-label={locale === "en" ? "Name" : "Имя"}
        placeholder={locale === "en" ? "Name or handle" : "Имя или ник"}
        spellcheck="false"
        oninput={(event) => onChange({ ...role, name: event.currentTarget.value })}
        class="min-w-0 flex-1 bg-transparent text-[14px] leading-4 text-white outline-none placeholder:text-white/50"
      />
      <button
        type="button"
        aria-label={locale === "en" ? "Delete" : "Удалить"}
        onclick={onRemove}
        class="flex size-6 shrink-0 items-center justify-center rounded text-white transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"
      >
        <PanelIcon name="x" class="size-5" />
      </button>
    </span>

    <span class="relative flex flex-wrap items-center gap-1">
      {#each role.labels as label (label)}
        <span
          class={`flex h-6 items-center gap-1 rounded border border-white px-1.5 text-[14px] leading-4 text-white fine-hover:hover:bg-white fine-hover:hover:text-black ${HOVER}`}
        >
          <button
            type="button"
            onclick={(event) => openMenu(event.currentTarget.parentElement ?? event.currentTarget)}
            class="min-w-0"
          >
            {label}
          </button>
          <button
            type="button"
            aria-label={locale === "en" ? `Remove ${label}` : `Убрать ${label}`}
            onclick={(event) => {
              event.stopPropagation();
              onChange({ ...role, labels: role.labels.filter((item) => item !== label) });
            }}
            class="flex size-4 items-center justify-center"
          >
            <PanelIcon name="x" class="size-4" strokeWidth={1.75} />
          </button>
        </span>
      {/each}

      <button
        type="button"
        onclick={(event) => openMenu(event.currentTarget)}
        class={`flex h-6 items-center gap-1 rounded border border-dashed border-white px-1.5 text-[14px] leading-4 text-white fine-hover:hover:border-solid fine-hover:hover:bg-white fine-hover:hover:text-black ${HOVER}`}
      >
        {locale === "en" ? "+ Role" : "+ Роль"}
      </button>
    </span>
  </div>

  <FloatingMenu
    open={menuOpen}
    anchor={menuAnchor}
    onClose={() => {
      menuOpen = false;
      menuAnchor = null;
    }}
  >
    <div class="w-60">
      <Menu
        options={catalog}
        value=""
        selected={role.labels}
        bordered={false}
        createLabel={locale === "en" ? "New role" : "Новая роль"}
        onChange={(label) =>
          onChange({
            ...role,
            labels: role.labels.includes(label)
              ? role.labels.filter((item) => item !== label)
              : [...role.labels, label],
          })}
        onCreate={(label) => {
          const name = label.trim();
          if (!name) return;
          if (!catalog.includes(name)) onCatalog([...catalog, name]);
          if (!role.labels.includes(name)) {
            onChange({ ...role, labels: [...role.labels, name] });
          }
        }}
        onRemove={(label) => {
          onCatalog(catalog.filter((item) => item !== label));
          onChange({ ...role, labels: role.labels.filter((item) => item !== label) });
        }}
      />
    </div>
  </FloatingMenu>
</div>
