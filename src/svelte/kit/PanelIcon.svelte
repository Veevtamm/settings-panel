<script lang="ts">
  import { cn, LUCIDE_GLYPHS, resolvePanelIcon, type PanelIconName } from "../../core";

  interface Props {
    name: PanelIconName;
    class?: string;
    strokeWidth?: number;
    tone?: "danger";
    style?: string;
  }

  let { name, class: className, strokeWidth = 1.8, tone, style }: Props = $props();

  const resolved = $derived(resolvePanelIcon(name));
  const inner = $derived(resolved ? LUCIDE_GLYPHS[resolved] : undefined);
  const trashOpticalShift = $derived(resolved === "trash-2" ? 1 : 0);
  const mergedStyle = $derived(
    tone === "danger"
      ? style
        ? `color: var(--sp-danger); ${style}`
        : "color: var(--sp-danger)"
      : style,
  );
</script>

<svg
  aria-hidden="true"
  class={cn("size-5 shrink-0", className)}
  fill="none"
  viewBox="0 0 20 20"
  xmlns="http://www.w3.org/2000/svg"
  style={mergedStyle}
>
  {#if inner}
    <g
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width={strokeWidth}
      transform={`translate(2 ${2 - trashOpticalShift}) scale(0.66666667)`}
    >
      {@html inner}
    </g>
  {/if}
</svg>
