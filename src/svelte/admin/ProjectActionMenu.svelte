<script lang="ts">
  import type { PanelTheme } from "../../core";
  import ProjectMenu from "./ProjectMenu.svelte";
  import type { AdminMenuBox, AdminMenuItem } from "./types";

  interface Props {
    anchor: { top: number; left: number };
    hit?: AdminMenuBox;
    hidden: boolean;
    fromRow: boolean;
    canDiscard: boolean;
    theme: PanelTheme;
    locale?: "ru" | "en";
    onClose: () => void;
    onOpen: () => void;
    onEdit: () => void;
    onHidden: () => void;
    onDiscard?: () => void;
    onDelete: () => void;
  }

  let {
    anchor,
    hit,
    hidden,
    fromRow,
    canDiscard,
    theme,
    locale = "ru",
    onClose,
    onOpen,
    onEdit,
    onHidden,
    onDiscard,
    onDelete,
  }: Props = $props();

  let menuEl = $state<HTMLDivElement | null>(null);

  const items = $derived.by<AdminMenuItem[]>(() => {
    const list: AdminMenuItem[] = [
      { id: "open", label: locale === "en" ? "Open page" : "Открыть страницу", icon: "link" },
      {
        id: "hide",
        label: hidden
          ? locale === "en"
            ? "Publish"
            : "Опубликовать"
          : locale === "en"
            ? "Unpublish"
            : "Снять с сайта",
        icon: hidden ? "eye" : "eye-off",
      },
    ];
    if (canDiscard) {
      list.push({
        id: "discard",
        label: locale === "en" ? "Discard draft" : "Удалить черновик",
        icon: "rotate-ccw",
      });
    }
    list.push({
      id: "delete",
      label: locale === "en" ? "Delete project" : "Удалить проект",
      icon: "trash-2",
      danger: true,
    });
    if (fromRow) {
      list.unshift({
        id: "edit",
        label: locale === "en" ? "Edit" : "Редактировать",
        icon: "folder",
        editorGlyph: true,
      });
    }
    return list;
  });

  function portalToBody(node: HTMLDivElement) {
    menuEl = node;
    document.body.appendChild(node);
    return () => {
      if (menuEl === node) menuEl = null;
      node.remove();
    };
  }

  $effect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const inside = (box: AdminMenuBox, x: number, y: number) => {
      const pad = 12;
      return x >= box.left - pad && x <= box.right + pad && y >= box.top - pad && y <= box.bottom + pad;
    };
    const onMove = (event: PointerEvent) => {
      const menu = menuEl?.getBoundingClientRect();
      if (!menu) return;
      if (
        !inside(menu, event.clientX, event.clientY) &&
        !(hit && inside(hit, event.clientX, event.clientY))
      ) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointermove", onMove);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointermove", onMove);
    };
  });
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  {@attach portalToBody}
  data-chrome=""
  data-settings-panel=""
  data-new-ui=""
  data-panel-theme={theme}
  class="fixed z-[120]"
  style={`top: ${anchor.top}px; left: ${anchor.left}px;`}
  oncontextmenu={(event) => event.preventDefault()}
>
  <ProjectMenu
    {items}
    onSelect={(id) => {
      if (id === "edit") onEdit();
      else if (id === "open") onOpen();
      else if (id === "hide") onHidden();
      else if (id === "discard") onDiscard?.();
      else if (id === "delete") onDelete();
      onClose();
    }}
  />
</div>
