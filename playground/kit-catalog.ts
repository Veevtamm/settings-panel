import type { SectionRowBag } from "../src/settings-panel/model";

export type KitLayerId = "all" | "foundation" | "atoms" | "organisms";

export const KIT_LAYERS: readonly { id: KitLayerId; label: string }[] = [
  { id: "all", label: "Все" },
  { id: "foundation", label: "Основа" },
  { id: "atoms", label: "Атомы" },
  { id: "organisms", label: "Организмы" },
];

/**
 * Every row bag from `SECTION_ROW_BAGS` maps to its specimen card on `/kit`.
 * `test/playground.test.ts` verifies both that every bag is mapped here
 * and that every mapped card exists in `playground/kit.tsx`.
 */
export const KIT_ROW_CARDS: Record<SectionRowBag, string> = {
  settings: "Число",
  pairs: "Пара",
  ranges: "Диапазон",
  colors: "Цвет",
  toggles: "Переключатель",
  anchors: "Якорь",
  xAnchors: "Фит",
  textAligns: "Выравнивание",
  orients: "Ориентация",
  enums: "Меню",
  texts: "Текст",
  custom: "Зазоры",
  refs: "Состояния",
  derived: "В виде ряда",
};
