<script lang="ts">
  import {
    isPanelGlyph,
    LUCIDE_ICON_NAMES,
    PANEL_GLYPH_NAMES,
    type PanelIconName,
  } from "../../src/core";
  import { PanelIcon } from "../../src/svelte/kit";

  const extraIcons = LUCIDE_ICON_NAMES.filter(name => !isPanelGlyph(name));
  let expanded = $state(false);
  let selected = $state<PanelIconName>("timeline");
</script>

{#snippet icons(names: readonly PanelIconName[])}
  <div class="grid grid-cols-[repeat(auto-fit,minmax(40px,1fr))] gap-1">
    {#each names as name (name)}
      <label
        title={name}
        class="relative flex h-10 cursor-pointer items-center justify-center rounded-lg fine-hover:hover:inset-ring fine-hover:hover:inset-ring-black has-checked:bg-black has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-1"
      >
        <input
          type="radio"
          name="kit-icon"
          aria-label={name}
          value={name}
          checked={selected === name}
          onchange={() => selected = name}
          class="absolute inset-0 size-full cursor-pointer opacity-0"
        />
        <PanelIcon {name} />
      </label>
    {/each}
  </div>
{/snippet}

<article id="icons" class="col-span-full flex min-w-0 scroll-mt-32 flex-col gap-3 rounded-2xl bg-white p-2 text-black">
  <h3 class="flex items-center gap-1.5 text-[15px]">
    <PanelIcon name="layout-grid" /> Иконки
    <span class="ml-auto font-mono text-[11px] text-black/60">{PANEL_GLYPH_NAMES.length} шт.</span>
  </h3>
  <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black p-2 text-white">
    <div class="flex min-w-0 items-center gap-2">
      <PanelIcon name={selected} class="size-10" />
      <code class="min-w-0 select-all font-mono text-[13px] wrap-anywhere">{selected}</code>
    </div>
    <div class="flex gap-1">
      {#each ["ink", "paper", "danger"] as surface}
        <span class={`flex items-center gap-3 rounded-md px-2 py-1 ${surface === "ink" ? "text-white" : "bg-white text-black"}`}>
          {#each [16, 20] as size}
            <span class="flex flex-col items-center gap-1 font-mono text-[11px] leading-3">
              <span class="flex h-5 items-center">
                <PanelIcon
                  name={selected}
                  class={size === 16 ? "size-4" : "size-5"}
                  tone={surface === "danger" ? "danger" : undefined}
                />
              </span>
              <span class="opacity-75">{size}</span>
            </span>
          {/each}
        </span>
      {/each}
    </div>
  </div>
  {@render icons(PANEL_GLYPH_NAMES)}
  <details bind:open={expanded} class="group border-t border-black/15 pt-1">
    <summary class="flex h-7 cursor-pointer list-none items-center justify-between pl-1 text-[12px]">
      Дополнительные · Lucide · {extraIcons.length}
      <PanelIcon name="chevron-down" class="size-4 group-open:rotate-180" />
    </summary>
    <div class="max-h-[240px] overflow-y-auto overscroll-contain [scrollbar-width:thin]">
      {#if expanded}{@render icons(extraIcons)}{/if}
    </div>
  </details>
</article>
