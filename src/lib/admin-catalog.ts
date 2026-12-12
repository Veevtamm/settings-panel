export type AdminLength = "short" | "full";

export type AdminPhoto = {
  id: string;
  /** Shown when `src` is empty. A CSS color, so the tile reads on the light plate. */
  tone: string;
  /** Width / height. The tile is 120 tall. */
  ratio: number;
  src?: string;
};

export type AdminRole = { name: string; labels: string[] };

/** One project. A site and the playground share this shape; neither is a particular studio. */
export type AdminProject = {
  id: string;
  name: string;
  year: string;
  /** Short hides the paragraph on the page. Full shows it. */
  length: AdminLength;
  slug: string;
  text: string;
  /** Project-specific form values, copied with each draft and publication. */
  fields?: Record<string, string | number | boolean | null>;
  roles: AdminRole[];
  photos: AdminPhoto[];
  status?: "draft" | "hidden";
  tone: string;
  published: boolean;
};

export type AdminPreview = "site" | "draft";

/** Working copies, the last saved baseline, and the copy the public page reads. */
export type AdminCatalog = {
  drafts: readonly AdminProject[];
  stored: readonly AdminProject[];
  published: readonly AdminProject[];
  catalog: readonly string[];
  storedCatalog: readonly string[];
  home: readonly string[];
  storedHome: readonly string[];
  hidden: readonly string[];
  storedHidden: readonly string[];
  removed: readonly string[];
};

export type AdminWrite = { catalog: AdminCatalog; ok: boolean };

const CYRILLIC_MAP: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z",
  и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
  с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch",
  ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};

/** Address from a name: lower case, transliterated Cyrillic, words joined by a hyphen. */
export function adminSlug(name: string) {
  const slug = name
    .toLowerCase()
    .replace(/[а-яё]/g, (ch) => CYRILLIC_MAP[ch] ?? ch)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "project";
}

export function uniqueAdminSlug(base: string, taken: readonly string[]) {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

function cloneProject(project: AdminProject): AdminProject {
  return {
    ...project,
    ...(project.fields && { fields: { ...project.fields } }),
    roles: project.roles.map((role) => ({ name: role.name, labels: [...role.labels] })),
    photos: project.photos.map((photo) => ({ ...photo })),
  };
}

function replaceProject(list: readonly AdminProject[], next: AdminProject) {
  return list.map((project) => (project.id === next.id ? cloneProject(next) : project));
}

function slugTaken(catalog: AdminCatalog, project: AdminProject) {
  if (project.slug === "") return true;
  return catalog.drafts.some((item) => item.id !== project.id && item.slug === project.slug);
}

export function createAdminCatalog(
  projects: readonly AdminProject[],
  home: readonly string[],
): AdminCatalog {
  const drafts = projects.map(cloneProject);
  const ids = drafts.map((project) => project.id);
  return {
    drafts,
    stored: drafts.map(cloneProject),
    published: drafts.filter((project) => project.published).map(cloneProject),
    catalog: ids,
    storedCatalog: [...ids],
    home: [...home],
    storedHome: [...home],
    hidden: [],
    storedHidden: [],
    removed: [],
  };
}

export function editAdminProject(catalog: AdminCatalog, next: AdminProject): AdminCatalog {
  return { ...catalog, drafts: replaceProject(catalog.drafts, next) };
}

export function saveAdminProject(catalog: AdminCatalog, id: string): AdminWrite {
  const draft = catalog.drafts.find((project) => project.id === id);
  if (!draft || slugTaken(catalog, draft)) return { catalog, ok: false };
  return {
    ok: true,
    catalog: { ...catalog, stored: replaceProject(catalog.stored, draft) },
  };
}

export function publishAdminProject(catalog: AdminCatalog, id: string): AdminWrite {
  const draft = catalog.drafts.find((project) => project.id === id);
  if (!draft || slugTaken(catalog, draft)) return { catalog, ok: false };
  const stored = cloneProject({ ...draft, published: true, status: undefined });
  const published = catalog.published.some((project) => project.id === id)
    ? replaceProject(catalog.published, stored)
    : [...catalog.published, cloneProject(stored)];
  return {
    ok: true,
    catalog: {
      ...catalog,
      drafts: replaceProject(catalog.drafts, stored),
      stored: replaceProject(catalog.stored, stored),
      published,
    },
  };
}

export function addAdminProject(catalog: AdminCatalog, project: AdminProject): AdminCatalog {
  const next = cloneProject({ ...project, published: false });
  return {
    ...catalog,
    drafts: [...catalog.drafts, next],
    stored: [...catalog.stored, cloneProject(next)],
    catalog: [...catalog.catalog, next.id],
  };
}

export function reorderAdminCatalog(catalog: AdminCatalog, order: readonly string[]): AdminCatalog {
  return { ...catalog, catalog: [...order] };
}

export function reorderAdminHome(catalog: AdminCatalog, order: readonly string[]): AdminCatalog {
  return { ...catalog, home: [...order] };
}

export function hideAdminProject(catalog: AdminCatalog, id: string, hidden: boolean): AdminCatalog {
  const next = hidden
    ? [...new Set([...catalog.hidden, id])]
    : catalog.hidden.filter((item) => item !== id);
  return { ...catalog, hidden: next };
}

export function markAdminRemoved(catalog: AdminCatalog, id: string): AdminCatalog {
  if (catalog.removed.includes(id)) return catalog;
  return { ...catalog, removed: [...catalog.removed, id] };
}

export function publishAdminLists(catalog: AdminCatalog): AdminCatalog {
  const drop = new Set(catalog.removed);
  const keep = (id: string) => !drop.has(id);
  const catalogOrder = catalog.catalog.filter(keep);
  const home = catalog.home.filter(keep);
  const hidden = catalog.hidden.filter(keep);
  const alive = (project: AdminProject) => keep(project.id);
  return {
    drafts: catalog.drafts.filter(alive).map(cloneProject),
    stored: catalog.stored.filter(alive).map(cloneProject),
    published: catalog.published.filter(alive).map(cloneProject),
    catalog: catalogOrder,
    storedCatalog: [...catalogOrder],
    home,
    storedHome: [...home],
    hidden,
    storedHidden: [...hidden],
    removed: [],
  };
}

export function discardAdminDraft(catalog: AdminCatalog, id: string): AdminCatalog {
  const pub = catalog.published.find((project) => project.id === id);
  if (pub) {
    return {
      ...catalog,
      drafts: replaceProject(catalog.drafts, pub),
      stored: replaceProject(catalog.stored, pub),
    };
  }
  const keepId = (item: string) => item !== id;
  const keepProject = (project: AdminProject) => project.id !== id;
  return {
    drafts: catalog.drafts.filter(keepProject),
    stored: catalog.stored.filter(keepProject),
    published: catalog.published.filter(keepProject),
    catalog: catalog.catalog.filter(keepId),
    storedCatalog: catalog.storedCatalog.filter(keepId),
    home: catalog.home.filter(keepId),
    storedHome: catalog.storedHome.filter(keepId),
    hidden: catalog.hidden.filter(keepId),
    storedHidden: catalog.storedHidden.filter(keepId),
    removed: catalog.removed.filter(keepId),
  };
}

export function resetAdminCatalog(catalog: AdminCatalog): AdminCatalog {
  return {
    ...catalog,
    catalog: [...catalog.storedCatalog],
    hidden: [...catalog.storedHidden],
    removed: [],
  };
}

export function resetAdminHome(catalog: AdminCatalog): AdminCatalog {
  return {
    ...catalog,
    home: [...catalog.storedHome],
  };
}

function listed(catalog: AdminCatalog, order: readonly string[], source: readonly AdminProject[], hidden: readonly string[]) {
  const skip = new Set(hidden);
  return order.flatMap((id) => {
    if (skip.has(id)) return [];
    const project = source.find((item) => item.id === id);
    return project ? [project] : [];
  });
}

/** Page behind the dock: drafts, pending hide, and pending removal. */
export function previewAdminProjects(catalog: AdminCatalog, list: "home" | "catalog") {
  const order = list === "home" ? catalog.home : catalog.catalog;
  const hidden = [...catalog.hidden, ...catalog.removed];
  return listed(catalog, order, catalog.drafts, hidden);
}

/** Public page. Pending edits, hide, and removal stay off it. */
export function publicAdminProjects(catalog: AdminCatalog, list: "home" | "catalog") {
  const order = list === "home" ? catalog.storedHome : catalog.storedCatalog;
  return listed(catalog, order, catalog.published, catalog.storedHidden).filter((project) => project.published);
}

export function publicAdminProject(catalog: AdminCatalog, id: string) {
  if (catalog.storedHidden.includes(id)) return null;
  const project = catalog.published.find((item) => item.id === id);
  return project?.published ? project : null;
}
