<script lang="ts">
  import { getContext } from "svelte";
  import { DOCK_DRAG_PX } from "../../core";
  import Sortable from "../kit/Sortable.svelte";
  import { SORT_CONTEXT_KEY, type SortContext } from "../kit/sort-context";
  import ProjectRow from "./ProjectRow.svelte";
  import {
    adminProjectName,
    adminProjectStatus,
    type AdminProject,
  } from "./types";

  interface Props {
    order: readonly string[];
    projects: readonly AdminProject[];
    hidden?: readonly string[];
    removed?: readonly string[];
    cue?: boolean;
    line?: "year" | "status";
    savedProjects?: readonly AdminProject[];
    locale?: "ru" | "en";
    onOrder: (next: string[]) => void;
    onOpen?: (id: string) => void;
    onMenu?: (id: string, x: number, y: number) => void;
  }

  let {
    order,
    projects,
    hidden = [],
    removed = [],
    cue = true,
    line = "year",
    savedProjects,
    locale = "ru",
    onOrder,
    onOpen,
    onMenu,
  }: Props = $props();

  const byId = $derived(new Map(projects.map((project) => [project.id, project])));
  const hiddenSet = $derived(new Set(hidden));
  const removedSet = $derived(new Set(removed));
  const ids = $derived(order.filter((id) => byId.has(id)));
  const savedById = $derived(
    savedProjects ? new Map(savedProjects.map((item) => [item.id, item])) : null,
  );

  let suppressClick = false;
  let downPos: { x: number; y: number } | null = null;

  function trackDragStart(event: PointerEvent) {
    suppressClick = false;
    downPos = { x: event.clientX, y: event.clientY };
    const onMove = (ev: PointerEvent) => {
      if (!downPos) return;
      if (Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y) >= DOCK_DRAG_PX) {
        suppressClick = true;
      }
    };
    const onUp = () => {
      downPos = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }
</script>

{#snippet rowContent(id: string)}
  {@const sort = getContext<SortContext | null | undefined>(SORT_CONTEXT_KEY)}
  {@const project = byId.get(id)}
  {@const index = ids.indexOf(id)}
  {#if project}
    {@const cover = project.photos[0]}
    {@const gone = removedSet.has(id)}
    {@const concealed = hiddenSet.has(id)}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="select-none"
      onpointerdown={(event) => {
        if (event.button !== 0) return;
        event.stopPropagation();
        trackDragStart(event);
        sort?.start(id, event);
      }}
      onclick={() => {
        if (suppressClick) {
          suppressClick = false;
          return;
        }
        onOpen?.(id);
      }}
      oncontextmenu={(event) => {
        if (!onMenu) return;
        event.preventDefault();
        onMenu(id, event.clientX, event.clientY);
      }}
    >
      <ProjectRow
        title={adminProjectName(project, locale)}
        meta={line === "status"
          ? adminProjectStatus(project, savedById?.get(project.id), locale)
          : project.year}
        status={gone
          ? "removed"
          : concealed
            ? "hidden"
            : project.status ?? (project.published ? undefined : "draft")}
        tone={project.tone}
        image={cover?.src}
        {cue}
        {locale}
        alone={ids.length === 1}
        edge={ids.length > 1
          ? index === 0
            ? "first"
            : index === ids.length - 1
              ? "last"
              : undefined
          : undefined}
        onGripPointerDown={(event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          event.stopPropagation();
          trackDragStart(event);
          sort?.start(id, event);
        }}
      />
    </div>
  {/if}
{/snippet}

<Sortable order={ids} onReorder={onOrder} capsule lift="black" item={rowContent} />
