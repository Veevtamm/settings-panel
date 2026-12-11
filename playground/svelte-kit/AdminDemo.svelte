<script lang="ts">
  import type { PanelTheme } from "../../src/core";
  import {
    AdminShell,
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
    type AdminPreview,
    type AdminProject,
    type AdminSignInKind,
  } from "../../src/svelte/admin";
  import { Row, Segment, TextField } from "../../src/svelte/kit";

  interface Props {
    theme: PanelTheme;
    onThemeChange: (next: PanelTheme) => void;
  }

  let { theme, onThemeChange }: Props = $props();

  const CODE = "000000";

  const SEED: AdminProject[] = [
    {
      id: "one",
      name: "Первый",
      year: "2024",
      length: "full",
      slug: "one",
      text: "Короткий текст проекта.",
      roles: [{ name: "Автор", labels: ["Арт-директор", "Дизайн"] }],
      photos: [
        { id: "one-1", tone: "#8FA4B8", ratio: 4 / 5 },
        { id: "one-2", tone: "#C4A484", ratio: 3 / 2 },
        { id: "one-3", tone: "#9B8DA8", ratio: 1 },
        { id: "one-4", tone: "#6E8B8A", ratio: 4 / 3 },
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
      roles: [{ name: "Разработка", labels: ["Фронтенд"] }],
      photos: [
        { id: "two-1", tone: "#7D8F72", ratio: 1 },
        { id: "two-2", tone: "#B58D78", ratio: 4 / 5 },
        { id: "two-3", tone: "#7B8CA6", ratio: 3 / 2 },
      ],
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

  let locale = $state<"ru" | "en">("ru");
  let signedIn = $state(false);
  let signInKind = $state<AdminSignInKind>("code");
  let book = $state<AdminCatalog>(createAdminCatalog(SEED, ["one", "two"]));
  let editing = $state<string | null>(null);
  let preview = $state<AdminPreview>("draft");
  let siteTitle = $state("Сайт");
  let showYear = $state(true);
  let publishedTitle = $state("Сайт");
  let publishedShowYear = $state(true);

  const draft = $derived(book.drafts.find((project) => project.id === editing) ?? null);
  const publishedCopy = $derived(
    book.published.find((project) => project.id === editing) ?? null,
  );
  const held = $derived(
    editing ? book.hidden.includes(editing) || book.removed.includes(editing) : false,
  );
  const onSite = $derived(
    preview === "site" && publishedCopy?.published && !held ? publishedCopy : null,
  );
  const face = $derived(editing ? (preview === "site" ? onSite : draft) : null);
  const draftOn = $derived(signedIn && preview === "draft");
  const pagesDirty = $derived(
    siteTitle !== publishedTitle || showYear !== publishedShowYear,
  );
  const liveTitle = $derived(draftOn ? siteTitle : publishedTitle);
  const liveYear = $derived(draftOn ? showYear : publishedShowYear);
  const homeFaces = $derived(
    (draftOn ? previewAdminProjects : publicAdminProjects)(book, "home"),
  );

  function t(ru: string, en: string): string {
    return locale === "en" ? en : ru;
  }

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
    book = addAdminProject(book, next);
    editing = id;
    preview = "draft";
  }
</script>

{#snippet pageSectionContent()}
  <TextField
    label={t("Заголовок", "Title")}
    value={siteTitle}
    changed={siteTitle !== publishedTitle}
    onReset={() => {
      siteTitle = publishedTitle;
    }}
    onChange={(next) => {
      siteTitle = next;
      preview = "draft";
    }}
    placeholder={t("Сайт", "Site")}
    rows={1}
    {locale}
  />
  <Row
    label={t("Год проекта", "Project year")}
    changed={showYear !== publishedShowYear}
    onReset={() => {
      showYear = publishedShowYear;
    }}
    {locale}
  >
    <Segment
      value={showYear ? "yes" : "no"}
      options={[
        { value: "yes", label: t("Да", "Yes") },
        { value: "no", label: t("Нет", "No") },
      ]}
      onChange={(next) => {
        showYear = next === "yes";
        preview = "draft";
      }}
    />
  </Row>
{/snippet}

<div class="flex flex-col gap-2">
  <div class="flex flex-wrap items-center justify-between gap-2 px-1 pt-0.5">
    <p class="text-[11px] leading-3 text-black/50">
      Живой стенд <code>&lt;AdminShell&gt;</code> в памяти: вход кодом <code>{CODE}</code> (или паролем),
      списки проектов и главной, редактор с фото и участниками.
    </p>
    <div class="flex items-center gap-2">
      <div class="rounded-lg bg-black p-1">
        <Segment
          value={signInKind}
          options={[
            { value: "code", label: "Код" },
            { value: "password", label: "Пароль" },
          ]}
          onChange={(next) => {
            signInKind = next === "password" ? "password" : "code";
          }}
        />
      </div>
    </div>
  </div>

  <div
    class="relative isolate min-h-[760px] w-full overflow-hidden rounded-2xl bg-[var(--sp-stage)] text-[color:var(--sp-on-stage)]"
  >
    <div class="flex min-h-[760px] flex-col items-start gap-4 px-10 pt-24 pb-16">
      {#if face}
        <p class="text-[14px] leading-4 opacity-60">
          {preview === "site" ? t("На сайте", "On site") : t("Черновик", "Draft")}
        </p>
        <h3 class="max-w-3xl text-[48px] leading-none">
          {face.name.trim() || t("Новый проект", "New project")}
        </h3>
        {#if liveYear}
          <p class="text-[14px] leading-4 opacity-60">{face.year}</p>
        {/if}
        {#if face.length === "full" && face.text}
          <p class="max-w-md text-[18px] leading-6 text-pretty">{face.text}</p>
        {/if}
      {:else if editing && preview === "site"}
        <p class="text-[18px] leading-6 opacity-60">
          {held
            ? t("Проект скрыт", "Project is hidden")
            : t("На сайте этого проекта ещё нет", "Not on the site yet")}
        </p>
      {:else}
        {#if signedIn}
          <p class="text-[14px] leading-4 opacity-60">
            {draftOn ? t("Черновик", "Draft") : t("На сайте", "On site")}
          </p>
        {/if}
        <h3 class="text-[48px] leading-none">
          {liveTitle.trim() || t("Сайт", "Site")}
        </h3>
        <p class="text-[18px] leading-6 opacity-60">
          {homeFaces.map((project) => project.name).join("  ·  ") || t("Пусто", "Empty")}
        </p>
        {#if !signedIn}
          <p class="text-[14px] leading-4 opacity-60">
            {t("Код входа", "Sign-in code")} {CODE}
          </p>
        {/if}
      {/if}
    </div>

    <AdminShell
      {signedIn}
      {signInKind}
      {theme}
      {locale}
      contained
      projects={book.drafts}
      savedProjects={book.stored}
      publishedProjects={book.published}
      catalog={book.catalog}
      home={book.home}
      savedCatalog={book.storedCatalog}
      savedHome={book.storedHome}
      savedHidden={book.storedHidden}
      {editing}
      {preview}
      hidden={book.hidden}
      removed={book.removed}
      {pagesDirty}
      pages={[
        {
          id: "page",
          title: t("Страница", "Page"),
          defaultClosed: true,
          content: pageSectionContent,
        },
      ]}
      onTheme={onThemeChange}
      onLocale={(next) => {
        locale = next;
      }}
      onLeave={() => {
        signedIn = false;
        editing = null;
      }}
      onSignIn={(secret) => {
        if (secret !== CODE) return false;
        signedIn = true;
        return true;
      }}
      onCatalog={(order) => {
        book = reorderAdminCatalog(book, order);
      }}
      onHome={(order) => {
        book = reorderAdminHome(book, order);
      }}
      onEditing={(id) => {
        editing = id;
        preview = "draft";
      }}
      onProject={(next) => {
        book = editAdminProject(book, next);
      }}
      onAdd={addProject}
      onPublishOrder={() => {
        const drop = new Set(book.removed);
        book = publishAdminLists(book);
        if (editing && drop.has(editing)) editing = null;
      }}
      onPublishProject={(next) => {
        book = publishAdminProject(editAdminProject(book, next), next.id).catalog;
      }}
      onSaveProject={(next) => {
        book = saveAdminProject(editAdminProject(book, next), next.id).catalog;
      }}
      onDiscardDraft={(id) => {
        book = discardAdminDraft(book, id);
      }}
      onPreview={(mode) => {
        preview = mode;
      }}
      onHide={(id, next) => {
        book = hideAdminProject(book, id, next);
      }}
      onRemove={(id) => {
        book = markAdminRemoved(book, id);
      }}
      onOpenPage={(id) => {
        editing = id;
        preview = "site";
      }}
      onResetCatalog={() => {
        book = resetAdminCatalog(book);
      }}
      onResetHome={() => {
        book = resetAdminHome(book);
      }}
      onResetPages={() => {
        siteTitle = publishedTitle;
        showYear = publishedShowYear;
      }}
      onPublishPages={() => {
        publishedTitle = siteTitle;
        publishedShowYear = showYear;
        preview = "site";
      }}
    />
  </div>
</div>
