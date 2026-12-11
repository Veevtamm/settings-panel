export const PANEL_INK = "#0B0B0B";
export const PANEL_PAPER = "#E4E4E4";

export const dangerTextClass = "text-[color:var(--sp-danger)]";
export const dangerFillClass = "bg-[var(--sp-danger)] text-[color:var(--sp-on-danger)]";
export const menuSurfaceClass = "border border-white bg-black text-white";
export const menuHoverClass = "fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white";
export const rowMenuClass = "cursor-pointer rounded-lg";
export const swatchButtonClass =
  "size-6 rounded outline outline-1 outline-offset-1 outline-transparent transition-[outline-color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none fine-hover:hover:outline-white";

export function switchTrackClass(on: boolean): string {
  return `relative h-6 w-12 rounded inset-ring inset-ring-white transition-[background-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${
    on ? "bg-white" : "bg-transparent fine-hover:hover:bg-white/25"
  }`;
}

export function skipCellClass(off: boolean): string {
  return off
    ? "size-6 rounded border border-dashed border-white/50 bg-transparent transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none fine-hover:hover:border-white fine-hover:hover:bg-white/20"
    : "size-6 rounded bg-white";
}

export const rowBaseClass = "group/row relative flex shrink-0 text-[14px] leading-none text-white";
export const rowLabelClass = "decoration-1 underline-offset-[3px] group-hover/row:underline";
export const rowLayout = "h-auto min-h-8 flex-wrap items-center justify-between gap-x-2 gap-y-1 px-1";
export const stackLayout = "h-auto flex-col items-stretch justify-start p-1";
export const scrubLayout = "h-auto min-h-8 flex-col items-stretch justify-start px-1";
export const wrapLayout = "h-auto min-h-8 flex-wrap items-start justify-between gap-x-2 gap-y-1 px-1 py-1";

export const rowLayouts = {
  row: rowLayout,
  stack: stackLayout,
  scrub: scrubLayout,
  wrap: wrapLayout,
} as const;

export type RowLayout = keyof typeof rowLayouts;

export function trimNum(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

export const NEW_PANEL_W_MIN = 296;

export type PageBarBox = {
  top: number;
  left: number;
  width: number;
  height: number;
};

export interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

export interface CalendarMonth {
  year: number;
  month: number;
}

export interface FieldOption {
  id: string;
  label: string;
}

export function dockBottomInsetPx(
  viewportH: number,
  bar: PageBarBox | null,
  span?: { left: number; right: number },
  dockInset = 12,
): number {
  if (!bar || bar.width <= 0 || bar.height <= 0) return dockInset;
  const barRight = bar.left + bar.width;
  if (span && (span.right <= bar.left || span.left >= barRight)) return dockInset;
  const block = viewportH - bar.top;
  if (block <= dockInset) return dockInset;
  return block + 8;
}
