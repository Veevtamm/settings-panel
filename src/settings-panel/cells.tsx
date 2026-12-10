"use client";

import {
  parseSkipCells,
  serializeSkipCells,
  SKIP_PATTERN_ROWS,
} from "../lib/skip-cells";
import { PanelIcon } from "../panel-icon";
import {
  ChangedName,
  paperHoverClass,
  Row,
  RowHint,
  skipCellClass,
} from "./kit-chrome";
import type { ResetDotProps } from "./types";

/**
 * Skip matrix: rows × columns of cells. Filled = module, dashed = skip.
 */
export function SettingCells({
  label,
  columns,
  onChange,
  value,
  rows = SKIP_PATTERN_ROWS,
  modified = false,
  onResetValue,
  info,
}: {
  label: string;
  columns: number;
  onChange: (value: string) => void;
  value: string;
  rows?: number;
} & ResetDotProps) {
  const grid = parseSkipCells(value, rows);
  const toggle = (row: number, col: number) => {
    const next = grid.map((cols) => [...cols]);
    const at = next[row].indexOf(col);
    if (at >= 0) {
      next[row].splice(at, 1);
    } else {
      next[row] = [...next[row], col].sort((a, b) => a - b);
    }
    onChange(serializeSkipCells(next));
  };
  const name = (
    <ChangedName
      changed={modified}
      label={label}
      onReset={() => onResetValue?.()}
    />
  );
  return (
    <Row layout="stack">
      <span className="flex w-full items-start justify-between gap-2">
        <span className="flex h-6 items-center">
          {info ? <RowHint text={info}>{name}</RowHint> : name}
        </span>
        <div role="group" aria-label={label} className="flex shrink-0 flex-col gap-1">
          {grid.map((cols, row) => (
            <div key={row} className="flex gap-1">
              {Array.from({ length: Math.max(1, columns) }, (_, col) => {
                const off = cols.includes(col);
                return (
                  <button
                    key={col}
                    type="button"
                    role="checkbox"
                    aria-checked={off}
                    aria-label={`${label}: row ${row + 1}, column ${col + 1}`}
                    title={off ? "Empty cell — click to restore" : "Click to skip"}
                    onClick={() => toggle(row, col)}
                    className={skipCellClass(off)}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </span>
    </Row>
  );
}

/** Replay button — Lucide `rotate-ccw`; used for a new skip seed. */
export function SettingSkipReplay({
  label,
  onShuffle,
  modified = false,
  onResetValue,
  info,
}: {
  label: string;
  onShuffle: () => void;
} & ResetDotProps) {
  const name = (
    <ChangedName
      changed={modified}
      label={label}
      onReset={() => onResetValue?.()}
    />
  );
  return (
    <Row>
      {info ? <RowHint text={info}>{name}</RowHint> : name}
      <button
        type="button"
        aria-label={`${label}: shuffle`}
        onClick={onShuffle}
        className={`flex size-6 shrink-0 items-center justify-center rounded bg-white text-black ${paperHoverClass}`}
      >
        <PanelIcon name="rotate-ccw" className="size-5" />
      </button>
    </Row>
  );
}
