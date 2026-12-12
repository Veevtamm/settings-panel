<script lang="ts">
  import PanelIcon from "./PanelIcon.svelte";
  import type { PairFieldIcon, PanelGlyphName } from "../../core";
  import ValueField from "./ValueField.svelte";

  export interface PairItem {
    icon: PairFieldIcon;
    value: number;
    min?: number;
    max?: number;
    step?: number;
    unit?: string;
    readOnly?: boolean;
    ariaLabel?: string;
    onChange?: (next: number) => void;
  }

  interface Props {
    fields: readonly [PairItem, PairItem];
    onChange?: (index: 0 | 1, next: number) => void;
  }

  let { fields, onChange }: Props = $props();

  const pairIcons: Record<PairFieldIcon, PanelGlyphName> = {
    gapX: "gap-x",
    gapY: "gap-y",
    padX: "pad-x",
    padY: "pad-y",
  };

  function handleChange(index: 0 | 1, field: PairItem, next: number) {
    field.onChange?.(next);
    onChange?.(index, next);
  }
</script>

<span class="flex shrink-0 items-center gap-3">
  {#each fields as field, index (index)}
    <span title={field.ariaLabel} class="flex shrink-0 items-center gap-1">
      <span class="text-white">
        <PanelIcon name={pairIcons[field.icon]} class="pointer-events-none block" />
      </span>
      <ValueField
        value={field.value}
        min={field.min}
        max={field.max}
        step={field.step}
        unit={field.unit}
        readOnly={field.readOnly}
        ariaLabel={field.ariaLabel}
        onChange={(next) => handleChange(index as 0 | 1, field, next)}
      />
    </span>
  {/each}
</span>
