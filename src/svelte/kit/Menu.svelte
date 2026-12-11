<script lang="ts">
  import { getContext, type Snippet } from "svelte";
  import type { PanelIconName } from "../../core";
  import PanelIcon from "./PanelIcon.svelte";
  import { dangerTextClass, menuHoverClass, menuSurfaceClass } from "./tokens";

  export interface MenuItem {
    id: string;
    label: string;
    icon?: PanelIconName;
    tone?: "danger";
    active?: boolean;
    disabled?: boolean;
    onSelect?: () => void;
  }

  interface Props {
    items?: readonly MenuItem[];
    options?: readonly string[];
    groups?: readonly (readonly string[])[];
    value?: string;
    selected?: readonly string[];
    onChange?: (next: string) => void;
    onCreate?: (label: string) => void;
    onItemAction?: (id: string) => void;
    onRemove?: (id: string) => void;
    bordered?: boolean;
    createLabel?: string;
    mark?: Snippet<[string]>;
  }

  const FLOATING_MENU_CONTEXT = Symbol.for("settings-panel:floating-menu");
  const insideFloating = Boolean(getContext<boolean | undefined>(FLOATING_MENU_CONTEXT));

  let {
    items,
    options,
    groups,
    value,
    selected,
    onChange,
    onCreate,
    onItemAction,
    onRemove,
    bordered = !insideFloating,
    createLabel = "New input",
    mark,
  }: Props = $props();

  let creating = $state(false);
  let draft = $state("");
  let scrollerEl = $state<HTMLDivElement | null>(null);
  let createInputEl = $state<HTMLInputElement | null>(null);
  let edgeTop = $state(false);
  let edgeBottom = $state(false);

  const sections = $derived.by<readonly (readonly MenuItem[])[]>(() => {
    if (items) return [items];
    const raw = groups ?? [options ?? []];
    return raw.map((section) => section.map((option) => ({ id: option, label: option })));
  });

  const rowCount = $derived(sections.reduce((count, section) => count + section.length, 0));

  function syncEdges() {
    const el = scrollerEl;
    if (!el) return;
    edgeTop = el.scrollTop > 1;
    edgeBottom = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
  }

  $effect(() => {
    void rowCount;
    syncEdges();
  });

  $effect(() => {
    if (creating) {
      createInputEl?.focus();
    }
  });

  const maskImage = $derived(
    edgeTop || edgeBottom
      ? `linear-gradient(to bottom, ${edgeTop ? "transparent" : "black"} 0, black 12px, black calc(100% - 16px), ${edgeBottom ? "transparent" : "black"} 100%)`
      : undefined,
  );

  function isItemActive(item: MenuItem): boolean {
    if (item.active !== undefined) return item.active;
    if (selected) return selected.includes(item.id);
    return value !== undefined && item.id === value;
  }

  function handleSelect(item: MenuItem) {
    if (item.disabled) return;
    item.onSelect?.();
    onChange?.(item.id);
  }
</script>

<div
  role="menu"
  class={`flex flex-col p-1 text-[14px] leading-none ${bordered ? `${menuSurfaceClass} rounded-lg` : "bg-black text-white"}`}
>
  <div
    bind:this={scrollerEl}
    onscroll={syncEdges}
    class="overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    style={`max-height: 144px;${maskImage ? ` mask-image: ${maskImage}; -webkit-mask-image: ${maskImage};` : ""}`}
  >
    {#each sections as section, sectionIndex (`${section[0]?.id ?? "empty"}-${sectionIndex}`)}
      <div class="flex flex-col">
        {#each section as item (item.id)}
          {@const active = isItemActive(item)}
          {@const isDanger = item.tone === "danger"}
          <div
            class={`group/item flex h-6 items-center gap-1 rounded px-0.5 ${item.disabled ? "opacity-40" : menuHoverClass} ${isDanger ? dangerTextClass : ""}`}
          >
            <button
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onclick={() => handleSelect(item)}
              class="flex min-w-0 flex-1 items-center gap-1 bg-transparent p-0 text-left text-inherit"
            >
              {#if mark}
                <span class="flex size-5 shrink-0 items-center justify-center">
                  {@render mark(item.id)}
                </span>
              {:else if item.icon}
                <span class="flex size-5 shrink-0 items-center justify-center">
                  <PanelIcon name={item.icon} class="size-5" tone={item.tone} />
                </span>
              {:else}
                <PanelIcon name="check" class={`size-5 ${active ? "" : "opacity-0"}`} />
              {/if}

              <span
                class="min-w-0 flex-1 truncate text-left decoration-1 underline-offset-[3px] fine-hover:group-hover/item:underline"
              >
                {item.label}
              </span>

              {#if mark || item.icon}
                <PanelIcon name="check" class={`size-5 ${active ? "" : "opacity-0"}`} />
              {/if}
            </button>

            {#if onRemove}
              <button
                type="button"
                aria-label={`Удалить ${item.label}`}
                onclick={(event) => {
                  event.stopPropagation();
                  onRemove(item.id);
                }}
                class="flex size-4 shrink-0 items-center justify-center bg-transparent p-0 text-inherit opacity-0 group-hover/item:opacity-100 focus-visible:opacity-100"
              >
                <PanelIcon name="x" class="size-4" strokeWidth={1.75} />
              </button>
            {:else if onItemAction}
              <button
                type="button"
                aria-label={`Действие · ${item.label}`}
                onclick={() => onItemAction(item.id)}
                class="flex size-5 shrink-0 items-center justify-center bg-transparent p-0 text-inherit opacity-0 group-hover/item:opacity-50"
              >
                <svg viewBox="0 0 20 20" class="size-5" aria-hidden="true">
                  <g fill="currentColor" transform="translate(2 2) scale(0.666667)">
                    <circle cx="5" cy="12" r="1" />
                    <circle cx="12" cy="12" r="1" />
                    <circle cx="19" cy="12" r="1" />
                  </g>
                </svg>
              </button>
            {/if}
          </div>
        {/each}
      </div>
    {/each}
  </div>

  {#if creating}
    <input
      bind:this={createInputEl}
      aria-label="Название"
      value={draft}
      oninput={(event) => {
        draft = event.currentTarget.value;
      }}
      onblur={(event) => {
        const label = event.currentTarget.value.trim();
        if (label) onCreate?.(label);
        creating = false;
        draft = "";
      }}
      onkeydown={(event) => {
        if (event.key === "Enter") {
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          event.stopPropagation();
          creating = false;
          draft = "";
        }
      }}
      class="h-6 bg-transparent px-1 text-white outline-none"
    />
  {:else if onCreate}
    <button
      type="button"
      onclick={() => {
        creating = true;
      }}
      class={`${rowCount > 0 ? "mt-1" : ""} flex h-6 items-center gap-1 rounded px-0.5 ${menuHoverClass}`}
    >
      <PanelIcon name="plus" class="size-5" />
      {createLabel}
    </button>
  {/if}
</div>
