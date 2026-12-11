<script lang="ts">
  import { setContext, tick, type Snippet } from "svelte";
  import {
    DOCK_DRAG_PX,
    bindPointerDrag,
    movePanelRow,
    panelRowSlot,
    panelWrapSlot,
    samePanelRowOrder,
    springTo,
    trackVelocity,
  } from "../../core";
  import { SORT_CONTEXT_KEY } from "./sort-context";

  type LiftTone = "black" | "white" | "bare";

  interface Props {
    order: readonly string[];
    onReorder: (nextOrder: string[]) => void;
    axis?: "x" | "y" | "wrap";
    capsule?: boolean;
    lift?: LiftTone;
    class?: string;
    item: Snippet<[id: string]>;
  }

  let {
    order,
    onReorder,
    axis = "y",
    capsule = false,
    lift: liftProp,
    class: className = "",
    item,
  }: Props = $props();

  const liftTone = $derived<LiftTone>(liftProp ?? (capsule ? "black" : "white"));

  let listEl: HTMLDivElement | null = null;
  let liftEl: HTMLDivElement | null = null;
  let lift = $state<{
    html: string;
    width: number;
    height: number;
    theme?: string;
  } | null>(null);

  let liftPlace: { x: number; y: number; offsetX: number; offsetY: number } | null = null;
  let sourceEl: HTMLElement | null = null;
  let flight: { stop: () => void } | null = null;
  let flips: { stop: () => void }[] = [];

  function attachList(node: HTMLDivElement) {
    listEl = node;
    return () => {
      if (listEl === node) listEl = null;
    };
  }

  function releaseSource() {
    if (sourceEl) delete sourceEl.dataset.tlLift;
    sourceEl = null;
    liftPlace = null;
  }

  function dropLift() {
    flight?.stop();
    flight = null;
    releaseSource();
    lift = null;
  }

  function placeLift(x: number, y: number) {
    if (!liftPlace || !liftEl) return;
    liftPlace.x = x;
    liftPlace.y = y;
    liftEl.style.left = `${x - liftPlace.offsetX}px`;
    liftEl.style.top = `${y - liftPlace.offsetY}px`;
  }

  function portalToBody(node: HTMLDivElement) {
    liftEl = node;
    document.body.appendChild(node);
    if (liftPlace) {
      node.style.left = `${liftPlace.x - liftPlace.offsetX}px`;
      node.style.top = `${liftPlace.y - liftPlace.offsetY}px`;
    }
    return () => {
      if (liftEl === node) liftEl = null;
      node.remove();
    };
  }

  function cloneHtml(node: HTMLElement) {
    const html = lift?.html ?? "";
    node.innerHTML = html;
  }

  function runFlip(from: Record<string, { x: number; y: number }>) {
    const root = listEl;
    for (const active of flips) active.stop();
    flips = [];
    if (!root) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const both = axis === "wrap";
    const horizontal = axis === "x";
    const pending: { node: HTMLElement; prev: { x: number; y: number } }[] = [];

    for (const node of root.querySelectorAll<HTMLElement>(":scope > [data-sort-id]")) {
      if (node.hasAttribute("data-tl-lift")) continue;
      const prev = from[node.dataset.sortId ?? ""];
      if (prev == null) continue;
      node.style.transition = "none";
      node.style.transform = "none";
      pending.push({ node, prev });
    }
    if (pending.length === 0) return;

    root.getBoundingClientRect();
    const flights: { stop: () => void }[] = [];
    for (const { node, prev } of pending) {
      const box = node.getBoundingClientRect();
      const dx = both || horizontal ? prev.x - box.left : 0;
      const dy = both || !horizontal ? prev.y - box.top : 0;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      node.style.transform = `translate(${dx}px, ${dy}px)`;
      flights.push(
        springTo(
          dx,
          dy,
          0,
          0,
          0,
          0,
          reduce,
          (x, y) => {
            node.style.transform = `translate(${x}px, ${y}px)`;
          },
          () => {
            node.style.transform = "";
          },
        ),
      );
    }
    flips = flights;
  }

  function handlePointerDown(id: string, event: PointerEvent) {
    if (event.button !== 0 || order.length < 2) return;
    if (flight) dropLift();

    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    const speed = trackVelocity();
    let moved = false;

    bindPointerDrag(pointerId, {
      onMove(ev) {
        if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < DOCK_DRAG_PX) {
          return;
        }
        const root = listEl;
        const target = root?.querySelector<HTMLElement>(`:scope > [data-sort-id="${CSS.escape(id)}"]`);
        if (!root || !target) return;

        if (!moved) {
          moved = true;
          document.documentElement.dataset.phaseDrag = "grab";
          const rect = target.getBoundingClientRect();
          liftPlace = {
            x: ev.clientX,
            y: ev.clientY,
            offsetX: ev.clientX - rect.left,
            offsetY: ev.clientY - rect.top,
          };
          speed.sample(rect.left, rect.top);
          sourceEl = target;
          target.dataset.tlLift = "";
          const themeAttr = root.closest("[data-panel-theme]")?.getAttribute("data-panel-theme") ?? undefined;
          lift = {
            html: target.innerHTML,
            width: rect.width,
            height: rect.height,
            theme: themeAttr,
          };
        } else {
          placeLift(ev.clientX, ev.clientY);
          if (liftPlace) {
            speed.sample(ev.clientX - liftPlace.offsetX, ev.clientY - liftPlace.offsetY);
          }
        }

        const nodes = [...root.children].filter(
          (node): node is HTMLElement =>
            node instanceof HTMLElement && node.hasAttribute("data-sort-id"),
        );

        const hit =
          axis === "wrap"
            ? panelWrapSlot(
                nodes.map((node) => {
                  const rect = node.getBoundingClientRect();
                  return {
                    id: node.dataset.sortId ?? "",
                    left: rect.left,
                    right: rect.right,
                    top: rect.top,
                    bottom: rect.bottom,
                  };
                }),
                id,
                ev.clientX,
                ev.clientY,
              )
            : panelRowSlot(
                nodes.map((node) => {
                  const horizontal = axis === "x";
                  const origin = horizontal
                    ? root.getBoundingClientRect().left
                    : root.getBoundingClientRect().top;
                  const start = origin + (horizontal ? node.offsetLeft : node.offsetTop);
                  const size = horizontal ? node.offsetWidth : node.offsetHeight;
                  return { id: node.dataset.sortId ?? "", top: start, bottom: start + size };
                }),
                id,
                axis === "x" ? ev.clientX : ev.clientY,
              );

        const current = order.filter((itemId) =>
          nodes.some((node) => node.dataset.sortId === itemId),
        );
        const next = hit ? movePanelRow(current, id, hit.index) : current;
        if (!hit || samePanelRowOrder(current, next)) return;

        const from: Record<string, { x: number; y: number }> = {};
        for (const node of root.querySelectorAll<HTMLElement>(":scope > [data-sort-id]")) {
          const box = node.getBoundingClientRect();
          from[node.dataset.sortId ?? ""] = { x: box.left, y: box.top };
        }

        onReorder(next);
        void tick().then(() => runFlip(from));
      },
      onEnd() {
        delete document.documentElement.dataset.phaseDrag;
        const node = liftEl;
        const source = sourceEl;
        if (!moved || !node || !source) {
          dropLift();
          return;
        }
        const from = node.getBoundingClientRect();
        const to = source.getBoundingClientRect();
        const velocity = speed.read();
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const span = Math.hypot(to.left - from.left, to.top - from.top) || 1;
        flight = springTo(
          from.left,
          from.top,
          to.left,
          to.top,
          velocity.x,
          velocity.y,
          reduce,
          (x, y) => {
            node.style.left = `${x}px`;
            node.style.top = `${y}px`;
            const remain = Math.min(1, Math.hypot(to.left - x, to.top - y) / span);
            node.style.transform = `scale(${1 + 0.03 * remain})`;
          },
          () => {
            flight = null;
            releaseSource();
            lift = null;
          },
        );
      },
    });
  }

  setContext(SORT_CONTEXT_KEY, { start: handlePointerDown });

  $effect(() => {
    return () => {
      flight?.stop();
      flight = null;
      for (const active of flips) active.stop();
      flips = [];
      releaseSource();
    };
  });
</script>

<div
  {@attach attachList}
  data-capsule={capsule ? "" : undefined}
  class={`relative ${axis === "y" ? "flex flex-col" : ""} ${capsule ? "rounded-lg bg-black" : ""} ${className}`}
>
  {#each order as id (id)}
    <div data-sort-id={id}>
      {@render item(id)}
    </div>
  {/each}
</div>

{#if lift}
  {#if liftTone === "bare"}
    <div
      {@attach portalToBody}
      {@attach cloneHtml}
      data-new-ui=""
      data-settings-panel=""
      data-chrome=""
      data-row-lift=""
      data-panel-theme={lift.theme}
      class="pointer-events-none fixed z-[110] origin-top-left scale-[1.03] overflow-hidden rounded shadow-[0_8px_24px_rgba(0,0,0,0.28)]"
      style={`width: ${lift.width}px; height: ${lift.height}px;`}
    ></div>
  {:else}
    <div
      {@attach portalToBody}
      data-new-ui=""
      data-settings-panel=""
      data-chrome=""
      data-row-lift=""
      data-panel-theme={lift.theme}
      class="pointer-events-none fixed z-[110] origin-top-left scale-[1.03]"
      style={`width: ${lift.width}px; height: ${lift.height}px;`}
    >
      <div
        {@attach cloneHtml}
        class={`size-full shadow-[0_8px_24px_rgba(0,0,0,0.28)] ${liftTone === "white" ? "bg-white" : "bg-black"}`}
        style="border-radius: 8px;"
      ></div>
    </div>
  {/if}
{/if}
