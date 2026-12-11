import {
  PANEL_COPY,
  copyKey,
  formatBezierInput,
  formatSpring,
  readSprings,
  tx,
  type Copy,
  type CubicBezier,
  type PanelLocale,
  type PlayerSetting,
} from "../../core";
import type {
  EasingTarget,
  SpringTarget,
  SvelteSettingsGroup,
  SvelteSettingsSection,
} from "./types";

const WINDOW_KEYS = new Set(["easings", "springs"]);

export function valuesEqual(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

export function sectionFoldId(groupId: string, title: Copy): string {
  return `${groupId}:${copyKey(title)}`;
}

export function mergeOrder(
  current: readonly string[],
  saved: readonly string[] | undefined,
): string[] {
  if (!saved?.length) return [...current];
  const have = new Set(current);
  const next = saved.filter((id) => have.has(id));
  const placed = new Set(next);
  for (const id of current) {
    if (placed.has(id)) continue;
    next.push(id);
    placed.add(id);
  }
  return next;
}

export function readRowOrders(panelId: string): Record<string, string[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(`${panelId}:row-order`);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, string[]> = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(val) && val.every((item) => typeof item === "string")) {
        out[key] = val;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function writeRowOrders(
  panelId: string,
  orders: Record<string, string[]>,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${panelId}:row-order`, JSON.stringify(orders));
  } catch {
    /* quota / private mode */
  }
}

export function orderSectionRows<
  TItem extends { id: string; after?: string; keys: readonly string[] },
>(items: readonly TItem[]): TItem[] {
  const unused = new Set(items);
  const out: TItem[] = [];
  const take = (parent: readonly string[] | null) => {
    const parentSet = parent == null ? null : new Set(parent);
    for (const item of items) {
      if (!unused.has(item)) continue;
      const match =
        parentSet == null
          ? item.after == null
          : parentSet.has(item.after ?? "");
      if (!match) continue;
      unused.delete(item);
      out.push(item);
      take(item.keys);
    }
  };
  take(null);
  for (const item of items) {
    if (unused.has(item)) out.push(item);
  }
  return out;
}

function nonempty<T>(list: readonly T[] | undefined): T[] | undefined {
  return list != null && list.length > 0 ? [...list] : undefined;
}

const SECTION_ROW_BAGS = [
  "settings",
  "pairs",
  "ranges",
  "colors",
  "toggles",
  "anchors",
  "xAnchors",
  "textAligns",
  "orients",
  "enums",
  "texts",
  "custom",
  "refs",
  "derived",
] as const;

export function sectionRowCount<TSettings>(
  section: SvelteSettingsSection<TSettings>,
): number {
  return SECTION_ROW_BAGS.reduce((sum, key) => {
    const bag = section[key];
    return sum + (Array.isArray(bag) ? bag.length : 0);
  }, 0);
}

export function sectionHasRows<TSettings>(
  section: SvelteSettingsSection<TSettings>,
): boolean {
  return sectionRowCount(section) > 0;
}

export function playerKeySet<TSettings>(
  players: readonly PlayerSetting<TSettings>[],
): Set<keyof TSettings> {
  const keys = new Set<keyof TSettings>();
  for (const player of players) {
    keys.add(player.totalKey);
    for (const phase of player.phases) {
      keys.add(phase.key);
      if (phase.startKey != null) keys.add(phase.startKey);
      if (phase.stagger != null) keys.add(phase.stagger.stepKey);
    }
  }
  return keys;
}

export function omitPlayerKeyRows<TSettings>(
  groups: readonly SvelteSettingsGroup<TSettings>[],
  players: readonly PlayerSetting<TSettings>[],
): SvelteSettingsGroup<TSettings>[] {
  const owned = playerKeySet(players);
  if (owned.size === 0) return [...groups];
  const out: SvelteSettingsGroup<TSettings>[] = [];
  for (const group of groups) {
    const sections: SvelteSettingsSection<TSettings>[] = [];
    for (const section of group.sections) {
      const settings = section.settings?.filter((row) => !owned.has(row.key));
      const refs = section.refs?.filter((row) => !owned.has(row.ref));
      const touched =
        (settings?.length ?? 0) !== (section.settings?.length ?? 0) ||
        (refs?.length ?? 0) !== (section.refs?.length ?? 0);
      if (!touched) {
        sections.push(section);
        continue;
      }
      const next: SvelteSettingsSection<TSettings> = {
        ...section,
        settings: nonempty(settings),
        refs: nonempty(refs),
      };
      if (sectionHasRows(next)) sections.push(next);
    }
    if (sections.length === 0) continue;
    out.push({ ...group, sections });
  }
  return out;
}

function searchTexts(
  part: Copy | string | number | undefined | null,
): string[] {
  if (part == null) return [];
  if (typeof part === "number") return [String(part)];
  if (typeof part === "string") return [part];
  return [part.ru, part.en];
}

function searchTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replaceAll("ё", "е")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function searchMatch(
  q: string,
  ...parts: Array<Copy | string | number | undefined | null>
): boolean {
  const nq = q.trim().toLowerCase().replaceAll("ё", "е");
  if (!nq) return true;
  return parts.flatMap(searchTexts).some((text) => {
    const tokens = searchTokens(
      text.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " "),
    );
    return tokens.some((tok) => {
      if (!tok.startsWith(nq)) return false;
      if (tok === nq && tok.length <= 2 && tokens.length > 1) return false;
      return true;
    });
  });
}

function sectionKeySet<TSettings>(
  section: SvelteSettingsSection<TSettings>,
): Set<string> {
  const keys = new Set<string>();
  const add = (key: unknown) => {
    if (key != null && String(key) !== "") keys.add(String(key));
  };
  for (const row of section.settings ?? []) add(row.key);
  for (const row of section.pairs ?? []) {
    add(row.fields[0].key);
    add(row.fields[1].key);
  }
  for (const row of section.ranges ?? []) {
    add(row.fromKey);
    add(row.toKey);
  }
  for (const row of section.colors ?? []) {
    add(row.key);
    add(row.opacityKey);
  }
  for (const row of section.toggles ?? []) add(row.key);
  for (const row of section.anchors ?? []) add(row.key);
  for (const row of section.xAnchors ?? []) add(row.key);
  for (const row of section.textAligns ?? []) add(row.key);
  for (const row of section.orients ?? []) add(row.key);
  for (const row of section.enums ?? []) add(row.key);
  for (const row of section.texts ?? []) add(row.key);
  for (const row of section.custom ?? []) {
    for (const item of row.keys ?? []) add(item.key);
  }
  for (const row of section.refs ?? []) add(row.ref);
  for (const row of section.derived ?? []) add(row.id);
  return keys;
}

function untetherOrphanAfter<TSettings>(
  section: SvelteSettingsSection<TSettings>,
): SvelteSettingsSection<TSettings> {
  const present = sectionKeySet(section);
  const map = <T extends { after?: unknown }>(
    rows: readonly T[] | undefined,
  ): T[] | undefined =>
    nonempty(
      rows?.map((row) =>
        row.after == null || present.has(String(row.after))
          ? row
          : { ...row, after: undefined },
      ),
    );
  return {
    ...section,
    settings: map(section.settings),
    ranges: map(section.ranges),
    colors: map(section.colors),
    toggles: map(section.toggles),
    anchors: map(section.anchors),
    xAnchors: map(section.xAnchors),
    textAligns: map(section.textAligns),
    orients: map(section.orients),
    enums: map(section.enums),
    texts: map(section.texts),
    custom: map(section.custom),
    refs: map(section.refs),
    derived: map(section.derived),
  };
}

function filterSectionBySearch<TSettings>(
  section: SvelteSettingsSection<TSettings>,
  q: string,
): SvelteSettingsSection<TSettings> | null {
  if (searchMatch(q, section.title)) return section;
  const next: SvelteSettingsSection<TSettings> = {
    ...section,
    settings: nonempty(
      section.settings?.filter((row) =>
        searchMatch(q, row.label, String(row.key)),
      ),
    ),
    pairs: nonempty(
      section.pairs?.filter(
        (row) =>
          searchMatch(q, row.label) ||
          row.fields.some((field) =>
            searchMatch(q, field.ariaLabel, String(field.key)),
          ),
      ),
    ),
    ranges: nonempty(
      section.ranges?.filter((row) =>
        searchMatch(q, row.label, String(row.fromKey), String(row.toKey)),
      ),
    ),
    colors: nonempty(
      section.colors?.filter((row) =>
        searchMatch(
          q,
          row.label,
          String(row.key),
          row.opacityKey != null ? String(row.opacityKey) : "",
        ),
      ),
    ),
    toggles: nonempty(
      section.toggles?.filter((row) =>
        searchMatch(
          q,
          row.label,
          row.onLabel,
          row.offLabel,
          String(row.key),
        ),
      ),
    ),
    anchors: nonempty(
      section.anchors?.filter((row) =>
        searchMatch(q, row.label, String(row.key)),
      ),
    ),
    xAnchors: nonempty(
      section.xAnchors?.filter((row) =>
        searchMatch(q, row.label, String(row.key)),
      ),
    ),
    textAligns: nonempty(
      section.textAligns?.filter((row) =>
        searchMatch(q, row.label, String(row.key)),
      ),
    ),
    orients: nonempty(
      section.orients?.filter((row) =>
        searchMatch(q, row.label, String(row.key)),
      ),
    ),
    enums: nonempty(
      section.enums?.filter(
        (row) =>
          searchMatch(q, row.label, String(row.key)) ||
          row.options.some((option) =>
            searchMatch(q, option.label, option.value),
          ),
      ),
    ),
    texts: nonempty(
      section.texts?.filter((row) =>
        searchMatch(q, row.label, String(row.key)),
      ),
    ),
    custom: nonempty(
      section.custom?.filter(
        (row) =>
          searchMatch(q, row.id) ||
          (row.keys ?? []).some((item) =>
            searchMatch(q, item.label, String(item.key)),
          ),
      ),
    ),
    refs: nonempty(
      section.refs?.filter((row) => searchMatch(q, String(row.ref))),
    ),
    derived: nonempty(
      section.derived?.filter((row) => searchMatch(q, row.label, row.id)),
    ),
  };
  const shown = untetherOrphanAfter(next);
  return sectionHasRows(shown) ? shown : null;
}

export function filterGroupsBySearch<TSettings>(
  groups: readonly SvelteSettingsGroup<TSettings>[],
  query: string,
): SvelteSettingsGroup<TSettings>[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...groups];
  const out: SvelteSettingsGroup<TSettings>[] = [];
  for (const group of groups) {
    if (searchMatch(q, group.title, group.id)) {
      out.push(group);
      continue;
    }
    const sections = group.sections
      .map((section) => filterSectionBySearch(section, q))
      .filter(
        (section): section is SvelteSettingsSection<TSettings> =>
          section != null,
      );
    if (sections.length === 0) continue;
    out.push({ ...group, sections });
  }
  return out;
}

export function visitSectionKeys<TSettings>(
  section: SvelteSettingsSection<TSettings>,
  visit: (key: keyof TSettings, label: string) => void,
  locale: PanelLocale = "ru",
): void {
  const t = (copy: Copy) => tx(copy, locale);
  for (const row of section.settings ?? []) visit(row.key, t(row.label));
  for (const pair of section.pairs ?? []) {
    for (const field of pair.fields) visit(field.key, t(field.ariaLabel));
  }
  for (const row of section.ranges ?? []) {
    visit(row.fromKey, `${t(row.label)} ${tx(PANEL_COPY.rangeMin, locale)}`);
    visit(row.toKey, `${t(row.label)} ${tx(PANEL_COPY.rangeMax, locale)}`);
  }
  for (const row of section.colors ?? []) {
    visit(row.key, t(row.label));
    if (row.opacityKey) {
      visit(
        row.opacityKey,
        `${t(row.label)}: ${tx(PANEL_COPY.opacity, locale)}`,
      );
    }
  }
  for (const row of section.toggles ?? []) visit(row.key, t(row.label));
  for (const row of section.anchors ?? []) visit(row.key, t(row.label));
  for (const row of section.xAnchors ?? []) visit(row.key, t(row.label));
  for (const row of section.textAligns ?? []) visit(row.key, t(row.label));
  for (const row of section.orients ?? []) visit(row.key, t(row.label));
  for (const row of section.enums ?? []) visit(row.key, t(row.label));
  for (const row of section.texts ?? []) visit(row.key, t(row.label));
  for (const row of section.custom ?? []) {
    for (const item of row.keys ?? []) visit(item.key, t(item.label));
  }
}

export function visitPlayerKeys<TSettings>(
  player: PlayerSetting<TSettings>,
  visit: (key: keyof TSettings, label: string) => void,
  locale: PanelLocale,
): void {
  const name = tx(player.label, locale);
  visit(player.totalKey, `${name}: ${tx(PANEL_COPY.animationTime, locale)}`);
  for (const phase of player.phases) {
    const caption = tx(phase.caption, locale);
    visit(phase.key, `${name}: ${caption}`);
    if (phase.startKey != null) {
      visit(
        phase.startKey,
        `${name}: ${caption} · ${tx(PANEL_COPY.clipStart, locale)}`,
      );
    }
    if (phase.stagger != null) {
      visit(
        phase.stagger.stepKey,
        `${name}: ${caption} · ${tx(PANEL_COPY.staggerStep, locale)}`,
      );
    }
  }
}

function readEasings(
  settings: unknown,
): Record<string, CubicBezier> | undefined {
  if (
    settings !== null &&
    typeof settings === "object" &&
    "easings" in settings &&
    settings.easings !== null &&
    typeof settings.easings === "object"
  ) {
    return settings.easings as Record<string, CubicBezier>;
  }
  return undefined;
}

export type ChangeSummary<TSettings> = {
  listedChangedKeys: (keyof TSettings)[];
  listedControlCount: number;
  changedEasingTargets: EasingTarget[];
  changedSpringTargets: SpringTarget[];
  curveKeys: (keyof TSettings)[];
  curvePlotChanged: boolean;
  changedCount: number;
};

export function computeChangeSummary<TSettings extends Record<string, unknown>>(
  args: {
    settings: TSettings;
    defaultSettings?: TSettings;
    groups: readonly SvelteSettingsGroup<TSettings>[];
    players: readonly PlayerSetting<TSettings>[];
    easingTargets: readonly EasingTarget[];
    springTargets: readonly SpringTarget[];
    hasCurveSection: boolean;
  },
): ChangeSummary<TSettings> {
  const {
    settings,
    defaultSettings,
    groups,
    players,
    easingTargets,
    springTargets,
    hasCurveSection,
  } = args;

  const groupedKeys = new Set<keyof TSettings>();
  for (const group of groups) {
    if (group.visibilityKey != null) groupedKeys.add(group.visibilityKey);
    for (const section of group.sections) {
      if (section.visibilityKey != null) groupedKeys.add(section.visibilityKey);
      visitSectionKeys(section, (key) => groupedKeys.add(key));
    }
  }
  const playerKeys = playerKeySet(players);
  const pageKeys: (keyof TSettings)[] =
    defaultSettings != null
      ? (Object.keys(defaultSettings) as (keyof TSettings)[])
      : (Object.keys(settings) as (keyof TSettings)[]);

  const curveKeys = pageKeys.filter(
    (key) =>
      !WINDOW_KEYS.has(String(key)) &&
      !groupedKeys.has(key) &&
      !playerKeys.has(key),
  );
  const differs = (key: keyof TSettings) =>
    defaultSettings != null &&
    !valuesEqual(settings[key], defaultSettings[key]);

  const liveEasings = readEasings(settings);
  const defaultEasings = readEasings(defaultSettings);
  const changedEasingTargets =
    defaultSettings == null || !liveEasings || !defaultEasings
      ? []
      : easingTargets.filter(
          (target) =>
            !valuesEqual(liveEasings[target.id], defaultEasings[target.id]),
        );

  const liveSprings = readSprings(settings);
  const defaultSprings = readSprings(defaultSettings);
  const changedSpringTargets =
    defaultSettings == null || !liveSprings || !defaultSprings
      ? []
      : springTargets.filter(
          (target) =>
            !valuesEqual(liveSprings[target.id], defaultSprings[target.id]),
        );

  const listedControlKeys = pageKeys.filter(
    (key) =>
      !WINDOW_KEYS.has(String(key)) &&
      (groupedKeys.has(key) || playerKeys.has(key)),
  );
  const listedChangedKeys =
    defaultSettings == null ? [] : listedControlKeys.filter(differs);
  const curvePlotChanged = hasCurveSection && curveKeys.some(differs);
  const listedControlCount =
    listedControlKeys.length + (hasCurveSection ? 1 : 0);
  const changedCount =
    listedChangedKeys.length +
    changedEasingTargets.length +
    changedSpringTargets.length +
    (curvePlotChanged ? 1 : 0);

  return {
    listedChangedKeys,
    listedControlCount,
    changedEasingTargets,
    changedSpringTargets,
    curveKeys,
    curvePlotChanged,
    changedCount,
  };
}

function formatCopyValue(value: unknown): string {
  return typeof value === "string" ||
    (typeof value === "object" && value !== null)
    ? JSON.stringify(value)
    : String(value);
}

export function formatHandoffCopy<TSettings extends Record<string, unknown>>(
  args: {
    summary: ChangeSummary<TSettings>;
    settings: TSettings;
    defaults: TSettings;
    groups: readonly SvelteSettingsGroup<TSettings>[];
    players: readonly PlayerSetting<TSettings>[];
    hasCurveSection: boolean;
    curveTitle: string;
    storageLabel: string;
    locale: PanelLocale;
  },
): string {
  const {
    summary,
    settings,
    defaults,
    groups,
    players,
    hasCurveSection,
    curveTitle,
    storageLabel,
    locale,
  } = args;

  const labels = new Map<keyof TSettings, string>();
  const put = (key: keyof TSettings, label: string) => {
    if (!labels.has(key)) labels.set(key, label);
  };
  for (const group of groups) {
    if (group.visibilityKey != null) {
      put(
        group.visibilityKey,
        `${tx(group.title, locale)}: ${tx(PANEL_COPY.visibility, locale)}`,
      );
    }
    for (const section of group.sections) {
      if (section.visibilityKey != null) {
        put(
          section.visibilityKey,
          `${tx(section.title, locale)}: ${tx(PANEL_COPY.visibility, locale)}`,
        );
      }
      visitSectionKeys(section, put, locale);
    }
  }
  for (const player of players) visitPlayerKeys(player, put, locale);
  if (hasCurveSection) {
    for (const key of summary.curveKeys) {
      put(key, `${curveTitle}: ${String(key)}`);
    }
  }

  const copyKeys: (keyof TSettings)[] = [
    ...summary.listedChangedKeys,
    ...(summary.curvePlotChanged
      ? summary.curveKeys.filter(
          (key) => !valuesEqual(settings[key], defaults[key]),
        )
      : []),
  ];
  const remaining = new Set(copyKeys);
  const valueLine = (key: keyof TSettings) => {
    const label = labels.get(key);
    const name = label ? `${label} (${String(key)})` : String(key);
    return `${name}: ${formatCopyValue(defaults[key])} → ${formatCopyValue(settings[key])}`;
  };

  const lines: string[] = [
    tx(
      PANEL_COPY.copyDefaultsAgentHeader(
        storageLabel,
        summary.changedCount,
        summary.listedControlCount,
      ),
      locale,
    ),
  ];

  for (const group of groups) {
    const groupLines: string[] = [];
    if (group.visibilityKey != null && remaining.has(group.visibilityKey)) {
      remaining.delete(group.visibilityKey);
      groupLines.push(`  ${valueLine(group.visibilityKey)}`);
    }
    for (const section of group.sections) {
      const keys: (keyof TSettings)[] = [];
      if (section.visibilityKey != null) keys.push(section.visibilityKey);
      visitSectionKeys(section, (key) => keys.push(key), locale);
      const sectionLines: string[] = [];
      for (const key of keys) {
        if (!remaining.has(key)) continue;
        remaining.delete(key);
        sectionLines.push(valueLine(key));
      }
      if (sectionLines.length === 0) continue;
      if (section.untitled) {
        for (const line of sectionLines) groupLines.push(`  ${line}`);
      } else {
        groupLines.push(`  ${tx(section.title, locale)}`);
        for (const line of sectionLines) groupLines.push(`    ${line}`);
      }
    }
    if (groupLines.length > 0) {
      lines.push(tx(group.title, locale));
      lines.push(...groupLines);
    }
  }

  for (const player of players) {
    const keys: (keyof TSettings)[] = [];
    visitPlayerKeys(player, (key) => keys.push(key), locale);
    const playerLines: string[] = [];
    for (const key of keys) {
      if (!remaining.has(key)) continue;
      remaining.delete(key);
      playerLines.push(`  ${valueLine(key)}`);
    }
    if (playerLines.length > 0) {
      lines.push(tx(player.label, locale));
      lines.push(...playerLines);
    }
  }

  for (const key of copyKeys) {
    if (!remaining.has(key)) continue;
    remaining.delete(key);
    lines.push(valueLine(key));
  }

  const liveEasings = readEasings(settings);
  const defaultEasings = readEasings(defaults);
  for (const target of summary.changedEasingTargets) {
    const curve = liveEasings?.[target.id];
    if (!curve) continue;
    const oldCurve = defaultEasings?.[target.id];
    const name = `${tx(target.label, locale)} (easings.${target.id})`;
    lines.push(
      oldCurve
        ? `${name}: ${formatBezierInput(oldCurve)} → ${formatBezierInput(curve)}`
        : `${name}: ${formatBezierInput(curve)}`,
    );
  }

  const liveSprings = readSprings(settings);
  const defaultSprings = readSprings(defaults);
  for (const target of summary.changedSpringTargets) {
    const spring = liveSprings?.[target.id];
    if (!spring) continue;
    const oldSpring = defaultSprings?.[target.id];
    const name = `${tx(target.label, locale)} (springs.${target.id})`;
    lines.push(
      oldSpring
        ? `${name}: ${formatSpring(oldSpring)} → ${formatSpring(spring)}`
        : `${name}: ${formatSpring(spring)}`,
    );
  }

  lines.push("");
  lines.push(tx(PANEL_COPY.copyDefaultsAgentFooter, locale));
  return lines.join("\n");
}
