"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { FloatingMenu, menuHoverClass } from "./kit-chrome";

export type CalendarDate = { year: number; month: number; day: number };
export type CalendarMonth = { year: number; month: number };

const MONTHS = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"] as const;
const MONTH_TITLES = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"] as const;
const WEEKDAYS = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"] as const;
const YEAR_MIN = 1900;
const YEAR_MAX = 2100;

const field = "block w-[284px]";
const row = "flex h-8 items-center justify-between gap-2 rounded-lg bg-black px-1 text-[14px] leading-4 text-white";
const plate = "flex flex-col bg-black p-1";
const mark = "decoration-1 underline-offset-[3px]";
const calendarButton = "flex size-6 shrink-0 items-center justify-center rounded transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]";
const cell = "h-6 flex-1 rounded text-[14px] leading-4 transition-shadow duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none";
const idle = `text-white ${menuHoverClass}`;
const picked = "bg-white text-black";

function sameDate(a: CalendarDate | null, b: CalendarDate) {
  return a != null && a.year === b.year && a.month === b.month && a.day === b.day;
}

function sameMonth(a: CalendarMonth | null, b: CalendarMonth) {
  return a != null && a.year === b.year && a.month === b.month;
}

function formatMonth(value: CalendarMonth) {
  return `${String(value.month).padStart(2, "0")}.${value.year}`;
}

function parseMonth(raw: string): CalendarMonth | null {
  const match = /^(\d{2})\.(\d{4})$/.exec(raw);
  if (!match) return null;
  const month = Number(match[1]);
  const year = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}

function formatDate(value: CalendarDate) {
  return `${String(value.day).padStart(2, "0")}.${String(value.month).padStart(2, "0")}.${value.year}`;
}

function parseDate(raw: string): CalendarDate | null {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(raw);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return { year, month, day };
}

function weeksOf(value: CalendarDate) {
  const start = (new Date(value.year, value.month - 1, 1).getDay() + 6) % 7;
  const count = new Date(value.year, value.month, 0).getDate();
  const cells: (number | null)[] = [...Array<null>(start).fill(null), ...Array.from({ length: count }, (_, index) => index + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (number | null)[][] = [];
  for (let index = 0; index < cells.length; index += 7) rows.push(cells.slice(index, index + 7));
  return rows;
}

function DigitInput({
  id,
  label,
  text,
  onText,
  onBlur,
}: {
  id: string;
  label: string;
  text: string;
  onText: (next: string) => void;
  onBlur: () => void;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <span className="group/value relative inline-flex h-4 items-center">
      <span className={`font-mono text-[14px] leading-4 whitespace-nowrap text-white ${mark} group-hover/value:underline ${editing ? "underline" : ""}`}>
        {text || " "}
      </span>
      <input
        id={id}
        value={text}
        inputMode="numeric"
        spellCheck={false}
        autoComplete="off"
        aria-label={label}
        onFocus={() => setEditing(true)}
        onChange={(event) => onText(event.target.value)}
        onBlur={() => {
          setEditing(false);
          onBlur();
        }}
        className="absolute inset-0 w-full appearance-none border-0 bg-transparent p-0 text-right font-mono text-[14px] leading-none text-transparent caret-white outline-none"
      />
    </span>
  );
}

function HeadButton({
  label,
  on,
  mono,
  onClick,
  children,
}: {
  label: string;
  on: boolean;
  mono?: boolean;
  onClick: () => void;
  children: string | number;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onClick}
      className={`flex h-6 w-1/4 items-center justify-center rounded transition-shadow duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${mono ? "font-mono" : ""} ${on ? picked : `text-white/50 fine-hover:hover:text-white ${menuHoverClass}`}`}
    >
      {children}
    </button>
  );
}

function MonthChoices({ month, onPick }: { month: number; onPick: (month: number) => void }) {
  const rows = [MONTHS.slice(0, 4), MONTHS.slice(4, 8), MONTHS.slice(8, 12)];
  return rows.map((names) => (
    <span key={names[0]} className="flex">
      {names.map((name) => {
        const next = MONTHS.indexOf(name) + 1;
        const on = next === month;
        return (
          <button key={name} type="button" aria-pressed={on} onClick={() => onPick(next)} className={`${cell} ${on ? picked : idle}`}>
            {name}
          </button>
        );
      })}
    </span>
  ));
}

function yearMask(top: number, bottom: number) {
  const fadeTop = Math.min(12, Math.max(0, top));
  const fadeBottom = Math.min(16, Math.max(0, bottom));
  if (fadeTop === 0 && fadeBottom === 0) return undefined;
  return `linear-gradient(to bottom, ${fadeTop ? "transparent" : "#000"} 0, #000 ${fadeTop}px, #000 calc(100% - ${fadeBottom}px), ${fadeBottom ? "transparent" : "#000"} 100%)`;
}

function YearChoices({ year, onPick }: { year: number; onPick: (year: number) => void }) {
  const scroller = useRef<HTMLSpanElement>(null);
  const [fade, setFade] = useState({ top: 0, bottom: 0 });
  const min = Math.min(YEAR_MIN, year);
  const max = Math.max(YEAR_MAX, year);
  const rows: number[][] = [];
  for (let next = min; next <= max; next += 4) {
    rows.push([0, 1, 2, 3].map((step) => next + step).filter((value) => value <= max));
  }

  function syncFade() {
    const el = scroller.current;
    if (!el) return;
    const next = {
      top: Math.min(12, Math.max(0, el.scrollTop)),
      bottom: Math.min(16, Math.max(0, el.scrollHeight - el.clientHeight - el.scrollTop)),
    };
    setFade((current) => (current.top === next.top && current.bottom === next.bottom ? current : next));
  }

  useLayoutEffect(() => {
    const el = scroller.current;
    const current = el?.querySelector<HTMLElement>("[aria-pressed='true']");
    if (el && current) {
      const top = current.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
      el.scrollTop = top - (el.clientHeight - current.offsetHeight) / 2;
    }
    syncFade();
  }, [year]);

  const mask = yearMask(fade.top, fade.bottom);
  return (
    <span
      ref={scroller}
      onScroll={syncFade}
      className="flex h-[72px] flex-col overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
    >
      {rows.map((row) => (
        <span key={row[0]} className="flex shrink-0">
          {row.map((next) => {
            const on = next === year;
            return (
              <button key={next} type="button" aria-pressed={on} onClick={() => onPick(next)} className={`${cell} font-mono ${on ? picked : idle}`}>
                {next}
              </button>
            );
          })}
        </span>
      ))}
    </span>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
      <rect x="1.75" y="2.75" width="12.5" height="11.5" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M1.75 6.25H14.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5 1.25V4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M11 1.25V4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function DayGrid({
  view,
  selected,
  onView,
  onPick,
}: {
  view: { year: number; month: number };
  selected: CalendarDate;
  onView: (next: { year: number; month: number }) => void;
  onPick: (day: number) => void;
}) {
  const [face, setFace] = useState<"days" | "months" | "years">("days");
  useEffect(() => {
    setFace("days");
  }, [selected.day, selected.month, selected.year]);
  const seen = view.year === selected.year && view.month === selected.month;
  return (
    <span className={plate} role="group" aria-label={`${MONTH_TITLES[view.month - 1]} ${view.year}`}>
      <span className="flex h-6 items-center justify-between text-[14px] leading-4">
        <HeadButton label="Выбор месяца" on={face === "months"} onClick={() => setFace(face === "months" ? "days" : "months")}>
          {MONTH_TITLES[view.month - 1]}
        </HeadButton>
        <HeadButton label="Выбор года" mono on={face === "years"} onClick={() => setFace(face === "years" ? "days" : "years")}>
          {view.year}
        </HeadButton>
      </span>
      {face === "months" ? <MonthChoices month={view.month} onPick={(month) => { onView({ year: view.year, month }); setFace("days"); }} /> : null}
      {face === "years" ? <YearChoices year={view.year} onPick={(year) => { onView({ year, month: view.month }); setFace("days"); }} /> : null}
      {face === "days" ? (
        <>
          <span className="flex">
            {WEEKDAYS.map((day) => (
              <span key={day} className="flex h-4 flex-1 items-center justify-center text-[11px] leading-3 text-white/50">{day}</span>
            ))}
          </span>
          {weeksOf({ ...view, day: 1 }).map((week) => (
            <span key={week.map((day) => day ?? "·").join("-")} className="flex">
              {week.map((day, index) => {
                const on = seen && day === selected.day;
                return (
                  <span key={day ?? `empty-${index}`} className="flex h-6 flex-1">
                    {day == null ? null : (
                      <button type="button" onClick={() => onPick(day)} className={`h-full w-full rounded text-[14px] leading-4 transition-shadow duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${on ? picked : idle}`}>
                        {day}
                      </button>
                    )}
                  </span>
                );
              })}
            </span>
          ))}
        </>
      ) : null}
    </span>
  );
}

export function DateField({
  label,
  value,
  onChange,
  open,
  onOpenChange,
}: {
  label: string;
  value: CalendarDate;
  onChange: (next: CalendarDate) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const fieldId = useId();
  const [held, setHeld] = useState(false);
  const shown = open ?? held;
  const formatted = formatDate(value);
  const [draft, setDraft] = useState(formatted);
  const [view, setView] = useState({ year: value.year, month: value.month });
  const draftRef = useRef(draft);
  draftRef.current = draft;
  useEffect(() => {
    if (!sameDate(parseDate(draftRef.current), value)) setDraft(formatted);
    setView({ year: value.year, month: value.month });
  }, [formatted, value.day, value.month, value.year]);

  const anchor = useRef<HTMLSpanElement>(null);
  const setOpenRef = useRef<(next: boolean) => void>(() => {});

  function setOpen(next: boolean) {
    onOpenChange?.(next);
    if (open === undefined) setHeld(next);
  }
  setOpenRef.current = setOpen;
  const close = useCallback(() => setOpenRef.current(false), []);

  return (
    <span className={field}>
      <span ref={anchor} className={row}>
        <label htmlFor={fieldId} className="shrink-0">{label}</label>
        <span className="flex items-center gap-1">
          <DigitInput
            id={fieldId}
            label={label}
            text={draft}
            onText={(next) => {
              setDraft(next);
              const parsed = parseDate(next);
              if (parsed) onChange(parsed);
            }}
            onBlur={() => {
              if (!parseDate(draft)) setDraft(formatted);
            }}
          />
          <button
            type="button"
            aria-expanded={shown}
            aria-label={shown ? "Закрыть календарь" : "Открыть календарь"}
            onClick={() => setOpen(!shown)}
            className={`${calendarButton} ${shown ? "bg-white text-black" : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"}`}
          >
            <CalendarIcon />
          </button>
        </span>
      </span>
      <FloatingMenu open={shown} anchor={anchor} onClose={close}>
        <DayGrid
          view={view}
          selected={value}
          onView={setView}
          onPick={(day) => {
            onChange({ year: view.year, month: view.month, day });
            close();
          }}
        />
      </FloatingMenu>
    </span>
  );
}

export function MonthField({
  label,
  value,
  onChange,
  open,
  onOpenChange,
}: {
  label: string;
  value: CalendarMonth;
  onChange: (next: CalendarMonth) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const fieldId = useId();
  const [held, setHeld] = useState(false);
  const shown = open ?? held;
  const formatted = formatMonth(value);
  const [draft, setDraft] = useState(formatted);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  useEffect(() => {
    if (!sameMonth(parseMonth(draftRef.current), value)) setDraft(formatted);
  }, [formatted, value]);
  const [face, setFace] = useState<"months" | "years">("months");

  const anchor = useRef<HTMLSpanElement>(null);
  const setOpenRef = useRef<(next: boolean) => void>(() => {});

  function setOpen(next: boolean) {
    if (!next) setFace("months");
    onOpenChange?.(next);
    if (open === undefined) setHeld(next);
  }
  setOpenRef.current = setOpen;
  const close = useCallback(() => setOpenRef.current(false), []);

  return (
    <span className={field}>
      <span ref={anchor} className={row}>
        <label htmlFor={fieldId} className="shrink-0">{label}</label>
        <span className="flex items-center gap-1">
          <DigitInput
            id={fieldId}
            label={label}
            text={draft}
            onText={(next) => {
              setDraft(next);
              const parsed = parseMonth(next);
              if (parsed) onChange(parsed);
            }}
            onBlur={() => {
              if (!parseMonth(draft)) setDraft(formatted);
            }}
          />
          <button
            type="button"
            aria-expanded={shown}
            aria-label={shown ? "Закрыть календарь" : "Открыть календарь"}
            onClick={() => setOpen(!shown)}
            className={`${calendarButton} ${shown ? "bg-white text-black" : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"}`}
          >
            <CalendarIcon />
          </button>
        </span>
      </span>
      <FloatingMenu open={shown} anchor={anchor} onClose={close}>
        <span className={plate} role="group" aria-label={`${value.year}`}>
          <span className="flex h-6 items-center justify-center text-[14px] leading-4">
            <HeadButton label="Выбор года" mono on={face === "years"} onClick={() => setFace(face === "years" ? "months" : "years")}>
              {value.year}
            </HeadButton>
          </span>
          {face === "years" ? (
            <YearChoices year={value.year} onPick={(year) => { onChange({ year, month: value.month }); setFace("months"); }} />
          ) : (
            <MonthChoices month={value.month} onPick={(month) => { onChange({ year: value.year, month }); close(); }} />
          )}
        </span>
      </FloatingMenu>
    </span>
  );
}
