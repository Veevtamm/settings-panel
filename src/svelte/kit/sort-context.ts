export type SortContext = {
  start: (id: string, event: PointerEvent) => void;
};

export const SORT_CONTEXT_KEY = Symbol("sp-sortable");
