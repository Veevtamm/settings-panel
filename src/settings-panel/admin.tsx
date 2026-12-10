"use client";

import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CodeField } from "./code-field";
import {
  ChangedName,
  DockAnchorContext,
  DockButton,
  DockedWindows,
  FloatWindow,
  HideDockKeys,
  IconPick,
  KitTheme,
  Menu,
  PanelIcon,
  PanelLocale,
  Pop,
  Row,
  ScreenDock,
  Section,
  SectionFoldContext,
  Segment,
  Sortable,
  ValueField,
  WindowTitle,
  dangerTextClass,
  menuSurfaceClass,
  panelHeightCap,
  rowLabel,
  tr,
  useHideDockShortcut,
  type DockAnchor,
} from "./kit-chrome";
import { samePanelRowOrder } from "../lib/panel-rows";
import { useRowOrderDrag } from "./row-order-drag";
import { usePrefersReducedMotion } from "../lib/prefers-reduced-motion";
import type { LucideIconName } from "../lucide-glyphs";
import { PROJECT_MENU_WIDTH, ProjectMenu, type ProjectMenuItem } from "./project-menu";
import { ProjectRow } from "./project-row";
import { SectionCollapse } from "./row";
import { TextField } from "./text-field";
import { PANEL_VERSION } from "../version";
import {
  adminSlug,
  uniqueAdminSlug,
  type AdminLength,
  type AdminPhoto,
  type AdminPreview,
  type AdminProject,
  type AdminRole,
} from "../lib/admin-catalog";

export {
  adminSlug,
  discardAdminDraft,
  uniqueAdminSlug,
  type AdminCatalog,
  type AdminLength,
  type AdminPhoto,
  type AdminPreview,
  type AdminProject,
  type AdminRole,
  type AdminWrite,
} from "../lib/admin-catalog";

export type AdminSignInKind = "code" | "password";

export type AdminPageSection = {
  id: string;
  title: string;
  icon?: LucideIconName;
  defaultClosed?: boolean;
  content: ReactNode;
};

const HOVER = "transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none";

function sameProject(a: AdminProject | undefined, b: AdminProject | undefined) {
  if (!a || !b) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

function projectName(project: AdminProject, locale: "ru" | "en") {
  return project.name.trim() || tr(locale, "Новый проект", "New project");
}

function projectListStatus(project: AdminProject, saved: AdminProject | undefined, locale: "ru" | "en") {
  const dirty = saved != null && !sameProject(project, saved);
  if (project.published && dirty) return tr(locale, "на сайте · есть изменения", "online · changes");
  if (project.published) return tr(locale, "на сайте", "online");
  return tr(locale, "черновик", "draft");
}

function AdminPublish({
  busy,
  onReset,
  onSave,
  onPublish,
}: {
  busy: boolean;
  onReset: () => void;
  onSave?: () => void;
  onPublish: () => void;
}) {
  const locale = useContext(PanelLocale);
  return (
    <span className="flex w-full items-center gap-1">
      <button
        type="button"
        aria-label={tr(locale, "Сбросить", "Reset")}
        onClick={onReset}
        className={`flex size-8 shrink-0 items-center justify-center rounded-lg border border-black text-black fine-hover:hover:bg-black fine-hover:hover:text-white ${HOVER}`}
      >
        <PanelIcon name="eraser" className="size-5" />
      </button>
      {onSave ? (
        <button
          type="button"
          aria-label={tr(locale, "Сохранить", "Save")}
          disabled={busy}
          onClick={onSave}
          className={`flex size-8 shrink-0 items-center justify-center rounded-lg border border-black text-black fine-hover:hover:bg-black fine-hover:hover:text-white disabled:opacity-50 ${HOVER}`}
        >
          <PanelIcon name="save" className="size-5" />
        </button>
      ) : null}
      <button
        type="button"
        disabled={busy}
        onClick={onPublish}
        className={`flex h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded-lg border border-black px-2.5 text-[14px] leading-4 text-black fine-hover:hover:bg-black fine-hover:hover:text-white disabled:opacity-50 ${HOVER}`}
      >
        <PanelIcon name="send" />
        {tr(locale, "Опубликовать", "Publish")}
      </button>
    </span>
  );
}

function ProjectMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden className={className} fill="none" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} transform="translate(2 2) scale(0.66666667)">
        <path d="M12 3H5C4.46957 3 3.96086 3.21071 3.58579 3.58579C3.21071 3.96086 3 4.46957 3 5V19C3 19.5304 3.21071 20.0391 3.58579 20.4142C3.96086 20.7893 4.46957 21 5 21H19C19.5304 21 20.0391 20.7893 20.4142 20.4142C20.7893 20.0391 21 19.5304 21 19V12M18.375 2.62523C18.7728 2.2274 19.3124 2.00391 19.875 2.00391C20.4376 2.00391 20.9771 2.2274 21.375 2.62523C21.7728 3.02305 21.9963 3.56262 21.9963 4.12523C21.9963 4.68784 21.7728 5.2274 21.375 5.62523L12.362 14.6392C12.1245 14.8765 11.8312 15.0501 11.509 15.1442L8.63597 15.9842C8.54992 16.0093 8.45871 16.0108 8.37188 15.9886C8.28505 15.9663 8.2058 15.9212 8.14242 15.8578C8.07904 15.7944 8.03386 15.7151 8.01162 15.6283C7.98937 15.5415 7.99087 15.4503 8.01597 15.3642L8.85597 12.4912C8.9505 12.1693 9.12451 11.8763 9.36197 11.6392L18.375 2.62523Z" />
      </g>
    </svg>
  );
}

type MenuBox = { left: number; right: number; top: number; bottom: number };

function placeMenu(box: MenuBox, align: "cursor" | "button", count: number) {
  const width = PROJECT_MENU_WIDTH;
  const height = count * 24 + 8;
  const margin = 8;
  let left = align === "button" ? box.right - width : box.left;
  let top = align === "button" ? box.bottom + 4 : box.top;
  if (left < margin) left = align === "button" ? box.left : margin;
  if (left + width > window.innerWidth - margin) left = Math.max(margin, window.innerWidth - margin - width);
  if (top + height > window.innerHeight - margin) top = align === "button" ? box.top - 4 - height : box.top - height;
  return { top: Math.max(margin, top), left: Math.max(margin, left) };
}

function adminMenuItems(hidden: boolean, fromRow: boolean, canDiscard: boolean, locale: "ru" | "en"): ProjectMenuItem[] {
  const items: ProjectMenuItem[] = [
    { id: "open", label: tr(locale, "Открыть страницу", "Open page"), icon: "link" },
    { id: "hide", label: hidden ? tr(locale, "Опубликовать", "Publish") : tr(locale, "Снять с сайта", "Unpublish"), icon: hidden ? "eye" : "eye-off" },
  ];
  if (canDiscard) items.push({ id: "discard", label: tr(locale, "Удалить черновик", "Discard draft"), icon: "rotate-ccw" });
  items.push({ id: "delete", label: tr(locale, "Удалить проект", "Delete project"), icon: "trash-2", danger: true });
  if (fromRow) items.unshift({ id: "edit", label: tr(locale, "Редактировать", "Edit"), icon: "folder", glyph: <ProjectMark className="size-4" /> });
  return items;
}

function MenuDots() {
  return (
    <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
      <g fill="currentColor">
        <circle cx="4.5" cy="10" r="1.15" />
        <circle cx="10" cy="10" r="1.15" />
        <circle cx="15.5" cy="10" r="1.15" />
      </g>
    </svg>
  );
}

function ProjectActionMenu({
  anchor,
  hit,
  hidden,
  fromRow,
  canDiscard,
  theme,
  onClose,
  onOpen,
  onEdit,
  onHidden,
  onDiscard,
  onDelete,
}: {
  anchor: { top: number; left: number };
  /** Button or pointer box. The menu stays open while the pointer is on it. */
  hit?: MenuBox;
  hidden: boolean;
  fromRow: boolean;
  canDiscard: boolean;
  theme: "light" | "dark";
  onClose: () => void;
  onOpen: () => void;
  onEdit: () => void;
  onHidden: () => void;
  onDiscard?: () => void;
  onDelete: () => void;
}) {
  const locale = useContext(PanelLocale);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const inside = (box: { left: number; right: number; top: number; bottom: number }, x: number, y: number) => {
      const pad = 12;
      return x >= box.left - pad && x <= box.right + pad && y >= box.top - pad && y <= box.bottom + pad;
    };
    const onMove = (event: PointerEvent) => {
      const menu = menuRef.current?.getBoundingClientRect();
      if (!menu) return;
      if (!inside(menu, event.clientX, event.clientY) && !(hit && inside(hit, event.clientX, event.clientY))) onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointermove", onMove);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointermove", onMove);
    };
  }, [hit, onClose]);
  return createPortal(
    <div
      ref={menuRef}
      data-chrome=""
      data-settings-panel=""
      data-new-ui=""
      data-panel-theme={theme}
      className="fixed z-[120]"
      style={{ top: anchor.top, left: anchor.left }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <ProjectMenu
        items={adminMenuItems(hidden, fromRow, canDiscard, locale)}
        onSelect={(id) => {
          onClose();
          if (id === "edit") onEdit();
          else if (id === "open") onOpen();
          else if (id === "hide") onHidden();
          else if (id === "discard") onDiscard?.();
          else if (id === "delete") onDelete();
        }}
      />
    </div>,
    document.body,
  );
}

function DeleteProjectDialog({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  const locale = useContext(PanelLocale);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center px-4">
      <div role="dialog" aria-modal="true" aria-labelledby="delete-project-title" className="w-full max-w-[240px] rounded-2xl bg-white p-3 shadow-[0_8px_24px_rgba(0,0,0,0.18)]">
        <p id="delete-project-title" className="text-center text-[14px] leading-5">{tr(locale, "Удалить проект?", "Delete this project?")}</p>
        <div className="mt-3 flex gap-1">
          <button type="button" autoFocus onClick={onCancel} className={`flex h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded-lg border border-black px-2 text-[14px] leading-4 text-black fine-hover:hover:bg-black fine-hover:hover:text-white ${HOVER}`}>
            <PanelIcon name="x" />
            {tr(locale, "Отмена", "Cancel")}
          </button>
          <button type="button" onClick={onConfirm} className={`flex h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded-lg border border-[color:var(--sp-danger)] px-2 text-[14px] leading-4 text-[color:var(--sp-danger)] fine-hover:hover:bg-[var(--sp-danger)] fine-hover:hover:text-[color:var(--sp-on-danger)] ${HOVER}`}>
            <PanelIcon name="trash-2" />
            {tr(locale, "Удалить", "Delete")}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminProjectList({
  order,
  projects,
  hidden = [],
  removed = [],
  cue = true,
  line = "year",
  savedProjects,
  onOrder,
  onOpen,
  onMenu,
}: {
  order: readonly string[];
  projects: readonly AdminProject[];
  hidden?: readonly string[];
  removed?: readonly string[];
  /** Chevron on hover. The home list does not open a project. */
  cue?: boolean;
  /** Projects window shows the status. The home list keeps the year. */
  line?: "year" | "status";
  savedProjects?: readonly AdminProject[];
  onOrder: (next: string[]) => void;
  onOpen?: (id: string) => void;
  /** Right click opens the same menu as the editor’s three dots. */
  onMenu?: (id: string, x: number, y: number) => void;
}) {
  const locale = useContext(PanelLocale);
  const byId = new Map(projects.map((project) => [project.id, project]));
  const hiddenSet = new Set(hidden);
  const removedSet = new Set(removed);
  const ids = order.filter((id) => byId.has(id));
  const drag = useRowOrderDrag(ids, onOrder, { lift: "black" });

  return (
    <>
      <div ref={drag.listRef} className="relative flex w-full flex-col rounded-lg bg-black">
        {ids.map((id, index) => {
          const project = byId.get(id);
          if (!project) return null;
          const cover = project.photos[0];
          const gone = removedSet.has(id);
          const concealed = hiddenSet.has(id);
          return (
            <div
              key={id}
              data-sort-id={id}
              className="select-none"
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                event.stopPropagation();
                drag.onPointerDown(id, event);
              }}
              onClick={() => {
                if (drag.consumeDrag()) return;
                onOpen?.(id);
              }}
              onContextMenu={(event) => {
                if (!onMenu) return;
                event.preventDefault();
                onMenu(id, event.clientX, event.clientY);
              }}
            >
              <ProjectRow
                title={projectName(project, locale)}
                meta={
                  line === "status"
                    ? projectListStatus(project, savedProjects?.find((item) => item.id === project.id), locale)
                    : project.year
                }
                status={gone ? "removed" : concealed ? "hidden" : project.status ?? (project.published ? undefined : "draft")}
                tone={project.tone}
                image={cover?.src}
                cue={cue}
                edge={index === 0 ? "first" : index === ids.length - 1 ? "last" : undefined}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  drag.onPointerDown(id, event);
                }}
              />
            </div>
          );
        })}
      </div>
      {drag.lift}
    </>
  );
}

function RoleCard({
  role,
  catalog,
  onChange,
  onRemove,
  onCatalog,
}: {
  role: AdminRole;
  catalog: readonly string[];
  onChange: (next: AdminRole) => void;
  onRemove: () => void;
  onCatalog: (next: string[]) => void;
}) {
  const locale = useContext(PanelLocale);
  const [menu, setMenu] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLSpanElement>(null);
  const anchor = useRef<HTMLElement | null>(null);

  function openMenu(target: HTMLElement) {
    const row = chips.current;
    if (!row) return;
    if (menu != null && anchor.current === target) {
      anchor.current = null;
      setMenu(null);
      return;
    }
    const chipBox = target.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    anchor.current = target;
    setMenu(chipBox.bottom - rowBox.top + 4);
  }

  useEffect(() => {
    if (menu == null) return;
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && root.current?.contains(event.target)) return;
      setMenu(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(null);
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  return (
    <div ref={root} className={`relative w-full ${menu != null ? "z-20" : ""}`}>
      <span
        data-grip=""
        className="group/grip absolute inset-y-0 -left-2 z-10 flex w-2 cursor-grab touch-none items-center justify-center"
      >
        <span className="hidden flex-col gap-[3px] group-hover/grip:flex">
          <i className="size-1 rounded-full bg-black" />
          <i className="size-1 rounded-full bg-black" />
          <i className="size-1 rounded-full bg-black" />
        </span>
      </span>
      <div className="flex flex-col gap-1.5 rounded-lg bg-black p-1 text-white">
        <span className="flex items-center gap-2">
          <input
            value={role.name}
            aria-label={tr(locale, "Имя", "Name")}
            placeholder={tr(locale, "Имя или ник", "Name or handle")}
            spellCheck={false}
            onChange={(event) => onChange({ ...role, name: event.target.value })}
            className="min-w-0 flex-1 bg-transparent text-[14px] leading-4 text-white outline-none placeholder:text-white/50"
          />
          <button
            type="button"
            aria-label={tr(locale, "Удалить", "Delete")}
            onClick={onRemove}
            className="flex size-6 shrink-0 items-center justify-center rounded text-white transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"
          >
            <PanelIcon name="x" className="size-5" />
          </button>
        </span>
        <span ref={chips} className="relative flex flex-wrap items-center gap-1">
          {role.labels.map((label) => (
            <span key={label} className={`flex h-6 items-center gap-1 rounded border border-white px-1.5 text-[14px] leading-4 text-white fine-hover:hover:bg-white fine-hover:hover:text-black ${HOVER}`}>
              <button type="button" onClick={(event) => openMenu(event.currentTarget.parentElement ?? event.currentTarget)} className="min-w-0">
                {label}
              </button>
              <button
                type="button"
                aria-label={tr(locale, `Убрать ${label}`, `Remove ${label}`)}
                onClick={() => onChange({ ...role, labels: role.labels.filter((item) => item !== label) })}
                className="flex size-4 items-center justify-center"
              >
                <PanelIcon name="x" className="size-4" strokeWidth={1.75} />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={(event) => openMenu(event.currentTarget)}
            className={`flex h-6 items-center gap-1 rounded border border-dashed border-white px-1.5 text-[14px] leading-4 text-white fine-hover:hover:border-solid fine-hover:hover:bg-white fine-hover:hover:text-black ${HOVER}`}
          >
            {tr(locale, "+ Роль", "+ Role")}
          </button>
          {menu != null ? (
            <div className={`absolute left-0 z-30 w-60 overflow-hidden rounded-lg ${menuSurfaceClass}`} style={{ top: menu }}>
              <Menu
                options={[...catalog]}
                value=""
                selected={role.labels}
                onChange={(label) =>
                  onChange({
                    ...role,
                    labels: role.labels.includes(label) ? role.labels.filter((item) => item !== label) : [...role.labels, label],
                  })
                }
                onCreate={(label) => {
                  const name = label.trim();
                  if (!name) return;
                  if (!catalog.includes(name)) onCatalog([...catalog, name]);
                  if (!role.labels.includes(name)) onChange({ ...role, labels: [...role.labels, name] });
                }}
                onRemove={(label) => {
                  onCatalog(catalog.filter((item) => item !== label));
                  onChange({ ...role, labels: role.labels.filter((item) => item !== label) });
                }}
              />
            </div>
          ) : null}
        </span>
      </div>
    </div>
  );
}

function EditorBlock({
  title,
  icon,
  children,
  changed = false,
  onReset,
  count,
  note,
}: {
  title: string;
  icon?: LucideIconName;
  children: ReactNode;
  changed?: boolean;
  onReset?: () => void;
  count?: number;
  note?: string;
}) {
  const locale = useContext(PanelLocale);
  const [open, setOpen] = useState(true);
  const reduce = usePrefersReducedMotion();
  return (
    <div className="flex shrink-0 flex-col">
      <div className="flex h-4 w-full items-center">
        {onReset ? (
          <span
            className={`flex h-4 min-w-0 shrink-0 items-center overflow-hidden ${reduce ? "" : "transition-[width,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"}`}
            style={{ width: changed ? 20 : 0, opacity: changed ? 1 : 0 }}
          >
            <button
              type="button"
              data-no-press=""
              aria-label={tr(locale, `Вернуть ${title}`, `Reset ${title}`)}
              tabIndex={changed ? 0 : -1}
              onClick={onReset}
              className="flex size-4 shrink-0 items-center justify-center p-0"
              style={{ pointerEvents: changed ? "auto" : "none" }}
            >
              <i className="size-1 shrink-0 rounded-full bg-black" />
            </button>
          </span>
        ) : null}
        <span onClick={() => setOpen((value) => !value)} className="flex h-4 shrink-0 items-center">
          {icon ? <PanelIcon name={icon} className="size-5 shrink-0" /> : null}
        </span>
        <button type="button" onClick={() => setOpen((value) => !value)} className="ml-1 flex h-4 min-w-0 flex-1 items-center justify-between text-left">
          <span className="min-w-0 truncate text-[14px] leading-4">{title}</span>
          <span className="flex items-center gap-1">
            {note != null ? <span className="text-[11px] leading-3 text-black/50">{note}</span> : null}
            {count != null ? <span className="text-[11px] leading-3 tabular-nums text-black/50">{count}</span> : null}
            <PanelIcon name={open ? "chevron-up" : "chevron-down"} className="size-5" />
          </span>
        </button>
      </div>
      <div className="-ml-2 w-[calc(100%+8px)]">
        <SectionCollapse open={open} reduceMotion={reduce}>
          <div className="flex flex-col gap-1.5 pt-1.5 pl-2">{children}</div>
        </SectionCollapse>
      </div>
    </div>
  );
}

function PhotoTile({
  photo,
  cover,
  onRemove,
  onCover,
}: {
  photo: AdminPhoto;
  cover: boolean;
  onRemove: () => void;
  onCover: () => void;
}) {
  const locale = useContext(PanelLocale);
  return (
    <span data-photo-edge="" className="group relative block cursor-grab touch-none overflow-hidden rounded-lg select-none" style={{ height: 120, width: Math.round(120 * photo.ratio) }}>
      {photo.src ? (
        <img src={photo.src} alt="" draggable={false} className="pointer-events-none absolute inset-0 size-full object-cover" />
      ) : (
        <span className="absolute inset-0" style={{ background: photo.tone }} />
      )}
      {cover ? (
        <span className="absolute bottom-0.5 left-1/2 max-w-[calc(100%-4px)] -translate-x-1/2 rounded-[2px] bg-black p-1 text-[11px] leading-3 text-white [text-box:trim-both_cap_alphabetic]">
          {tr(locale, "Обложка", "Cover")}
        </span>
      ) : (
        <button
          type="button"
          onClick={onCover}
          className="absolute bottom-0.5 left-1/2 w-max max-w-[calc(100%-4px)] -translate-x-1/2 rounded bg-black px-1 py-1 text-center text-[11px] leading-3 text-white opacity-0 [text-box:trim-both_cap_alphabetic] fine-hover:hover:bg-white fine-hover:hover:text-black group-hover:opacity-100"
        >
          {tr(locale, "Сделать обложкой", "Make cover")}
        </button>
      )}
      <button
        type="button"
        aria-label={tr(locale, "Удалить", "Delete")}
        onClick={onRemove}
        className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-[3px] bg-black text-white opacity-0 fine-hover:hover:bg-white fine-hover:hover:text-black group-hover:opacity-100"
      >
        <PanelIcon name="x" className="size-3" strokeWidth={1.75} />
      </button>
    </span>
  );
}

function readPhoto(file: File) {
  return new Promise<AdminPhoto>((resolve, reject) => {
    const src = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      resolve({
        id: crypto.randomUUID(),
        src,
        tone: "#8FA4B8",
        ratio: image.naturalWidth / Math.max(1, image.naturalHeight),
      });
    };
    image.onerror = () => {
      URL.revokeObjectURL(src);
      reject(new Error("image"));
    };
    image.src = src;
  });
}

function ProjectEditor({
  project,
  saved,
  taken,
  busy,
  height,
  maxHeight,
  confirming,
  onChange,
  onClose,
  onMenu,
  onPreview,
  onSave,
  onPublish,
  onCancelDelete,
  onConfirmDelete,
}: {
  project: AdminProject;
  saved: AdminProject | undefined;
  taken: readonly string[];
  busy: boolean;
  height?: number;
  maxHeight: number;
  confirming: boolean;
  onChange: (next: AdminProject) => void;
  onClose: () => void;
  onMenu: (box: DOMRect) => void;
  onPreview: (mode: AdminPreview) => void;
  onSave: (next: AdminProject) => void;
  onPublish: (next: AdminProject) => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}) {
  const locale = useContext(PanelLocale);
  const fileRef = useRef<HTMLInputElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const roleKeys = useRef<string[]>([]);
  const [catalog, setCatalog] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const photoDrag = useRowOrderDrag(
    project.photos.map((item) => item.id),
    (next) => {
      const byId = new Map(project.photos.map((item) => [item.id, item]));
      onChange({
        ...project,
        photos: next.flatMap((id) => {
          const item = byId.get(id);
          return item ? [item] : [];
        }),
      });
    },
    { axis: "wrap", lift: "bare" },
  );
  if (roleKeys.current.length > project.roles.length) roleKeys.current.length = project.roles.length;
  while (roleKeys.current.length < project.roles.length) roleKeys.current.push(crypto.randomUUID());
  const roleIds = roleKeys.current;
  const roleDrag = useRowOrderDrag(roleIds, (next) => {
    const byId = new Map(roleIds.map((id, index) => [id, project.roles[index]]));
    const order = next.filter((id) => byId.has(id));
    roleKeys.current = order;
    onChange({
      ...project,
      roles: order.flatMap((id) => {
        const role = byId.get(id);
        return role ? [role] : [];
      }),
    });
  });
  const dirty = !sameProject(project, saved);
  const status =
    project.published && dirty
      ? tr(locale, "на сайте · есть изменения", "online · changes")
      : project.published
        ? tr(locale, "на сайте", "online")
        : tr(locale, "есть изменения", "changes");
  const linkTaken = project.slug !== "" && taken.includes(project.slug);

  function changeName(name: string) {
    const next = { ...project, name };
    if (project.slug === "" || project.slug === adminSlug(project.name)) {
      next.slug = uniqueAdminSlug(adminSlug(name), taken);
    }
    onChange(next);
  }

  const bodyCap = Math.min(height ?? Number.POSITIVE_INFINITY, maxHeight);
  const chrome = 34 + (dirty ? 48 : 0) + (failed ? 24 : 0);
  const bodyMax = Math.max(120, bodyCap - chrome);

  return (
    <section data-chrome="" className="relative w-full overflow-hidden rounded-2xl bg-white text-black">
      <div className={confirming ? "pointer-events-none blur-md" : undefined}>
      <div className="px-2 pt-2">
        <WindowTitle
          icon={<ProjectMark className="size-5 shrink-0" />}
          title={tr(locale, "Редактор проекта", "Project editor")}
          action={
            <>
              <button
                ref={menuButton}
                type="button"
                data-project-menu=""
                aria-label={tr(locale, "Ещё", "More")}
                onClick={() => {
                  const box = menuButton.current?.getBoundingClientRect();
                  if (box) onMenu(box);
                }}
                className="flex size-5 shrink-0 items-center justify-center"
              >
                <MenuDots />
              </button>
              <button type="button" aria-label={tr(locale, "Закрыть", "Close")} onClick={onClose} className="flex size-5 shrink-0 items-center justify-center">
                <PanelIcon name="x" className="size-5" />
              </button>
            </>
          }
        />
      </div>
      <div style={{ maxHeight: bodyMax }} className={`mt-1.5 flex flex-col gap-1.5 overflow-y-auto overscroll-y-contain px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*]:shrink-0 ${dirty ? "" : "pb-2"}`}>
        <EditorBlock title={tr(locale, "Инфо", "Info")} icon="file-text" note={status}>
          <Sortable capsule className="[&_[data-row]]:rounded-none [&_[data-row]]:bg-transparent">
            <Row key="display">
              <ChangedName changed={saved != null && project.length !== saved.length} label={tr(locale, "Показ", "Display")} onReset={() => saved && onChange({ ...project, length: saved.length })} />
              <Segment<AdminLength>
                value={project.length}
                onChange={(length) => onChange({ ...project, length })}
                options={[
                  { id: "short", label: tr(locale, "Коротко", "Short") },
                  { id: "full", label: tr(locale, "Полностью", "Full") },
                ]}
              />
            </Row>
            <Row key="title">
              <ChangedName changed={saved != null && project.name !== saved.name} label={tr(locale, "Название", "Title")} onReset={() => saved && onChange({ ...project, name: saved.name, slug: saved.slug })} />
              <input
                value={project.name}
                aria-label={tr(locale, "Название", "Title")}
                onChange={(event) => changeName(event.target.value)}
                className="min-w-0 flex-1 bg-transparent text-right text-[14px] leading-4 text-white outline-none"
              />
            </Row>
            <Row key="year">
              <ChangedName changed={saved != null && project.year !== saved.year} label={tr(locale, "Год", "Year")} onReset={() => saved && onChange({ ...project, year: saved.year })} />
              <ValueField
                value={project.year || "0"}
                current={Number(project.year) || 0}
                min={0}
                max={9999}
                step={1}
                onCommit={(year) => onChange({ ...project, year: year.replace(/\D/g, "").slice(0, 4) })}
              />
            </Row>
            <TextField
              key="text"
              label={tr(locale, "Текст", "Text")}
              placeholder={tr(locale, "Текст", "Text")}
              plain
              value={project.text}
              rows={5}
              changed={saved != null && project.text !== saved.text}
              onReset={() => saved && onChange({ ...project, text: saved.text })}
              onChange={(text) => onChange({ ...project, text })}
            />
          </Sortable>
        </EditorBlock>
        <EditorBlock
          title={tr(locale, "Участники", "People")}
          icon="user-round"
          count={project.roles.length}
          changed={saved != null && JSON.stringify(project.roles) !== JSON.stringify(saved.roles)}
          onReset={() => saved && onChange({ ...project, roles: saved.roles })}
        >
          {project.roles.length > 0 ? (
            <div ref={roleDrag.listRef} className="relative flex flex-col gap-1.5">
              {project.roles.map((role, index) => {
                const id = roleIds[index] ?? "";
                return (
                  <div
                    key={id}
                    data-sort-id={id}
                    onPointerDown={(event) => {
                      if (event.button !== 0) return;
                      const target = event.target;
                      if (target instanceof Element && target.closest("button, input, textarea, a")) return;
                      event.preventDefault();
                      event.stopPropagation();
                      roleDrag.onPointerDown(id, event);
                    }}
                  >
                    <RoleCard
                      role={role}
                      catalog={catalog}
                      onCatalog={setCatalog}
                      onChange={(next) => onChange({ ...project, roles: project.roles.map((item, at) => (at === index ? next : item)) })}
                      onRemove={() => {
                        roleKeys.current.splice(index, 1);
                        onChange({ ...project, roles: project.roles.filter((_, at) => at !== index) });
                      }}
                    />
                  </div>
                );
              })}
            </div>
          ) : null}
          {roleDrag.lift}
          <button
            type="button"
            aria-label={tr(locale, "Добавить участника", "Add a person")}
            onClick={() => onChange({ ...project, roles: [...project.roles, { name: "", labels: [] }] })}
            className={`relative flex w-full shrink-0 flex-col gap-1.5 rounded-lg p-1 text-black outline outline-1 -outline-offset-1 outline-dashed outline-black fine-hover:hover:bg-black fine-hover:hover:text-white fine-hover:hover:outline-solid ${HOVER}`}
          >
            <span className="h-6" aria-hidden />
            <span className="h-6" aria-hidden />
            <PanelIcon name="plus" className="absolute top-1/2 left-1/2 size-4 -translate-x-1/2 -translate-y-1/2" />
          </button>
        </EditorBlock>
        <EditorBlock
          title={tr(locale, "Загруженные фото", "Photos")}
          icon="image"
          count={project.photos.length}
          changed={saved != null && JSON.stringify(project.photos) !== JSON.stringify(saved.photos)}
          onReset={() => saved && onChange({ ...project, photos: saved.photos })}
        >
          {project.photos.length > 0 ? (
            <div ref={photoDrag.listRef} className="relative flex flex-wrap items-start gap-2">
              {project.photos.map((photo, index) => (
                <div
                  key={photo.id}
                  data-sort-id={photo.id}
                  className="shrink-0"
                  onPointerDown={(event) => {
                    if (event.button !== 0) return;
                    const target = event.target;
                    if (target instanceof Element && target.closest("button")) return;
                    event.preventDefault();
                    event.stopPropagation();
                    photoDrag.onPointerDown(photo.id, event);
                  }}
                >
                  <PhotoTile
                    photo={photo}
                    cover={index === 0}
                    onRemove={() => {
                      if (photo.src?.startsWith("blob:")) URL.revokeObjectURL(photo.src);
                      onChange({ ...project, photos: project.photos.filter((item) => item.id !== photo.id) });
                    }}
                    onCover={() => onChange({ ...project, photos: [photo, ...project.photos.filter((item) => item.id !== photo.id)] })}
                  />
                </div>
              ))}
            </div>
          ) : null}
          {photoDrag.lift}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const files = [...event.dataTransfer.files].filter((file) => file.type.startsWith("image/"));
              void Promise.all(files.map(readPhoto)).then(
                (added) => onChange({ ...project, photos: [...project.photos, ...added] }),
                () => setFailed(true),
              );
            }}
            className={`relative h-20 w-full shrink-0 rounded-lg border border-dashed border-black text-black fine-hover:hover:border-solid fine-hover:hover:bg-black fine-hover:hover:text-white ${HOVER}`}
          >
            <PanelIcon name="plus" className="absolute top-1/2 left-1/2 size-4 -translate-x-1/2 -translate-y-1/2" />
            <span className="absolute top-[calc(50%+14px)] left-1/2 w-max max-w-[calc(100%-16px)] -translate-x-1/2 text-center text-[11px] leading-3 opacity-50">
              {tr(locale, "Перетащите медиа или нажмите", "Drop media or click here")}
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              event.target.value = "";
              void Promise.all(files.map(readPhoto)).then(
                (added) => onChange({ ...project, photos: [...project.photos, ...added] }),
                () => setFailed(true),
              );
            }}
          />
        </EditorBlock>
      </div>
      {dirty ? (
        <div className="shrink-0 px-2 pt-2 pb-2">
          <AdminPublish
            busy={busy || linkTaken || project.slug === ""}
            onReset={() => saved && onChange(saved)}
            onSave={() => {
              if (linkTaken || project.slug === "") {
                setFailed(true);
                return;
              }
              setFailed(false);
              onSave(project);
            }}
            onPublish={() => {
              if (linkTaken || project.slug === "") {
                setFailed(true);
                return;
              }
              setFailed(false);
              onPreview("site");
              onPublish({ ...project, published: true, status: undefined });
            }}
          />
        </div>
      ) : null}
      {failed ? <p className="px-2 pb-2 text-[14px] leading-4 text-black/50">{tr(locale, "Не удалось сохранить", "Couldn't save")}</p> : null}
      </div>
      {confirming ? <DeleteProjectDialog onCancel={onCancelDelete} onConfirm={onConfirmDelete} /> : null}
    </section>
  );
}

function EditorDockSlot({ open, label, onClose }: { open: boolean; label: string; onClose: () => void }) {
  const reduce = usePrefersReducedMotion();
  return (
    <span
      inert={open ? undefined : true}
      aria-hidden={open ? undefined : true}
      className={`block min-w-0 shrink-0 overflow-hidden ${reduce ? "" : "transition-[width,margin,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"} ${open ? "" : "pointer-events-none"}`}
      style={{
        width: open ? "1.75rem" : 0,
        marginLeft: open ? 0 : "-0.25rem",
        opacity: open ? 1 : 0,
      }}
    >
      <span className="block w-7">
        <DockButton
          name="square-pen"
          mark={<ProjectMark className="size-5" />}
          label={label}
          active
          onClick={onClose}
        />
      </span>
    </span>
  );
}

function PreviewDockButton({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  const reduce = usePrefersReducedMotion();
  const swap = reduce ? "" : "transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]";
  const layer = { transform: "translateZ(0)" } as const;
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`group/dock flex h-7 items-center gap-1 rounded px-1.5 text-[14px] leading-none ${on ? "bg-black text-white" : "text-black fine-hover:hover:inset-ring fine-hover:hover:inset-ring-black"}`}
    >
      <span className="relative size-5 shrink-0">
        <PanelIcon
          name={on ? "eye" : "eye-off"}
          style={layer}
          className={`absolute inset-0 size-5 ${swap} fine-hover:group-hover/dock:opacity-0 ${reduce ? "" : "fine-hover:group-hover/dock:scale-90"}`}
        />
        <PanelIcon
          name={on ? "eye-off" : "eye"}
          style={layer}
          className={`absolute inset-0 size-5 opacity-0 ${swap} fine-hover:group-hover/dock:opacity-100 ${reduce ? "" : "scale-90 fine-hover:group-hover/dock:scale-100"}`}
        />
      </span>
      {label}
    </button>
  );
}

function Gate({
  attempt,
  error,
  busy,
  kind,
  locale,
  onSubmit,
}: {
  attempt: number;
  error: boolean;
  busy: boolean;
  kind: AdminSignInKind;
  locale: "ru" | "en";
  onSubmit: (secret: string) => void;
}) {
  const [value, setValue] = useState("");
  const [show, setShow] = useState(false);

  useEffect(() => {
    setValue("");
    document.querySelector<HTMLInputElement>("[data-admin-gate] input")?.focus();
  }, [attempt, kind]);

  const hint =
    value.length > 0
      ? null
      : error
        ? kind === "password"
          ? tr(locale, "Неверный пароль", "Wrong password")
          : tr(locale, "Неверный код", "Wrong code")
        : kind === "password"
          ? tr(locale, "Введите пароль", "Enter the password")
          : tr(locale, "Введите код", "Enter the code");

  return (
    <section data-chrome="" data-admin-gate="" className="flex w-[300px] flex-col gap-1.5 rounded-2xl bg-white p-2 text-black">
      <WindowTitle icon={<PanelIcon name="lock" className="size-5 shrink-0" />} title={tr(locale, "Вход", "Sign in")} />
      {kind === "password" ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy && value.length > 0) onSubmit(value);
          }}
          className={`flex h-8 w-[284px] items-center gap-1 rounded-lg bg-black px-2 text-white ${error && value.length === 0 ? "inset-ring inset-ring-[color:var(--sp-danger)]" : "focus-within:inset-ring focus-within:inset-ring-white"}`}
        >
          <input
            type={show ? "text" : "password"}
            autoComplete="current-password"
            aria-label={tr(locale, "Пароль", "Password")}
            aria-invalid={(error && value.length === 0) || undefined}
            placeholder={tr(locale, "Пароль", "Password")}
            disabled={busy}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className="h-full min-w-0 flex-1 bg-transparent text-[14px] leading-4 text-white outline-none placeholder:text-white/50"
          />
          <button
            type="button"
            aria-label={show ? tr(locale, "Скрыть пароль", "Hide password") : tr(locale, "Показать пароль", "Show password")}
            onClick={() => setShow((current) => !current)}
            className="flex size-5 shrink-0 items-center justify-center text-white/50 hover:text-white"
          >
            <PanelIcon name={show ? "eye-off" : "eye"} className="size-4" />
          </button>
        </form>
      ) : (
        <CodeField
          key={attempt}
          error={error && value.length === 0}
          onChange={(code) => {
            setValue(code);
            if (!busy) onSubmit(code);
          }}
        />
      )}
      {hint ? (
        <p className={`px-1 text-[14px] leading-4 ${error ? dangerTextClass : "text-black/50"}`}>{hint}</p>
      ) : null}
    </section>
  );
}

/**
 * Gate, project list, pages and editor.
 * The app passes the catalog and checks the code. Sign-in, order and publish stay there.
 */
export function AdminShell({
  signedIn,
  signInKind = "code",
  theme,
  locale,
  projects,
  savedProjects,
  publishedProjects,
  catalog,
  home,
  savedCatalog,
  savedHome,
  savedHidden,
  editing,
  preview,
  hidden,
  removed,
  pages,
  onTheme,
  onLocale,
  onLeave,
  onSignIn,
  onCatalog,
  onHome,
  onEditing,
  onProject,
  onAdd,
  onPublishOrder,
  onPublishProject,
  onSaveProject,
  onDiscardDraft,
  onPreview,
  onHide,
  onRemove,
  onOpenPage,
  onResetCatalog,
  onResetHome,
}: {
  signedIn: boolean;
  signInKind?: AdminSignInKind;
  theme: "light" | "dark";
  locale: "ru" | "en";
  projects: readonly AdminProject[];
  savedProjects: readonly AdminProject[];
  /** Published copies for deciding when «Discard draft» is offered. Falls back to `savedProjects`. */
  publishedProjects?: readonly AdminProject[];
  catalog: readonly string[];
  home: readonly string[];
  savedCatalog: readonly string[];
  savedHome: readonly string[];
  savedHidden: readonly string[];
  editing: string | null;
  preview: AdminPreview;
  /** Ids hidden on the preview. The public page reads `savedHidden`. */
  hidden: readonly string[];
  /** Ids marked for deletion until the list is published. */
  removed: readonly string[];
  /** Extra public-page sections rendered inside «Pages» below «Home». */
  pages?: readonly AdminPageSection[];
  onTheme: (next: "light" | "dark") => void;
  onLocale: (next: "ru" | "en") => void;
  onLeave: () => void;
  /** `false` keeps the gate and shows the error. */
  onSignIn: (secret: string) => boolean | Promise<boolean>;
  onCatalog: (next: string[]) => void;
  onHome: (next: string[]) => void;
  onEditing: (id: string | null) => void;
  onProject: (next: AdminProject) => void;
  onAdd: () => void;
  onPublishOrder: () => void | Promise<void>;
  onPublishProject: (next: AdminProject) => void | Promise<void>;
  onSaveProject: (next: AdminProject) => void | Promise<void>;
  onDiscardDraft?: (id: string) => void | Promise<void>;
  onPreview: (mode: AdminPreview) => void;
  onHide: (id: string, hidden: boolean) => void;
  onRemove: (id: string) => void;
  onOpenPage: (id: string) => void;
  onResetCatalog: () => void;
  onResetHome: () => void;
}) {
  const [dockAnchor, setDockAnchor] = useState<DockAnchor | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(true);
  const [listOpen, setListOpen] = useState(true);
  const [pagesOpen, setPagesOpen] = useState(false);
  const [pageClosed, setPageClosed] = useState<ReadonlySet<string>>(
    () => new Set((pages ?? []).filter((item) => item.defaultClosed).map((item) => item.id)),
  );
  const togglePage = useCallback((id: string) => {
    setPageClosed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const pageFold = useMemo(() => ({ closed: pageClosed, toggle: togglePage }), [pageClosed, togglePage]);
  const [placeEpoch, setPlaceEpoch] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editorBox, setEditorBox] = useState<{ width: number; height?: number }>({ width: 300 });
  const [menu, setMenu] = useState<{ id: string; top: number; left: number; hit: MenuBox; fromRow: boolean } | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [dockHidden, setDockHidden] = useState(false);
  const room = panelHeightCap(dockAnchor);
  const tt = (ru: string, en: string) => (locale === "en" ? en : ru);
  const listDirty = !samePanelRowOrder(hidden, savedHidden) || removed.length > 0;
  const catalogDirty = !samePanelRowOrder(catalog, savedCatalog) || listDirty;
  const homeDirty = !samePanelRowOrder(home, savedHome);

  async function runBusy(task: () => void | Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await task();
    } finally {
      setBusy(false);
    }
  }

  function hasDraftToDiscard(id: string) {
    if (!onDiscardDraft) return false;
    const item = projects.find((entry) => entry.id === id);
    if (!item) return false;
    if (!item.published) return true;
    const baseline = (publishedProjects ?? savedProjects).find((entry) => entry.id === id);
    return !sameProject(item, baseline);
  }

  function openMenu(id: string, box: MenuBox, align: "cursor" | "button") {
    const fromRow = align === "cursor";
    const count = adminMenuItems(hidden.includes(id), fromRow, hasDraftToDiscard(id), locale).length;
    const next = { id, hit: box, fromRow, ...placeMenu(box, align, count) };
    setMenu((current) => (align === "button" && current?.id === id ? null : next));
  }

  function confirmDelete() {
    if (!confirmId) return;
    onRemove(confirmId);
    if (editing === confirmId) onEditing(null);
    setConfirmId(null);
  }
  const project = projects.find((item) => item.id === editing) ?? null;
  const saved = savedProjects.find((item) => item.id === editing);
  const taken = projects.filter((item) => item.id !== editing).map((item) => item.slug);

  function toggleDock() {
    const next = !dockHidden;
    setDockHidden(next);
    if (!next) return;
    setSettingsOpen(false);
    setPagesOpen(false);
    setListOpen(false);
    setGateOpen(false);
    setMenu(null);
    setConfirmId(null);
    onEditing(null);
  }
  useHideDockShortcut(toggleDock);

  async function submit(secret: string) {
    if (signInKind === "code" && secret.length < 6) {
      setError(false);
      return;
    }
    if (signInKind === "password" && secret.length === 0) return;
    setBusy(true);
    try {
      const ok = await onSignIn(secret);
      if (!ok) {
        setError(true);
        setAttempt((current) => current + 1);
        return;
      }
      setError(false);
      setListOpen(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PanelLocale.Provider value={locale}>
      <KitTheme theme={theme}>
        <DockAnchorContext.Provider value={dockAnchor}>
          <ScreenDock onAnchor={setDockAnchor} hidden={dockHidden}>
            <DockButton name="log-out" label={tt("Выйти", "Sign out")} onClick={onLeave} />
            <span className="h-4 w-0.5 rounded-full bg-black/50" />
            <DockButton
              name="settings"
              label={tt("Настройки панели", "Panel settings")}
              active={settingsOpen}
              onClick={() => setSettingsOpen((open) => !open)}
            />
            {signedIn ? (
              <>
                <DockButton
                  name="sliders-horizontal"
                  label={tt("Страницы", "Pages")}
                  active={pagesOpen}
                  onClick={() => setPagesOpen((open) => !open)}
                />
                <DockButton name="folder" label={tt("Проекты", "Projects")} active={listOpen} onClick={() => setListOpen((open) => !open)} />
                <EditorDockSlot open={project != null} label={tt("Редактор проекта", "Project editor")} onClose={() => onEditing(null)} />
                <span className="h-4 w-0.5 rounded-full bg-black/50" />
                <PreviewDockButton
                  on={preview === "draft"}
                  label={tt("Просмотр", "Preview")}
                  onClick={() => onPreview(preview === "draft" ? "site" : "draft")}
                />
              </>
            ) : (
              <DockButton name="lock" label={tt("Вход", "Sign in")} active={gateOpen} onClick={() => setGateOpen((open) => !open)} />
            )}
          </ScreenDock>
          <DockedWindows>
            <FloatWindow resetKey={placeEpoch} hidden={signedIn ? !listOpen : !gateOpen}>
              {signedIn ? (
                <section data-chrome="" className="flex w-[300px] flex-col gap-1.5 rounded-2xl bg-white p-2 text-black">
                  <WindowTitle
                    icon={<PanelIcon name="folder" className="size-5 shrink-0" />}
                    title={tt("Проекты", "Projects")}
                    action={
                      <button type="button" aria-label={tt("Добавить проект", "Add project")} onClick={onAdd} className="flex size-5 shrink-0 items-center justify-center">
                        <PanelIcon name="plus" className="size-5" />
                      </button>
                    }
                  />
                  <AdminProjectList
                    order={catalog}
                    projects={projects}
                    hidden={hidden}
                    removed={removed}
                    line="status"
                    savedProjects={savedProjects}
                    onOrder={onCatalog}
                    onOpen={onEditing}
                    onMenu={(id, x, y) => openMenu(id, { left: x, right: x, top: y, bottom: y }, "cursor")}
                  />
                  {catalogDirty ? <AdminPublish busy={busy} onReset={onResetCatalog} onPublish={() => void runBusy(onPublishOrder)} /> : null}
                </section>
              ) : (
                <Gate attempt={attempt} error={error} busy={busy} kind={signInKind} locale={locale} onSubmit={(secret) => void submit(secret)} />
              )}
            </FloatWindow>
            <FloatWindow
              resetKey={placeEpoch}
              hidden={!signedIn || !project}
              style={{ width: editorBox.width }}
              resizable={{
                minWidth: 300,
                maxWidth: 560,
                minHeight: 240,
                maxHeight: room,
                onResize: ({ width, height }) => {
                  setEditorBox((current) => ({ width: width ?? current.width, height: height ?? current.height }));
                },
              }}
            >
              <Pop open={Boolean(signedIn && project)}>
                {project ? (
                  <ProjectEditor
                    project={project}
                    saved={saved}
                    taken={taken}
                    busy={busy}
                    height={editorBox.height == null ? undefined : Math.min(editorBox.height, room)}
                    maxHeight={room}
                    confirming={confirmId === project.id}
                    onChange={(next) => {
                      onProject(next);
                      if (!sameProject(next, saved)) onPreview("draft");
                    }}
                    onClose={() => onEditing(null)}
                    onMenu={(box) => openMenu(project.id, box, "button")}
                    onPreview={onPreview}
                    onSave={(next) => void runBusy(() => onSaveProject(next))}
                    onCancelDelete={() => setConfirmId(null)}
                    onConfirmDelete={confirmDelete}
                    onPublish={(next) => void runBusy(() => onPublishProject(next))}
                  />
                ) : null}
              </Pop>
            </FloatWindow>
            <FloatWindow resetKey={placeEpoch} hidden={!signedIn || !pagesOpen}>
              <Pop open={pagesOpen && signedIn}>
                <section data-chrome="" className="flex max-h-[calc(100vh-80px)] w-[308px] flex-col gap-2 rounded-2xl bg-white p-2 text-black">
                  <WindowTitle icon={<PanelIcon name="sliders-horizontal" className="size-5 shrink-0" />} title={tt("Страницы", "Pages")} />
                  <div className="-ml-2 flex min-h-0 w-[calc(100%+8px)] flex-col gap-1.5 overflow-y-auto pl-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <Section title={tt("Главная", "Home")}>
                      <AdminProjectList
                        order={home}
                        projects={projects}
                        hidden={hidden}
                        removed={removed}
                        cue={false}
                        onOrder={onHome}
                        onMenu={(id, x, y) => openMenu(id, { left: x, right: x, top: y, bottom: y }, "cursor")}
                      />
                    </Section>
                    {pages && pages.length > 0 ? (
                      <SectionFoldContext.Provider value={pageFold}>
                        {pages.map((page) => (
                          <Section key={page.id} foldId={page.id} title={page.title} icon={page.icon}>
                            {page.content}
                          </Section>
                        ))}
                      </SectionFoldContext.Provider>
                    ) : null}
                  </div>
                  {homeDirty ? (
                    <div className="shrink-0">
                      <AdminPublish busy={busy} onReset={onResetHome} onPublish={() => void runBusy(onPublishOrder)} />
                    </div>
                  ) : null}
                </section>
              </Pop>
            </FloatWindow>
            <FloatWindow resetKey={placeEpoch}>
              <Pop open={settingsOpen}>
                <section data-chrome="" className="flex w-[296px] shrink-0 flex-col rounded-2xl bg-white p-2 text-black">
                  <WindowTitle icon={<PanelIcon name="settings" className="size-5 shrink-0" />} title={tt("Настройки панели", "Panel settings")} note={PANEL_VERSION} />
                  <div className="mt-1.5 flex flex-col gap-2">
                  <Section title={tt("Внешний вид", "Appearance")} icon="contrast">
                    <Row>
                      <span className={rowLabel}>{tt("Язык", "Language")}</span>
                      <Segment<"ru" | "en">
                        value={locale}
                        onChange={onLocale}
                        options={[
                          { id: "ru", label: "Ru" },
                          { id: "en", label: "Eng" },
                        ]}
                      />
                    </Row>
                    <Row>
                      <span className={rowLabel}>{tt("Тема", "Theme")}</span>
                      <IconPick
                        value={theme === "dark" ? "moon" : "sun"}
                        onChange={(next) => onTheme(next === "moon" ? "dark" : "light")}
                        options={[
                          { id: "sun", icon: "sun" },
                          { id: "moon", icon: "moon" },
                        ]}
                      />
                    </Row>
                    <Row>
                      <span className={rowLabel}>{tt("Положение", "Position")}</span>
                      <button type="button" onClick={() => setPlaceEpoch((value) => value + 1)} className="h-6 rounded bg-white px-2 text-[14px] text-black">
                        {tt("Сбросить", "Reset")}
                      </button>
                    </Row>
                  </Section>
                  <Section title={tt("Хоткеи", "Hotkeys")} icon="keyboard">
                    <Row>
                      <span className={rowLabel}>{tt("Скрыть бар", "Hide bar")}</span>
                      <HideDockKeys />
                    </Row>
                  </Section>
                  </div>
                </section>
              </Pop>
            </FloatWindow>
          </DockedWindows>
          {menu ? (
            <ProjectActionMenu
              anchor={menu}
              hit={menu.hit}
              hidden={hidden.includes(menu.id)}
              fromRow={menu.fromRow}
              canDiscard={hasDraftToDiscard(menu.id)}
              theme={theme}
              onClose={() => setMenu(null)}
              onEdit={() => onEditing(menu.id)}
              onOpen={() => onOpenPage(menu.id)}
              onHidden={() => onHide(menu.id, !hidden.includes(menu.id))}
              onDiscard={
                onDiscardDraft
                  ? () => {
                      const target = menu.id;
                      const isPublished = projects.find((item) => item.id === target)?.published ?? false;
                      void runBusy(async () => {
                        await onDiscardDraft(target);
                        if (!isPublished && editing === target) onEditing(null);
                      });
                    }
                  : undefined
              }
              onDelete={() => setConfirmId(menu.id)}
            />
          ) : null}
          {confirmId && confirmId !== editing
            ? createPortal(
                <div data-chrome="" className="fixed inset-0 z-[130]">
                  <DeleteProjectDialog onCancel={() => setConfirmId(null)} onConfirm={confirmDelete} />
                </div>,
                document.body,
              )
            : null}
        </DockAnchorContext.Provider>
      </KitTheme>
    </PanelLocale.Provider>
  );
}
