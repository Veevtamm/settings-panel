<script lang="ts">
  import {
    SKIP_PATTERN_ROWS,
    parseSkipCells,
    serializeSkipCells,
  } from "../../core";
  import { skipCellClass } from "./tokens";

  interface Props {
    value: string;
    columns: number;
    rows?: number;
    label?: string;
    onChange?: (next: string) => void;
  }

  let {
    value,
    columns,
    rows = SKIP_PATTERN_ROWS,
    label = "Skip cells",
    onChange,
  }: Props = $props();

  const grid = $derived(parseSkipCells(value, rows));
  const columnIndices = $derived(
    Array.from({ length: Math.max(1, columns) }, (_, index) => index),
  );

  function toggle(row: number, col: number) {
    const next = grid.map((cols) => [...cols]);
    const at = next[row].indexOf(col);
    if (at >= 0) {
      next[row].splice(at, 1);
    } else {
      next[row] = [...next[row], col].sort((a, b) => a - b);
    }
    onChange?.(serializeSkipCells(next));
  }
</script>

<div role="group" aria-label={label} class="flex shrink-0 flex-col gap-1">
  {#each grid as cols, row (row)}
    <div class="flex gap-1">
      {#each columnIndices as col (col)}
        {@const off = cols.includes(col)}
        <button
          type="button"
          role="checkbox"
          aria-checked={off}
          aria-label={`${label}: row ${row + 1}, column ${col + 1}`}
          title={off ? "Empty cell — click to restore" : "Click to skip"}
          onclick={() => toggle(row, col)}
          class={skipCellClass(off)}
        >
          {#if off}
            <svg
              viewBox="0 0 24 24"
              class="pointer-events-none absolute inset-0 size-6"
              fill="none"
              aria-hidden="true"
            >
              <rect
                x="0.5"
                y="0.5"
                width="23"
                height="23"
                rx="3.5"
                stroke="currentColor"
                stroke-width="1"
                stroke-dasharray="2 2"
              />
            </svg>
          {/if}
        </button>
      {/each}
    </div>
  {/each}
</div>
