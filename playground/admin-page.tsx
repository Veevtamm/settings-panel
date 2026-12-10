import { useEffect, useState } from "react";
import {
  AdminShell,
  adminSlug,
  uniqueAdminSlug,
  type AdminPreview,
  type AdminProject,
} from "../src/settings-panel/admin";
import {
  addAdminProject,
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
  type AdminCatalog,
} from "../src/lib/admin-catalog";
import { IconPick, Row, Segment, rowLabel, tr } from "../src/settings-panel/kit-chrome";
import { TextField } from "../src/settings-panel/text-field";
import { PageBar } from "./page-bar";

const CODE = "000000";

const SEED: AdminProject[] = [
  {
    id: "one",
    name: "Первый",
    year: "2024",
    length: "full",
    slug: "one",
    text: "Короткий текст проекта.",
    roles: [{ name: "Автор", labels: [] }],
    photos: [
      { id: "one-1", tone: "#8FA4B8", ratio: 4 / 5 },
      { id: "one-2", tone: "#C4A484", ratio: 3 / 2 },
    ],
    tone: "bg-white/75",
    published: true,
  },
  {
    id: "two",
    name: "Второй",
    year: "2025",
    length: "short",
    slug: "two",
    text: "Этот абзац на странице скрыт.",
    roles: [],
    photos: [{ id: "two-1", tone: "#7D8F72", ratio: 1 }],
    tone: "bg-white/50",
    published: true,
  },
  {
    id: "draft",
    name: "Черновик",
    year: "2026",
    length: "full",
    slug: "draft",
    text: "",
    roles: [],
    photos: [],
    status: "draft",
    tone: "bg-white/25",
    published: false,
  },
];

export function AdminPage() {
  const [theme, setTheme] = useState<"sun" | "moon">("sun");
  const [locale, setLocale] = useState<"ru" | "en">("ru");
  const [signedIn, setSignedIn] = useState(false);
  const [book, setBook] = useState<AdminCatalog>(() => createAdminCatalog(SEED, ["one", "two"]));
  const [editing, setEditing] = useState<string | null>(null);
  const [preview, setPreview] = useState<AdminPreview>("draft");
  const [siteTitle, setSiteTitle] = useState("Сайт");
  const [showYear, setShowYear] = useState(true);

  useEffect(() => {
    const root = document.documentElement;
    const previous = root.dataset.theme;
    root.dataset.theme = theme === "moon" ? "dark" : "light";
    return () => {
      if (previous) root.dataset.theme = previous;
      else delete root.dataset.theme;
    };
  }, [theme]);

  const draft = book.drafts.find((project) => project.id === editing) ?? null;
  const publishedCopy = book.published.find((project) => project.id === editing) ?? null;
  const held = editing ? book.hidden.includes(editing) || book.removed.includes(editing) : false;
  const onSite = preview === "site" && publishedCopy?.published && !held ? publishedCopy : null;
  const face = editing ? (preview === "site" ? onSite : draft) : null;
  const draftOn = signedIn && preview === "draft";
  const homeFaces = (draftOn ? previewAdminProjects : publicAdminProjects)(book, "home");

  function addProject() {
    const taken = book.drafts.flatMap((project) => [project.id, project.slug]);
    const id = uniqueAdminSlug(adminSlug("Новый проект"), taken);
    const next: AdminProject = {
      id,
      name: "",
      year: String(new Date().getFullYear()),
      length: "full",
      slug: id,
      text: "",
      roles: [],
      photos: [],
      tone: "bg-white/25",
      published: false,
    };
    setBook((current) => addAdminProject(current, next));
    setEditing(id);
    setPreview("draft");
  }

  return (
    <main data-new-ui="" className="relative min-h-dvh" style={{ background: "#ffffff", color: "#0b0b0b", fontFamily: "var(--sp-font-areal)" }}>
      <PageBar trailing={<IconPick value={theme} onChange={setTheme} options={[{ id: "sun", icon: "sun" }, { id: "moon", icon: "moon" }]} />} />
      <div className="flex min-h-dvh flex-col items-start gap-4 px-12 pt-28 pb-16">
        {face ? (
          <>
            <p className="text-[14px] leading-4 text-black/50">{preview === "site" ? tr(locale, "На сайте", "On site") : tr(locale, "Черновик", "Draft")}</p>
            <h1 className="max-w-3xl text-[64px] leading-none">{face.name.trim() || tr(locale, "Новый проект", "New project")}</h1>
            {showYear ? <p className="text-[14px] leading-4 text-black/50">{face.year}</p> : null}
            {face.length === "full" && face.text ? <p className="max-w-md text-[18px] leading-6 text-pretty">{face.text}</p> : null}
          </>
        ) : editing && preview === "site" ? (
          <p className="text-[18px] leading-6 text-black/50">{held ? tr(locale, "Проект скрыт", "Project is hidden") : tr(locale, "На сайте этого проекта ещё нет", "Not on the site yet")}</p>
        ) : (
          <>
            {signedIn ? (
              <p className="text-[14px] leading-4 text-black/50">{draftOn ? tr(locale, "Черновик", "Draft") : tr(locale, "На сайте", "On site")}</p>
            ) : null}
            <h1 className="text-[64px] leading-none">{siteTitle.trim() || tr(locale, "Сайт", "Site")}</h1>
            <p className="text-[18px] leading-6 text-black/50">{homeFaces.map((project) => project.name).join("  ·  ") || tr(locale, "Пусто", "Empty")}</p>
            {signedIn ? null : <p className="text-[14px] leading-4 text-black/50">{tr(locale, "Код входа", "Sign-in code")} {CODE}</p>}
          </>
        )}
      </div>
      <AdminShell
        signedIn={signedIn}
        theme={theme === "moon" ? "dark" : "light"}
        locale={locale}
        projects={book.drafts}
        savedProjects={book.stored}
        publishedProjects={book.published}
        catalog={book.catalog}
        home={book.home}
        savedCatalog={book.storedCatalog}
        savedHome={book.storedHome}
        savedHidden={book.storedHidden}
        editing={editing}
        preview={preview}
        hidden={book.hidden}
        removed={book.removed}
        pages={[
          {
            id: "page",
            title: tr(locale, "Страница", "Page"),
            defaultClosed: true,
            content: (
              <>
                <TextField
                  label={tr(locale, "Заголовок", "Title")}
                  value={siteTitle}
                  onChange={setSiteTitle}
                  placeholder={tr(locale, "Сайт", "Site")}
                />
                <Row>
                  <span className={rowLabel}>{tr(locale, "Год проекта", "Project year")}</span>
                  <Segment<"yes" | "no">
                    value={showYear ? "yes" : "no"}
                    onChange={(next) => setShowYear(next === "yes")}
                    options={[
                      { id: "yes", label: tr(locale, "Да", "Yes") },
                      { id: "no", label: tr(locale, "Нет", "No") },
                    ]}
                  />
                </Row>
              </>
            ),
          },
        ]}
        onTheme={(next) => setTheme(next === "dark" ? "moon" : "sun")}
        onLocale={setLocale}
        onLeave={() => {
          setSignedIn(false);
          setEditing(null);
        }}
        onSignIn={(code) => {
          if (code !== CODE) return false;
          setSignedIn(true);
          return true;
        }}
        onCatalog={(order) => setBook((current) => reorderAdminCatalog(current, order))}
        onHome={(order) => setBook((current) => reorderAdminHome(current, order))}
        onEditing={(id) => {
          setEditing(id);
          setPreview("draft");
        }}
        onProject={(next) => setBook((current) => editAdminProject(current, next))}
        onAdd={addProject}
        onPublishOrder={() => {
          const drop = new Set(book.removed);
          setBook((current) => publishAdminLists(current));
          if (editing && drop.has(editing)) setEditing(null);
        }}
        onPublishProject={(next) => {
          setBook((current) => publishAdminProject(editAdminProject(current, next), next.id).catalog);
        }}
        onSaveProject={(next) => {
          setBook((current) => saveAdminProject(editAdminProject(current, next), next.id).catalog);
        }}
        onDiscardDraft={(id) => {
          setBook((current) => discardAdminDraft(current, id));
        }}
        onPreview={setPreview}
        onHide={(id, next) => setBook((current) => hideAdminProject(current, id, next))}
        onRemove={(id) => setBook((current) => markAdminRemoved(current, id))}
        onOpenPage={(id) => {
          setEditing(id);
          setPreview("site");
        }}
        onResetCatalog={() => setBook((current) => resetAdminCatalog(current))}
        onResetHome={() => setBook((current) => resetAdminHome(current))}
      />
    </main>
  );
}
