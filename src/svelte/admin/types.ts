import type { Snippet } from "svelte";
import type { PanelIconName, PanelTheme } from "../../core";
import type {
  AdminPreview,
  AdminProject,
} from "../../lib/admin-catalog";

export {
  addAdminProject,
  adminSlug,
  createAdminCatalog,
  discardAdminDraft,
  editAdminProject,
  hideAdminProject,
  markAdminRemoved,
  previewAdminProjects,
  publicAdminProjects,
  publishAdminLists,
  publishAdminProject,
  reorderAdminCatalog,
  reorderAdminHome,
  resetAdminCatalog,
  resetAdminHome,
  saveAdminProject,
  uniqueAdminSlug,
  type AdminCatalog,
  type AdminLength,
  type AdminPhoto,
  type AdminPreview,
  type AdminProject,
  type AdminRole,
  type AdminWrite,
} from "../../lib/admin-catalog";

export type AdminSignInKind = "code" | "password";

export type AdminProjectRowStatus = "draft" | "hidden" | "removed";

export interface AdminPageSection {
  id: string;
  title: string;
  icon?: PanelIconName;
  defaultClosed?: boolean;
  content: Snippet;
}

export interface AdminMenuItem {
  id: string;
  label: string;
  icon: PanelIconName;
  editorGlyph?: boolean;
  danger?: boolean;
}

export interface AdminMenuBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Compose any subset of the example blocks with site-specific rows. */
export interface AdminProjectFields {
  project: AdminProject;
  saved: AdminProject | undefined;
  taken: readonly string[];
  locale: "ru" | "en";
  onChange: (next: AdminProject) => void;
  info: Snippet;
  infoRow: Snippet<["display" | "title" | "year" | "text"]>;
  people: Snippet;
  photos: Snippet;
}

export interface AdminShellProps {
  signedIn: boolean;
  signInKind?: AdminSignInKind;
  theme: PanelTheme;
  locale: "ru" | "en";
  contained?: boolean;
  projects: readonly AdminProject[];
  savedProjects: readonly AdminProject[];
  publishedProjects?: readonly AdminProject[];
  catalog: readonly string[];
  home: readonly string[];
  savedCatalog: readonly string[];
  savedHome: readonly string[];
  savedHidden: readonly string[];
  editing: string | null;
  preview: AdminPreview;
  hidden: readonly string[];
  removed: readonly string[];
  pages?: readonly AdminPageSection[];
  projectFields?: Snippet<[AdminProjectFields]>;
  /** Page-section copy differs from the site. The shell does not read the fields. */
  pagesDirty?: boolean;
  onTheme: (next: PanelTheme) => void;
  onLocale: (next: "ru" | "en") => void;
  onLeave: () => void;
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
  onResetPages?: () => void;
  onPublishPages?: () => void | Promise<void>;
}

export function sameAdminProject(
  a: AdminProject | undefined,
  b: AdminProject | undefined,
): boolean {
  if (!a || !b) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

export function adminProjectName(project: AdminProject, locale: "ru" | "en"): string {
  return project.name.trim() || (locale === "en" ? "New project" : "Новый проект");
}

export function adminProjectStatus(
  project: AdminProject,
  saved: AdminProject | undefined,
  locale: "ru" | "en",
): string {
  const dirty = saved != null && !sameAdminProject(project, saved);
  if (project.published && dirty) {
    return locale === "en" ? "online · changes" : "на сайте · есть изменения";
  }
  if (project.published) {
    return locale === "en" ? "online" : "на сайте";
  }
  return locale === "en" ? "draft" : "черновик";
}
