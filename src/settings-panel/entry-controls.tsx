"use client";

import { useId } from "react";
import { menuHoverClass } from "./kit-chrome";

const rowType = "text-[14px] leading-4 text-white";

export type FieldOption = { id: string; label: string };

function RadioMark({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 12 12" className="size-5 shrink-0 text-white" aria-hidden>
      <circle cx="6" cy="6" r="5" fill="none" stroke="currentColor" />
      {on ? <circle cx="6" cy="6" r="2.5" fill="currentColor" /> : null}
    </svg>
  );
}

function CheckMark({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 12 12" className="size-5 shrink-0" aria-hidden>
      {on ? (
        <>
          <rect width="12" height="12" rx="2" className="fill-white" />
          <path
            d="M3 6.2 L5.1 8.1 L9 3.9"
            fill="none"
            stroke="currentColor"
            className="text-black"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <rect x="0.5" y="0.5" width="11" height="11" rx="2" fill="none" stroke="currentColor" className="text-white" />
      )}
    </svg>
  );
}

const listShell = "flex w-[284px] flex-col gap-1 rounded-lg bg-black p-1 inset-ring inset-ring-white";
const choiceLabel = "flex h-6 items-center text-[14px] leading-4 text-white/50";
const choiceRow = `group/choice flex h-5 items-center gap-1.5 text-left ${rowType}`;
const choiceText = "decoration-1 underline-offset-[3px] group-hover/choice:underline";

export function RadioGroup({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly FieldOption[];
  onChange: (id: string) => void;
}) {
  const labelId = useId();
  function move(dir: 1 | -1, current: HTMLElement) {
    const index = Math.max(0, options.findIndex((option) => option.id === value));
    const nextIndex = (index + dir + options.length) % options.length;
    const next = options[nextIndex];
    if (!next) return;
    onChange(next.id);
    const buttons = current.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    buttons?.[nextIndex]?.focus();
  }
  return (
    <span role="radiogroup" aria-labelledby={labelId} className={listShell} onKeyDown={(event) => {
      if (!(event.target instanceof HTMLElement)) return;
      if (event.key === "ArrowDown" || event.key === "ArrowRight") {
        event.preventDefault();
        move(1, event.target);
      } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
        event.preventDefault();
        move(-1, event.target);
      }
    }}>
      <span id={labelId} className={choiceLabel}>{label}</span>
      {options.map((option) => {
        const on = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(option.id)}
            className={choiceRow}
          >
            <RadioMark on={on} />
            <span className={choiceText}>{option.label}</span>
          </button>
        );
      })}
    </span>
  );
}

export function CheckboxList({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: readonly string[];
  options: readonly FieldOption[];
  onChange: (ids: string[]) => void;
}) {
  const labelId = useId();
  const picked = new Set(value);
  function toggle(id: string) {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(options.map((option) => option.id).filter((optionId) => next.has(optionId)));
  }
  return (
    <span role="group" aria-labelledby={labelId} className={listShell}>
      <span id={labelId} className={choiceLabel}>{label}</span>
      {options.map((option) => {
        const on = picked.has(option.id);
        return (
          <button
            key={option.id}
            type="button"
            role="checkbox"
            aria-checked={on}
            onClick={() => toggle(option.id)}
            className={choiceRow}
          >
            <CheckMark on={on} />
            <span className={choiceText}>{option.label}</span>
          </button>
        );
      })}
    </span>
  );
}

export function Combobox({
  label,
  query,
  onQuery,
  options,
  onPick,
}: {
  label: string;
  query: string;
  onQuery: (next: string) => void;
  options: readonly string[];
  onPick: (option: string) => void;
}) {
  const listId = useId();
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? options.filter((option) => option.toLowerCase().includes(needle))
    : options;

  return (
    <span className="flex w-[284px] flex-col gap-1">
      <label className={`flex h-8 items-center justify-between gap-2 rounded-lg bg-black px-1 ${rowType}`}>
        <span className="shrink-0">{label}</span>
        <input
          role="combobox"
          aria-expanded={shown.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label={label}
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          className={`min-w-0 flex-1 bg-transparent text-right text-white outline-none decoration-1 underline-offset-[3px] ${query ? "underline" : ""}`}
        />
      </label>
      {shown.length > 0 ? (
        <span id={listId} role="listbox" className="flex flex-col rounded-lg bg-black p-1 inset-ring inset-ring-white">
          {shown.map((option) => (
            <button
              key={option}
              type="button"
              role="option"
              onClick={() => onPick(option)}
              className={`flex h-6 items-center rounded px-1 text-left ${menuHoverClass} ${rowType}`}
            >
              {option}
            </button>
          ))}
        </span>
      ) : null}
    </span>
  );
}
