<script lang="ts">
  import PanelIcon from "../kit/PanelIcon.svelte";
  import { dangerTextClass, menuHoverClass, menuSurfaceClass } from "../kit/tokens";
  import type { AdminMenuItem } from "./types";

  interface Props {
    items: readonly AdminMenuItem[];
    onSelect?: (id: string) => void;
  }

  let { items, onSelect }: Props = $props();
</script>

<div role="menu" class={`w-[220px] rounded-lg p-1 text-[14px] leading-none ${menuSurfaceClass}`}>
  {#each items as item (item.id)}
    <button
      type="button"
      role="menuitem"
      onclick={() => onSelect?.(item.id)}
      class={`flex h-6 w-full items-center gap-1 rounded px-0.5 text-left ${menuHoverClass} ${
        item.danger ? dangerTextClass : ""
      }`}
    >
      <PanelIcon
        name={item.editorGlyph ? "square-pen" : item.icon}
        class="size-4"
        tone={item.danger ? "danger" : undefined}
      />
      <span class="truncate">{item.label}</span>
    </button>
  {/each}
</div>
