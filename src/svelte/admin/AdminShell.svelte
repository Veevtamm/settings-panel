<script lang="ts">
  import {
    DOCK_INSET,
    PANEL_DOCK_GAP,
    getPrefersReducedMotion,
    samePanelRowOrder,
    subscribeReducedMotion,
    type DockCorner,
  } from "../../core";
  import { PANEL_VERSION } from "../../version";
  import FloatWindow from "../kit/FloatWindow.svelte";
  import PanelIcon from "../kit/PanelIcon.svelte";
  import Row from "../kit/Row.svelte";
  import ScreenDock, { type DockAnchor } from "../kit/ScreenDock.svelte";
  import Section from "../kit/Section.svelte";
  import Segment from "../kit/Segment.svelte";
  import AdminEditor from "./AdminEditor.svelte";
  import AdminGate from "./AdminGate.svelte";
  import AdminProjectList from "./AdminProjectList.svelte";
  import AdminPublishBar from "./AdminPublishBar.svelte";
  import DeleteProjectDialog from "./DeleteProjectDialog.svelte";
  import ProjectActionMenu from "./ProjectActionMenu.svelte";
  import {
    sameAdminProject,
    type AdminMenuBox,
    type AdminShellProps,
  } from "./types";

  const PROJECT_MENU_WIDTH = 220;

  let {
    signedIn,
    signInKind = "code",
    theme,
    locale,
    contained = false,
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
    pages = [],
    pagesDirty = false,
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
    onResetPages,
    onPublishPages,
  }: AdminShellProps = $props();

  let dockCorner = $state<DockCorner>("top-center");
  let dockAnchor = $state<DockAnchor | null>(null);
  let dockHidden = $state(false);
  let settingsOpen = $state(false);
  let gateOpen = $state(true);
  let listOpen = $state(true);
  let pagesOpen = $state(false);
  let placeEpoch = $state(0);
  let attempt = $state(0);
  let error = $state(false);
  let busy = $state(false);
  let editorWidth = $state(300);
  let editorHeight = $state<number | undefined>(undefined);
  let menu = $state<{
    id: string;
    top: number;
    left: number;
    hit: AdminMenuBox;
    fromRow: boolean;
  } | null>(null);
  let confirmId = $state<string | null>(null);
  let menuButtonEl = $state<HTMLButtonElement | null>(null);
  let reduce = $state(getPrefersReducedMotion());
  let viewport = $state({ w: 1280, h: 800 });
  let containerHeight = $state<number | null>(null);

  function measureContainer(node: HTMLSpanElement) {
    if (!contained) return;
    const parent = node.offsetParent instanceof HTMLElement ? node.offsetParent : node.parentElement;
    if (!parent) return;
    const sync = () => {
      containerHeight = parent.clientHeight;
    };
    sync();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(sync);
    observer.observe(parent);
    return () => observer.disconnect();
  }

  const isMac = $derived(
    typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.platform),
  );

  $effect(() => {
    reduce = getPrefersReducedMotion();
    return subscribeReducedMotion(() => {
      reduce = getPrefersReducedMotion();
    });
  });

  $effect(() => {
    if (typeof window === "undefined") return;
    const sync = () => {
      viewport = { w: window.innerWidth, h: window.innerHeight };
    };
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  });

  $effect(() => {
    if (typeof window === "undefined") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Backslash") return;
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      event.preventDefault();
      toggleDock();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const project = $derived(projects.find((item) => item.id === editing) ?? null);
  const saved = $derived(savedProjects.find((item) => item.id === editing));
  const taken = $derived(
    projects.filter((item) => item.id !== editing).map((item) => item.slug),
  );
  const projectDirty = $derived(project != null && !sameAdminProject(project, saved));
  const projectLinkTaken = $derived(
    project != null && project.slug !== "" && taken.includes(project.slug),
  );

  const listDirty = $derived(
    !samePanelRowOrder(hidden, savedHidden) || removed.length > 0,
  );
  const catalogDirty = $derived(
    !samePanelRowOrder(catalog, savedCatalog) || listDirty,
  );
  const homeDirty = $derived(!samePanelRowOrder(home, savedHome));

  const baseTop = $derived.by(() => {
    if (!dockAnchor) return 60;
    if (dockAnchor.corner.startsWith("bottom")) return DOCK_INSET;
    return Math.round(dockAnchor.y + dockAnchor.h + 8);
  });

  const maxWindowHeight = $derived.by(() => {
    const hostH = contained && containerHeight != null ? containerHeight : viewport.h;
    const topSpace = dockAnchor?.corner.startsWith("bottom")
      ? DOCK_INSET + (dockAnchor?.h ?? 36) + 8
      : baseTop;
    return Math.max(220, hostH - topSpace - DOCK_INSET);
  });

  const boundsHeight = $derived(
    contained && containerHeight != null && containerHeight > 0
      ? containerHeight
      : viewport.h,
  );
  const dockCornerLive = $derived(dockAnchor?.corner ?? dockCorner);
  const dockIsBottom = $derived(dockCornerLive.startsWith("bottom"));
  const dockIsRight = $derived(dockCornerLive.endsWith("right"));
  const dockIsCenter = $derived(dockCornerLive.endsWith("center"));
  const clusterStyle = $derived.by(() => {
    const anchor = dockAnchor;
    const parts: string[] = [];
    if (dockIsBottom) {
      const bottomOffset = anchor
        ? Math.max(DOCK_INSET, boundsHeight - anchor.y + PANEL_DOCK_GAP)
        : DOCK_INSET + 36 + PANEL_DOCK_GAP;
      parts.push(`padding-bottom: ${bottomOffset}px`);
      parts.push(`padding-top: ${DOCK_INSET}px`);
      parts.push("align-items: flex-end");
    } else {
      const topOffset = anchor
        ? anchor.y + anchor.h + PANEL_DOCK_GAP
        : DOCK_INSET + 36 + PANEL_DOCK_GAP;
      parts.push(`padding-top: ${topOffset}px`);
      parts.push(`padding-bottom: ${DOCK_INSET}px`);
      parts.push("align-items: flex-start");
    }
    parts.push(`padding-left: ${DOCK_INSET}px`);
    parts.push(`padding-right: ${DOCK_INSET}px`);
    if (dockIsRight) parts.push("justify-content: flex-end");
    else if (dockIsCenter) parts.push("justify-content: center");
    else parts.push("justify-content: flex-start");
    return parts.join("; ");
  });

  const swapClass = $derived(
    reduce
      ? ""
      : "transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
  );

  function t(ru: string, en: string): string {
    return locale === "en" ? en : ru;
  }

  function toggleDock() {
    const next = !dockHidden;
    dockHidden = next;
    if (!next) return;
    settingsOpen = false;
    pagesOpen = false;
    listOpen = false;
    gateOpen = false;
    menu = null;
    confirmId = null;
    onEditing(null);
  }

  async function runBusy(task: () => void | Promise<void>) {
    if (busy) return;
    busy = true;
    try {
      await task();
    } finally {
      busy = false;
    }
  }

  function hasDraftToDiscard(id: string): boolean {
    if (!onDiscardDraft) return false;
    const item = projects.find((entry) => entry.id === id);
    if (!item) return false;
    if (!item.published) return true;
    const baseline = (publishedProjects ?? savedProjects).find((entry) => entry.id === id);
    return !sameAdminProject(item, baseline);
  }

  function placeMenu(box: AdminMenuBox, align: "cursor" | "button", count: number) {
    const width = PROJECT_MENU_WIDTH;
    const height = count * 24 + 8;
    const margin = 8;
    let left = align === "button" ? box.right - width : box.left;
    let top = align === "button" ? box.bottom + 4 : box.top;
    if (left < margin) left = align === "button" ? box.left : margin;
    if (left + width > viewport.w - margin) {
      left = Math.max(margin, viewport.w - margin - width);
    }
    if (top + height > viewport.h - margin) {
      top = align === "button" ? box.top - 4 - height : box.top - height;
    }
    return { top: Math.max(margin, top), left: Math.max(margin, left) };
  }

  function openMenu(id: string, box: AdminMenuBox, align: "cursor" | "button") {
    const fromRow = align === "cursor";
    const count = 3 + (fromRow ? 1 : 0) + (hasDraftToDiscard(id) ? 1 : 0);
    if (align === "button" && menu?.id === id) {
      menu = null;
      return;
    }
    const placed = placeMenu(box, align, count);
    menu = { id, hit: box, fromRow, top: placed.top, left: placed.left };
  }

  function confirmDelete() {
    if (!confirmId) return;
    onRemove(confirmId);
    if (editing === confirmId) onEditing(null);
    confirmId = null;
  }

  async function submitSecret(secret: string) {
    if (signInKind === "code" && secret.length < 6) {
      error = false;
      return;
    }
    if (signInKind === "password" && secret.length === 0) return;
    busy = true;
    try {
      const ok = await onSignIn(secret);
      if (!ok) {
        error = true;
        attempt += 1;
        return;
      }
      error = false;
      listOpen = true;
    } finally {
      busy = false;
    }
  }

  function portalToBody(node: HTMLDivElement) {
    document.body.appendChild(node);
    return () => node.remove();
  }
</script>

{#snippet projectMark(cls = "size-5 shrink-0")}
  <svg aria-hidden="true" class={cls} fill="none" viewBox="0 0 20 20">
    <g
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width="1.5"
      transform="translate(2 2) scale(0.66666667)"
    >
      <path
        d="M12 3H5C4.46957 3 3.96086 3.21071 3.58579 3.58579C3.21071 3.96086 3 4.46957 3 5V19C3 19.5304 3.21071 20.0391 3.58579 20.4142C3.96086 20.7893 4.46957 21 5 21H19C19.5304 21 20.0391 20.7893 20.4142 20.4142C20.7893 20.0391 21 19.5304 21 19V12M18.375 2.62523C18.7728 2.2274 19.3124 2.00391 19.875 2.00391C20.4376 2.00391 20.9771 2.2274 21.375 2.62523C21.7728 3.02305 21.9963 3.56262 21.9963 4.12523C21.9963 4.68784 21.7728 5.2274 21.375 5.62523L12.362 14.6392C12.1245 14.8765 11.8312 15.0501 11.509 15.1442L8.63597 15.9842C8.54992 16.0093 8.45871 16.0108 8.37188 15.9886C8.28505 15.9663 8.2058 15.9212 8.14242 15.8578C8.07904 15.7944 8.03386 15.7151 8.01162 15.6283C7.98937 15.5415 7.99087 15.4503 8.01597 15.3642L8.85597 12.4912C8.9505 12.1693 9.12451 11.8763 9.36197 11.6392L18.375 2.62523Z"
      />
    </g>
  </svg>
{/snippet}

{#snippet dockBtn(
  icon: "log-out" | "settings" | "sliders-horizontal" | "folder" | "lock",
  label: string,
  active: boolean,
  onclick: () => void,
)}
  <button
    type="button"
    aria-label={label}
    aria-pressed={active}
    {onclick}
    class={`group/dock relative flex size-7 shrink-0 items-center justify-center rounded ${
      active
        ? "bg-black text-white"
        : "text-black fine-hover:hover:inset-ring fine-hover:hover:inset-ring-black"
    }`}
  >
    {#if active}
      <PanelIcon
        name={icon}
        class={`size-5 ${swapClass} fine-hover:group-hover/dock:opacity-0 ${
          reduce ? "" : "fine-hover:group-hover/dock:scale-90"
        }`}
      />
      <PanelIcon
        name="x"
        class={`absolute size-5 opacity-0 ${swapClass} fine-hover:group-hover/dock:opacity-100 ${
          reduce ? "" : "scale-90 fine-hover:group-hover/dock:scale-100"
        }`}
      />
    {:else}
      <PanelIcon name={icon} class="size-5" />
    {/if}
  </button>
{/snippet}

<span {@attach measureContainer} class="pointer-events-none absolute top-0 left-0 size-0" aria-hidden="true"></span>

<ScreenDock
  corner={dockCorner}
  onCornerChange={(next) => {
    dockCorner = next;
  }}
  onAnchor={(next) => {
    dockAnchor = next;
  }}
  hidden={dockHidden}
  {contained}
  {theme}
  {locale}
>
  {@render dockBtn("log-out", t("Выйти", "Sign out"), false, onLeave)}
  <span class="h-4 w-0.5 shrink-0 rounded-full bg-black/50"></span>
  {@render dockBtn("settings", t("Настройки панели", "Panel settings"), settingsOpen, () => {
    settingsOpen = !settingsOpen;
  })}

  {#if signedIn}
    {@render dockBtn("sliders-horizontal", t("Страницы", "Pages"), pagesOpen, () => {
      pagesOpen = !pagesOpen;
    })}
    {@render dockBtn("folder", t("Проекты", "Projects"), listOpen, () => {
      listOpen = !listOpen;
    })}

    <span
      inert={!project}
      aria-hidden={!project ? "true" : undefined}
      class={`block min-w-0 shrink-0 overflow-hidden ${
        reduce ? "" : "transition-[width,margin,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"
      } ${project ? "" : "pointer-events-none"}`}
      style={`width: ${project ? "1.75rem" : "0px"}; margin-left: ${project ? "0px" : "-0.25rem"}; opacity: ${project ? 1 : 0};`}
    >
      <button
        type="button"
        aria-label={t("Редактор проекта", "Project editor")}
        aria-pressed={Boolean(project)}
        onclick={() => onEditing(null)}
        class="group/dock relative flex size-7 shrink-0 items-center justify-center rounded bg-black text-white"
      >
        <span
          class={`flex items-center justify-center ${swapClass} fine-hover:group-hover/dock:opacity-0 ${
            reduce ? "" : "fine-hover:group-hover/dock:scale-90"
          }`}
        >
          {@render projectMark("size-5")}
        </span>
        <PanelIcon
          name="x"
          class={`absolute size-5 opacity-0 ${swapClass} fine-hover:group-hover/dock:opacity-100 ${
            reduce ? "" : "scale-90 fine-hover:group-hover/dock:scale-100"
          }`}
        />
      </button>
    </span>

    <span class="h-4 w-0.5 shrink-0 rounded-full bg-black/50"></span>

    <button
      type="button"
      aria-pressed={preview === "draft"}
      onclick={() => onPreview(preview === "draft" ? "site" : "draft")}
      class={`group/dock flex h-7 items-center gap-1 rounded px-1.5 text-[14px] leading-none ${
        preview === "draft"
          ? "bg-black text-white"
          : "text-black fine-hover:hover:inset-ring fine-hover:hover:inset-ring-black"
      }`}
    >
      <span class="relative size-5 shrink-0">
        <PanelIcon
          name={preview === "draft" ? "eye" : "eye-off"}
          class={`absolute inset-0 size-5 ${swapClass} fine-hover:group-hover/dock:opacity-0 ${
            reduce ? "" : "fine-hover:group-hover/dock:scale-90"
          }`}
        />
        <PanelIcon
          name={preview === "draft" ? "eye-off" : "eye"}
          class={`absolute inset-0 size-5 opacity-0 ${swapClass} fine-hover:group-hover/dock:opacity-100 ${
            reduce ? "" : "scale-90 fine-hover:group-hover/dock:scale-100"
          }`}
        />
      </span>
      {t("Предпросмотр", "Preview")}
    </button>
  {:else}
    {@render dockBtn("lock", t("Вход", "Sign in"), gateOpen, () => {
      gateOpen = !gateOpen;
    })}
  {/if}
</ScreenDock>

{#if !dockHidden}
  <div
    class={`pointer-events-none ${contained ? "absolute" : "fixed"} inset-0 z-[95] flex`}
    style={clusterStyle}
  >
  <div
    class={`flex max-w-full gap-2 ${dockIsRight ? "flex-row-reverse" : ""} ${dockIsBottom ? "items-end" : "items-start"}`}
  >
  {#if signedIn}
    <FloatWindow
      open={listOpen}
      title={t("Проекты", "Projects")}
      icon="folder"
      width={300}
      minWidth={300}
      maxHeight={maxWindowHeight}
      class="order-3"
      resetKey={placeEpoch}
      {contained}
      {theme}
      {locale}
    >
      {#snippet headerExtra()}
        <button
          type="button"
          aria-label={t("Добавить проект", "Add project")}
          onclick={onAdd}
          class="flex size-5 shrink-0 items-center justify-center rounded text-black"
        >
          <PanelIcon name="plus" class="size-5" />
        </button>
      {/snippet}

      {#snippet footer()}
        {#if catalogDirty}
          <AdminPublishBar
            {busy}
            {locale}
            onReset={onResetCatalog}
            onPublish={() => void runBusy(onPublishOrder)}
          />
        {/if}
      {/snippet}

      <div class="flex flex-col gap-1.5">
        <AdminProjectList
          order={catalog}
          {projects}
          {hidden}
          {removed}
          line="status"
          {savedProjects}
          {locale}
          onOrder={onCatalog}
          onOpen={onEditing}
          onMenu={(id, x, y) => openMenu(id, { left: x, right: x, top: y, bottom: y }, "cursor")}
        />
      </div>
    </FloatWindow>

    {#if project}
      <FloatWindow
        open={true}
        title={t("Редактор проекта", "Project editor")}
        icon="square-pen"
        width={editorWidth}
        height={editorHeight}
        minWidth={300}
        maxWidth={900}
        minHeight={240}
        maxHeight={maxWindowHeight}
        resizable
        onResize={({ width, height }) => {
          if (width !== undefined) editorWidth = width;
          if (height !== undefined) editorHeight = height;
        }}
        onClose={() => onEditing(null)}
        class="order-4"
        resetKey={placeEpoch}
        {contained}
        {theme}
        {locale}
      >
        {#snippet headerExtra()}
          <button
            bind:this={menuButtonEl}
            type="button"
            data-project-menu=""
            aria-label={t("Ещё", "More")}
            onclick={() => {
              const box = menuButtonEl?.getBoundingClientRect();
              if (box && project) openMenu(project.id, box, "button");
            }}
            class="flex size-5 shrink-0 items-center justify-center rounded text-black"
          >
            <svg viewBox="0 0 20 20" class="size-5" aria-hidden="true">
              <g fill="currentColor">
                <circle cx="4.5" cy="10" r="1.15" />
                <circle cx="10" cy="10" r="1.15" />
                <circle cx="15.5" cy="10" r="1.15" />
              </g>
            </svg>
          </button>
        {/snippet}

        {#snippet overlay()}
          {#if confirmId === project.id}
            <DeleteProjectDialog
              {locale}
              onCancel={() => {
                confirmId = null;
              }}
              onConfirm={confirmDelete}
            />
          {/if}
        {/snippet}

        {#snippet footer()}
          {#if projectDirty && project}
            <AdminPublishBar
              busy={busy || projectLinkTaken || project.slug === ""}
              {locale}
              onReset={() => saved && onProject(saved)}
              onSave={() => {
                if (projectLinkTaken || project.slug === "") return;
                void runBusy(() => onSaveProject(project));
              }}
              onPublish={() => {
                if (projectLinkTaken || project.slug === "") return;
                onPreview("site");
                void runBusy(() =>
                  onPublishProject({ ...project, published: true, status: undefined }),
                );
              }}
            />
          {/if}
        {/snippet}

        <AdminEditor
          {project}
          {saved}
          {taken}
          confirming={confirmId === project.id}
          {locale}
          onChange={(next) => {
            onProject(next);
            if (!sameAdminProject(next, saved)) onPreview("draft");
          }}
        />
      </FloatWindow>
    {/if}

    <FloatWindow
      open={pagesOpen}
      title={t("Страницы", "Pages")}
      icon="sliders-horizontal"
      width={308}
      minWidth={308}
      maxHeight={maxWindowHeight}
      class="order-1"
      resetKey={placeEpoch}
      {contained}
      {theme}
      {locale}
    >
      {#snippet footer()}
        {#if homeDirty || pagesDirty}
          <AdminPublishBar
            {busy}
            {locale}
            onReset={() => {
              if (homeDirty) onResetHome();
              if (pagesDirty) onResetPages?.();
            }}
            onPublish={() =>
              void runBusy(async () => {
                if (homeDirty) await onPublishOrder();
                if (pagesDirty) await onPublishPages?.();
              })}
          />
        {/if}
      {/snippet}

      <div class="flex flex-col gap-2">
        <Section title={t("Главная", "Home")} {locale}>
          <AdminProjectList
            order={home}
            {projects}
            {hidden}
            {removed}
            cue={false}
            {locale}
            onOrder={onHome}
            onMenu={(id, x, y) => openMenu(id, { left: x, right: x, top: y, bottom: y }, "cursor")}
          />
        </Section>

        {#each pages as page (page.id)}
          <Section
            title={page.title}
            icon={page.icon}
            open={!page.defaultClosed}
            {locale}
          >
            {@render page.content()}
          </Section>
        {/each}
      </div>
    </FloatWindow>
  {:else}
    <FloatWindow
      open={gateOpen}
      title={t("Вход", "Sign in")}
      icon="lock"
      width={300}
      minWidth={300}
      resetKey={placeEpoch}
      {contained}
      {theme}
      {locale}
    >
      <AdminGate
        {attempt}
        {error}
        {busy}
        kind={signInKind}
        {locale}
        onSubmit={(secret) => void submitSecret(secret)}
      />
    </FloatWindow>
  {/if}

  <FloatWindow
    open={settingsOpen}
    title={t("Настройки панели", "Panel settings")}
    icon="settings"
    note={PANEL_VERSION}
    width={296}
    minWidth={296}
    class="order-2"
    resetKey={placeEpoch}
    {contained}
    {theme}
    {locale}
  >
    <div class="flex flex-col gap-2">
      <Section title={t("Внешний вид", "Appearance")} icon="contrast" {locale}>
        <Row label={t("Язык", "Language")} {locale}>
          <Segment
            value={locale}
            options={[
              { value: "ru", label: "Ru" },
              { value: "en", label: "Eng" },
            ]}
            onChange={(next) => onLocale(next === "en" ? "en" : "ru")}
          />
        </Row>
        <Row label={t("Тема", "Theme")} {locale}>
          <Segment
            value={theme === "dark" ? "moon" : "sun"}
            options={[
              { value: "sun", icon: "sun", ariaLabel: t("Светлая", "Light") },
              { value: "moon", icon: "moon", ariaLabel: t("Тёмная", "Dark") },
            ]}
            onChange={(next) => onTheme(next === "moon" ? "dark" : "light")}
          />
        </Row>
        <Row label={t("Положение", "Position")} {locale}>
          <button
            type="button"
            onclick={() => {
              placeEpoch += 1;
            }}
            class="h-6 rounded bg-white px-2 text-[14px] leading-none text-black"
          >
            {t("Сбросить", "Reset")}
          </button>
        </Row>
      </Section>

      <Section title={t("Хоткеи", "Hotkeys")} icon="keyboard" {locale}>
        <Row label={t("Скрыть бар", "Hide bar")} {locale}>
          <span class="flex items-center gap-1">
            <kbd class="pointer-events-none flex h-6 min-w-6 items-center justify-center rounded px-1 text-[14px] leading-none text-white opacity-50 inset-ring inset-ring-white">
              {#if isMac}
                <svg viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3" />
                </svg>
              {:else}
                Ctrl
              {/if}
            </kbd>
            <kbd class="pointer-events-none flex h-6 min-w-6 items-center justify-center rounded px-1 text-[14px] leading-none text-white opacity-50 inset-ring inset-ring-white">\</kbd>
          </span>
        </Row>
      </Section>
    </div>
  </FloatWindow>
  </div>
  </div>
{/if}

{#if menu}
  <ProjectActionMenu
    anchor={menu}
    hit={menu.hit}
    hidden={hidden.includes(menu.id)}
    fromRow={menu.fromRow}
    canDiscard={hasDraftToDiscard(menu.id)}
    {theme}
    {locale}
    onClose={() => {
      menu = null;
    }}
    onEdit={() => {
      const targetId = menu?.id;
      if (targetId) onEditing(targetId);
    }}
    onOpen={() => {
      const targetId = menu?.id;
      if (targetId) onOpenPage(targetId);
    }}
    onHidden={() => {
      const targetId = menu?.id;
      if (targetId) onHide(targetId, !hidden.includes(targetId));
    }}
    onDiscard={onDiscardDraft
      ? () => {
          const targetId = menu?.id;
          if (!targetId) return;
          const isPublished = projects.find((item) => item.id === targetId)?.published ?? false;
          void runBusy(async () => {
            await onDiscardDraft(targetId);
            if (!isPublished && editing === targetId) onEditing(null);
          });
        }
      : undefined}
    onDelete={() => {
      const targetId = menu?.id;
      if (targetId) confirmId = targetId;
    }}
  />
{/if}

{#if confirmId && confirmId !== editing}
  <div
    {@attach portalToBody}
    data-chrome=""
    data-settings-panel=""
    data-new-ui=""
    data-panel-theme={theme}
    class="fixed inset-0 z-[130]"
  >
    <DeleteProjectDialog
      {locale}
      onCancel={() => {
        confirmId = null;
      }}
      onConfirm={confirmDelete}
    />
  </div>
{/if}
