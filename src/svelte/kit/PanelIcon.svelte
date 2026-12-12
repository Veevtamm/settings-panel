<script lang="ts">
  import {
    cn,
    isPanelGlyph,
    LUCIDE_GLYPHS,
    PANEL_GLYPHS,
    resolvePanelIcon,
    type PanelGlyph,
    type PanelIconName,
  } from "../../core";

  interface Props {
    name: PanelIconName;
    class?: string;
    strokeWidth?: number;
    tone?: "danger";
    style?: string;
  }

  let { name, class: className, strokeWidth, tone, style }: Props = $props();

  const glyph = $derived.by<PanelGlyph | string | undefined>(() => {
    const resolved = resolvePanelIcon(name);
    if (!resolved) return;
    return isPanelGlyph(resolved) ? PANEL_GLYPHS[resolved] : LUCIDE_GLYPHS[resolved];
  });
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
  class={cn("size-4 shrink-0", className)}
  fill="none"
  viewBox="0 0 20 20"
  xmlns="http://www.w3.org/2000/svg"
  style={mergedStyle}
  stroke="currentColor"
  stroke-linecap="round"
  stroke-linejoin="round"
  stroke-width={strokeWidth ?? 1.6}
>
  {#if typeof glyph === "string"}
    <g transform="translate(2 2) scale(0.66666667)" stroke-width={strokeWidth ?? 1.8}>
      {@html glyph}
    </g>
  {:else if glyph}
    {#if glyph.line}<path d={glyph.line} class:auto-weight={strokeWidth == null} />{/if}
    {#if glyph.solid}<path d={glyph.solid} fill="currentColor" stroke="none" />{/if}
  {/if}
</svg>

<style>
  /* Preserve the outline at the kit's smaller optical sizes. */
  svg:global(.size-4) .auto-weight {
    stroke-width: 1.8;
  }
  svg:global(.size-3\.5) .auto-weight,
  svg:global(.size-3) .auto-weight {
    stroke-width: 1.9;
  }
</style>
