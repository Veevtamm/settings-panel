<script lang="ts">
  import { getContext, type Snippet } from "svelte";
  import {
    CHEVRON_MS,
    EASE_OUT,
    SECTION_MS,
    getPrefersReducedMotion,
    subscribeReducedMotion,
    type PanelIconName,
  } from "../../core";
  import PanelIcon from "../kit/PanelIcon.svelte";
  import Row from "../kit/Row.svelte";
  import Segment from "../kit/Segment.svelte";
  import Sortable from "../kit/Sortable.svelte";
  import { SORT_CONTEXT_KEY, type SortContext } from "../kit/sort-context";
  import TextField from "../kit/TextField.svelte";
  import ValueField from "../kit/ValueField.svelte";
  import RoleCard from "./RoleCard.svelte";
  import {
    adminSlug,
    sameAdminProject,
    uniqueAdminSlug,
    type AdminLength,
    type AdminPhoto,
    type AdminProject,
    type AdminProjectFields,
  } from "./types";

  const HOVER =
    "transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none";

  interface Props {
    projectFields?: Snippet<[AdminProjectFields]>;
    project: AdminProject;
    saved: AdminProject | undefined;
    taken: readonly string[];
    confirming: boolean;
    locale?: "ru" | "en";
    onChange: (next: AdminProject) => void;
  }

  let {
    projectFields,
    project,
    saved,
    taken,
    confirming,
    locale = "ru",
    onChange,
  }: Props = $props();

  let fileInputEl = $state<HTMLInputElement | null>(null);
  let extraCatalog = $state<string[]>([]);
  let removedCatalog = $state<string[]>([]);
  const catalog = $derived.by(() => {
    const base = new Set<string>(extraCatalog);
    for (const role of project.roles) {
      for (const label of role.labels) {
        if (!removedCatalog.includes(label)) base.add(label);
      }
    }
    return [...base];
  });
  let failed = $state(false);
  let reduce = $state(getPrefersReducedMotion());

  let infoOpen = $state(true);
  let rolesOpen = $state(true);
  let photosOpen = $state(true);
  let infoOrder = $state<string[]>(["display", "title", "year", "text"]);

  let roleKeys = $state<string[]>([]);

  $effect(() => {
    reduce = getPrefersReducedMotion();
    return subscribeReducedMotion(() => {
      reduce = getPrefersReducedMotion();
    });
  });

  $effect(() => {
    const count = project.roles.length;
    if (roleKeys.length > count) {
      roleKeys = roleKeys.slice(0, count);
    } else if (roleKeys.length < count) {
      const added: string[] = [];
      for (let i = roleKeys.length; i < count; i += 1) {
        added.push(crypto.randomUUID());
      }
      roleKeys = [...roleKeys, ...added];
    }
  });

  const dirty = $derived(!sameAdminProject(project, saved));
  const statusNote = $derived(
    project.published && dirty
      ? locale === "en"
        ? "online · changes"
        : "на сайте · есть изменения"
      : project.published
        ? locale === "en"
          ? "online"
          : "на сайте"
        : locale === "en"
          ? "changes"
          : "есть изменения",
  );
  const linkTaken = $derived(project.slug !== "" && taken.includes(project.slug));
  const rolesChanged = $derived(
    saved != null && JSON.stringify(project.roles) !== JSON.stringify(saved.roles),
  );
  const photosChanged = $derived(
    saved != null && JSON.stringify(project.photos) !== JSON.stringify(saved.photos),
  );

  const lengthOptions = $derived([
    { value: "short", label: locale === "en" ? "Short" : "Коротко" },
    { value: "full", label: locale === "en" ? "Full" : "Полностью" },
  ]);

  const chevronStyle = $derived(
    reduce ? undefined : `transition-duration: ${CHEVRON_MS}ms; transition-timing-function: ${EASE_OUT};`,
  );
  const gridStyle = $derived(
    reduce ? undefined : `transition-duration: ${SECTION_MS}ms; transition-timing-function: ${EASE_OUT};`,
  );

  function changeName(name: string) {
    const next = { ...project, name };
    if (project.slug === "" || project.slug === adminSlug(project.name)) {
      next.slug = uniqueAdminSlug(adminSlug(name), taken);
    }
    onChange(next);
  }

  function readPhoto(file: File): Promise<AdminPhoto> {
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

  function handleAddFiles(files: File[]) {
    if (files.length === 0) return;
    void Promise.all(files.map(readPhoto)).then(
      (added) => {
        failed = false;
        onChange({ ...project, photos: [...project.photos, ...added] });
      },
      () => {
        failed = true;
      },
    );
  }
</script>

{#snippet editorBlock(
  title: string,
  icon: PanelIconName,
  open: boolean,
  onToggle: () => void,
  body: Snippet,
  opts?: { changed?: boolean; onReset?: () => void; count?: number; note?: string },
)}
  <div class="flex shrink-0 flex-col">
    <div class="flex h-5 w-full items-center">
      {#if opts?.onReset}
        <span
          class={`flex h-5 min-w-0 shrink-0 items-center overflow-hidden ${
            reduce ? "" : "transition-[width,margin-left,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"
          }`}
          style={`margin-left: ${opts.changed ? -4 : 0}px; width: ${opts.changed ? 16 : 0}px; opacity: ${opts.changed ? 1 : 0};`}
        >
          <button
            type="button"
            data-no-press=""
            aria-label={locale === "en" ? `Reset ${title}` : `Вернуть ${title}`}
            tabindex={opts.changed ? 0 : -1}
            onclick={opts.onReset}
            class="group/reset flex h-5 w-4 shrink-0 cursor-pointer items-center pl-1 pr-2 p-0"
            style={`pointer-events: ${opts.changed ? "auto" : "none"};`}
          >
            <i
              class="size-1 shrink-0 rounded-full bg-black transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:group-hover/reset:scale-150 motion-reduce:transition-none"
            ></i>
          </button>
        </span>
      {/if}

      <button
        type="button"
        onclick={onToggle}
        class="group/sec flex min-w-0 flex-1 items-center gap-1 text-left"
      >
        <PanelIcon name={icon} />
        <span class="min-w-0 flex-1 truncate text-[14px] leading-4 decoration-1 underline-offset-[3px] fine-hover:group-hover/sec:underline">
          {title}
        </span>
        <span class="flex shrink-0 items-center gap-1">
          {#if opts?.note !== undefined}
            <span class="text-[11px] leading-3 text-black/50">{opts.note}</span>
          {/if}
          {#if opts?.count !== undefined}
            <span class="text-[11px] leading-3 tabular-nums text-black/50">{opts.count}</span>
          {/if}
          <PanelIcon
            name="chevron-up"
            class={`${reduce ? "" : "transition-transform"} ${open ? "" : "rotate-180"}`}
            style={chevronStyle}
          />
        </span>
      </button>
    </div>

    <div
      class={`-ml-2 grid w-[calc(100%+8px)] ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"} ${
        reduce ? "" : "transition-[grid-template-rows]"
      }`}
      style={gridStyle}
      inert={!open}
    >
      <div class="min-h-0 overflow-hidden">
        <div class="flex flex-col gap-1.5 pt-1 pl-2">
          {@render body()}
        </div>
      </div>
    </div>
  </div>
{/snippet}

{#snippet infoRowItem(id: string)}
  {#if id === "display"}
    <Row
      label={locale === "en" ? "Display" : "Показ"}
      changed={saved != null && project.length !== saved.length}
      onReset={() => saved && onChange({ ...project, length: saved.length })}
      {locale}
    >
      <Segment
        value={project.length}
        options={lengthOptions}
        onChange={(next) => onChange({ ...project, length: next as AdminLength })}
      />
    </Row>
  {:else if id === "title"}
    <Row
      label={locale === "en" ? "Title" : "Название"}
      changed={saved != null && project.name !== saved.name}
      onReset={() => saved && onChange({ ...project, name: saved.name, slug: saved.slug })}
      {locale}
    >
      <input
        value={project.name}
        aria-label={locale === "en" ? "Title" : "Название"}
        oninput={(event) => changeName(event.currentTarget.value)}
        class={`min-w-0 flex-1 bg-transparent text-right text-[14px] leading-4 outline-none ${
          linkTaken ? "text-[color:var(--sp-danger)]" : "text-white"
        }`}
      />
    </Row>
  {:else if id === "year"}
    <Row
      label={locale === "en" ? "Year" : "Год"}
      changed={saved != null && project.year !== saved.year}
      onReset={() => saved && onChange({ ...project, year: saved.year })}
      {locale}
    >
      <ValueField
        value={Number(project.year) || 0}
        min={0}
        max={9999}
        step={1}
        ariaLabel={locale === "en" ? "Year" : "Год"}
        onChange={(next) =>
          onChange({ ...project, year: String(Math.round(next)).replace(/\D/g, "").slice(0, 4) })}
      />
    </Row>
  {:else if id === "text"}
    <TextField
      label={locale === "en" ? "Text" : "Текст"}
      placeholder={locale === "en" ? "Text" : "Текст"}
      plain
      value={project.text}
      rows={5}
      changed={saved != null && project.text !== saved.text}
      onReset={() => saved && onChange({ ...project, text: saved.text })}
      onChange={(text) => onChange({ ...project, text })}
      {locale}
    />
  {/if}
{/snippet}

{#snippet roleItem(id: string)}
  {@const sort = getContext<SortContext | null | undefined>(SORT_CONTEXT_KEY)}
  {@const index = roleKeys.indexOf(id)}
  {@const role = project.roles[index]}
  {#if role}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      onpointerdown={(event) => {
        if (event.button !== 0) return;
        const target = event.target;
        if (target instanceof Element && target.closest("button, input, textarea, a")) return;
        event.preventDefault();
        event.stopPropagation();
        sort?.start(id, event);
      }}
    >
      <RoleCard
        {role}
        {catalog}
        {locale}
        onCatalog={(next) => {
          const prev = catalog;
          const dropped = prev.filter((item) => !next.includes(item));
          if (dropped.length > 0) {
            removedCatalog = [...new Set([...removedCatalog, ...dropped])];
          }
          const added = next.filter((item) => removedCatalog.includes(item));
          if (added.length > 0) {
            removedCatalog = removedCatalog.filter((item) => !added.includes(item));
          }
          extraCatalog = next;
        }}
        onChange={(next) => {
          const idx = roleKeys.indexOf(id);
          if (idx < 0) return;
          onChange({
            ...project,
            roles: project.roles.map((item, at) => (at === idx ? next : item)),
          });
        }}
        onRemove={() => {
          const idx = roleKeys.indexOf(id);
          if (idx < 0) return;
          roleKeys = roleKeys.filter((_, at) => at !== idx);
          onChange({
            ...project,
            roles: project.roles.filter((_, at) => at !== idx),
          });
        }}
        onGripPointerDown={(event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          event.stopPropagation();
          sort?.start(id, event);
        }}
      />
    </div>
  {/if}
{/snippet}

{#snippet photoItem(id: string)}
  {@const sort = getContext<SortContext | null | undefined>(SORT_CONTEXT_KEY)}
  {@const index = project.photos.findIndex((item) => item.id === id)}
  {@const photo = project.photos[index]}
  {#if photo}
    {@const isCover = index === 0}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <span
      data-photo-edge=""
      class="group relative block shrink-0 cursor-grab touch-none overflow-hidden rounded-lg select-none"
      style={`height: 120px; width: ${Math.round(120 * photo.ratio)}px;`}
      onpointerdown={(event) => {
        if (event.button !== 0) return;
        const target = event.target;
        if (target instanceof Element && target.closest("button")) return;
        event.preventDefault();
        event.stopPropagation();
        sort?.start(id, event);
      }}
    >
      {#if photo.src}
        <img
          src={photo.src}
          alt=""
          draggable={false}
          class="pointer-events-none absolute inset-0 size-full object-cover"
        />
      {:else}
        <span class="absolute inset-0" style={`background: ${photo.tone};`}></span>
      {/if}

      {#if isCover}
        <span
          class="absolute bottom-0.5 left-1/2 max-w-[calc(100%-4px)] -translate-x-1/2 rounded-[2px] bg-black p-1 text-[11px] leading-3 text-white [text-box:trim-both_cap_alphabetic]"
        >
          {locale === "en" ? "Cover" : "Обложка"}
        </span>
      {:else}
        <button
          type="button"
          onclick={() =>
            onChange({
              ...project,
              photos: [photo, ...project.photos.filter((item) => item.id !== photo.id)],
            })}
          class="absolute bottom-0.5 left-1/2 w-max max-w-[calc(100%-4px)] -translate-x-1/2 rounded bg-black px-1 py-1 text-center text-[11px] leading-3 text-white opacity-0 [text-box:trim-both_cap_alphabetic] fine-hover:hover:bg-white fine-hover:hover:text-black group-hover:opacity-100"
        >
          {locale === "en" ? "Make cover" : "Сделать обложкой"}
        </button>
      {/if}

      <button
        type="button"
        aria-label={locale === "en" ? "Delete" : "Удалить"}
        onclick={() => {
          if (photo.src?.startsWith("blob:")) URL.revokeObjectURL(photo.src);
          onChange({
            ...project,
            photos: project.photos.filter((item) => item.id !== photo.id),
          });
        }}
        class="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-[3px] bg-black text-white opacity-0 fine-hover:hover:bg-white fine-hover:hover:text-black group-hover:opacity-100"
      >
        <PanelIcon name="x" class="size-3" strokeWidth={1.75} />
      </button>
    </span>
  {/if}
{/snippet}

{#snippet infoBody()}
  <Sortable
    order={infoOrder}
    onReorder={(next) => {
      infoOrder = next;
    }}
    capsule
    class="[&_[data-row]]:rounded-none [&_[data-row]]:bg-transparent"
    item={infoRowItem}
  />
{/snippet}

{#snippet rolesBody()}
  {#if project.roles.length > 0 && roleKeys.length === project.roles.length}
    <Sortable
      order={roleKeys}
      onReorder={(next) => {
        const byId = new Map(roleKeys.map((id, idx) => [id, project.roles[idx]]));
        const ordered = next.filter((id) => byId.has(id));
        roleKeys = ordered;
        onChange({
          ...project,
          roles: ordered.flatMap((id) => {
            const item = byId.get(id);
            return item ? [item] : [];
          }),
        });
      }}
      class="gap-1.5"
      item={roleItem}
    />
  {/if}

  <button
    type="button"
    aria-label={locale === "en" ? "Add a person" : "Добавить участника"}
    onclick={() =>
      onChange({ ...project, roles: [...project.roles, { name: "", labels: [] }] })}
    class={`relative flex w-full shrink-0 flex-col gap-1.5 rounded-lg p-1 text-black outline outline-1 -outline-offset-1 outline-dashed outline-black fine-hover:hover:bg-black fine-hover:hover:text-white fine-hover:hover:outline-solid ${HOVER}`}
  >
    <span class="h-6" aria-hidden="true"></span>
    <span class="h-6" aria-hidden="true"></span>
    <PanelIcon
      name="plus"
      class="absolute top-1/2 left-1/2 size-4 -translate-x-1/2 -translate-y-1/2"
    />
  </button>
{/snippet}

{#snippet photosBody()}
  {#if project.photos.length > 0}
    <Sortable
      order={project.photos.map((item) => item.id)}
      onReorder={(next) => {
        const byId = new Map(project.photos.map((item) => [item.id, item]));
        onChange({
          ...project,
          photos: next.flatMap((id) => {
            const item = byId.get(id);
            return item ? [item] : [];
          }),
        });
      }}
      axis="wrap"
      lift="bare"
      class="flex flex-wrap items-start gap-2"
      item={photoItem}
    />
  {/if}

  <button
    type="button"
    onclick={() => fileInputEl?.click()}
    ondragover={(event) => event.preventDefault()}
    ondrop={(event) => {
      event.preventDefault();
      const files = [...(event.dataTransfer?.files ?? [])].filter((file) =>
        file.type.startsWith("image/"),
      );
      handleAddFiles(files);
    }}
    class={`relative h-20 w-full shrink-0 rounded-lg border border-dashed border-black text-black fine-hover:hover:border-solid fine-hover:hover:bg-black fine-hover:hover:text-white ${HOVER}`}
  >
    <PanelIcon
      name="plus"
      class="absolute top-1/2 left-1/2 size-4 -translate-x-1/2 -translate-y-1/2"
    />
    <span
      class="absolute top-[calc(50%+14px)] left-1/2 w-max max-w-[calc(100%-16px)] -translate-x-1/2 text-center text-[11px] leading-3 opacity-50"
    >
      {locale === "en" ? "Drop media or click here" : "Перетащите медиа или нажмите"}
    </span>
  </button>

  <input
    bind:this={fileInputEl}
    type="file"
    accept="image/*"
    multiple
    class="hidden"
    onchange={(event) => {
      const files = [...(event.currentTarget.files ?? [])];
      event.currentTarget.value = "";
      handleAddFiles(files);
    }}
  />
{/snippet}

{#snippet info()}
  {@render editorBlock(
    locale === "en" ? "Info" : "Инфо",
    "file-text",
    infoOpen,
    () => {
      infoOpen = !infoOpen;
    },
    infoBody,
    { note: statusNote },
  )}
{/snippet}

{#snippet people()}
  {@render editorBlock(
    locale === "en" ? "People" : "Участники",
    "user-round",
    rolesOpen,
    () => {
      rolesOpen = !rolesOpen;
    },
    rolesBody,
    {
      count: project.roles.length,
      changed: rolesChanged,
      onReset: () => saved && onChange({ ...project, roles: saved.roles }),
    },
  )}
{/snippet}

{#snippet photos()}
  {@render editorBlock(
    locale === "en" ? "Photos" : "Загруженные фото",
    "image",
    photosOpen,
    () => {
      photosOpen = !photosOpen;
    },
    photosBody,
    {
      count: project.photos.length,
      changed: photosChanged,
      onReset: () => saved && onChange({ ...project, photos: saved.photos }),
    },
  )}
{/snippet}

<div class="relative flex flex-col gap-1.5">
  <div class={confirming ? "pointer-events-none flex flex-col gap-1.5 blur-md" : "flex flex-col gap-1.5"}>
    {#if projectFields}
      {@render projectFields({ project, saved, taken, locale, onChange, info, infoRow: infoRowItem, people, photos })}
    {:else}
      {@render info()}
      {@render people()}
      {@render photos()}
    {/if}

    {#if failed}
      <p class="px-1 text-[14px] leading-4 text-black/50">
        {locale === "en" ? "Couldn't save" : "Не удалось сохранить"}
      </p>
    {/if}
  </div>
</div>
