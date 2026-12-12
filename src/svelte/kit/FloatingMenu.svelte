<script lang="ts">
  import { setContext, type Snippet } from "svelte";
  import {
    EASE_OUT,
    PANEL_ENTER_MS,
    PANEL_EXIT_MS,
    getPrefersReducedMotion,
    subscribeReducedMotion,
  } from "../../core";

  interface Props {
    open: boolean;
    anchor: HTMLElement | null;
    onClose: () => void;
    children?: Snippet;
  }

  const FLOATING_MENU_CONTEXT = Symbol.for("settings-panel:floating-menu");
  setContext(FLOATING_MENU_CONTEXT, true);

  let { open, anchor, onClose, children }: Props = $props();

  let reduce = $state(getPrefersReducedMotion());
  let mounted = $state(false);
  let shown = $state(false);
  let ready = $state(false);
  let above = $state(false);
  let menuHeight = $state(0);
  let box = $state<{ top: number; left: number; width: number; height: number } | null>(null);
  let panelTheme = $state<string | undefined>(undefined);
  let menuEl = $state<HTMLDivElement | null>(null);

  $effect(() => {
    reduce = getPrefersReducedMotion();
    return subscribeReducedMotion(() => {
      reduce = getPrefersReducedMotion();
    });
  });

  $effect(() => {
    if (open) {
      mounted = true;
      return;
    }
    if (!mounted) return;
    shown = false;
    if (reduce) {
      mounted = false;
      ready = false;
      box = null;
      return;
    }
    const timer = window.setTimeout(() => {
      mounted = false;
      ready = false;
      box = null;
    }, PANEL_EXIT_MS);
    return () => window.clearTimeout(timer);
  });

  function place() {
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const panel = anchor.closest("section");
    if (panel) {
      const bounds = panel.getBoundingClientRect();
      const inside = rect.bottom > bounds.top && rect.top < bounds.bottom;
      if (!inside) {
        onClose();
        return;
      }
    }
    const themed = anchor.closest<HTMLElement>("[data-panel-theme]");
    panelTheme = themed?.dataset.panelTheme;
    box = { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
  }

  $effect(() => {
    if (!open) return;
    place();
    const onScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && menuEl?.contains(target)) return;
      onClose();
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", onScroll, true);
    };
  });

  $effect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      onClose();
      anchor?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menuEl?.contains(target) || anchor?.contains(target)) return;
      onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown, true);
    };
  });

  $effect(() => {
    if (!open || !mounted || !menuEl || !box) return;
    const height = menuEl.offsetHeight;
    const pad = 8;
    const width = Math.max(0, box.width - 4);
    let left = box.left;
    const right = left + 2 + width;
    if (right > window.innerWidth - pad) left -= right - (window.innerWidth - pad);
    if (left + 2 < pad) left = pad - 2;
    const spaceBelow = window.innerHeight - (box.top + box.height + 2) - pad;
    const spaceAbove = box.top - 2 - pad;
    const nextAbove = height > spaceBelow && spaceAbove >= height;

    if (Math.abs(left - box.left) > 0.5) {
      box = { ...box, left };
    }
    above = nextAbove;
    menuHeight = height;
    ready = true;

    if (reduce) {
      shown = true;
      return;
    }
    const frame = requestAnimationFrame(() => {
      shown = true;
    });
    return () => cancelAnimationFrame(frame);
  });

  function portal(node: HTMLElement) {
    document.body.appendChild(node);
    return {
      destroy() {
        node.remove();
      },
    };
  }

  const menuStyle = $derived.by(() => {
    if (!box) return "";
    const top = above ? box.top - 2 - menuHeight : box.top + box.height + 2;
    const left = box.left + 2;
    const width = Math.max(0, box.width - 4);
    const transform = shown
      ? ""
      : above
        ? "transform: translateY(4px) scale(0.98);"
        : "transform: translateY(-4px) scale(0.98);";
    const transition =
      reduce || !ready
        ? ""
        : `transition-duration: ${shown ? PANEL_ENTER_MS : PANEL_EXIT_MS}ms; transition-timing-function: ${EASE_OUT};`;
    return `font-family: var(--sp-font-areal); font-weight: 400; letter-spacing: normal; top: ${top}px; left: ${left}px; width: ${width}px; visibility: ${ready ? "visible" : "hidden"}; ${transform} ${transition}`;
  });
</script>

{#if mounted && box}
  <div use:portal data-new-ui="" data-settings-panel="" data-panel-theme={panelTheme}>
    <div
      bind:this={menuEl}
      inert={!open}
      data-chrome=""
      role="presentation"
      onclick={(event) => event.stopPropagation()}
      class={`fixed z-[120] overflow-hidden rounded-lg border border-white ${above ? "origin-bottom" : "origin-top"} ${ready && !reduce ? "transition-[opacity,transform]" : ""} ${shown ? "opacity-100" : "pointer-events-none opacity-0"}`}
      style={menuStyle}
    >
      {#if children}
        {@render children()}
      {/if}
    </div>
  </div>
{/if}
