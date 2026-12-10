"use client";

import { ChangedName, PickGlyph, Row, RowHint, Segment } from "./kit-chrome";
import { L, tx, type Copy, type PanelLocale } from "./locale";
import type { ResetDotProps } from "./types";

export const STROKE_JOINS = ["miter", "bevel", "round"] as const;
export type StrokeJoin = (typeof STROKE_JOINS)[number];

export const STROKE_JOIN_LABELS: Record<StrokeJoin, Copy> = {
  miter: L("Острый", "Miter"),
  bevel: L("Срез", "Bevel"),
  round: L("Круглый", "Round"),
};

export function isStrokeJoin(value: unknown): value is StrokeJoin {
  return (
    typeof value === "string" &&
    (STROKE_JOINS as readonly string[]).includes(value)
  );
}

/** Figma default. `1 / sin(28.96° / 2)` ≈ SVG `stroke-miterlimit` 4. */
export const DEFAULT_MITER_ANGLE = 28.96;

export function miterAngleToLimit(deg: number): number {
  const sine = Math.sin((deg * Math.PI) / 360);
  if (sine <= 1e-6) return 100;
  return Math.min(100, 1 / sine);
}

export function SettingStrokeJoin({
  label,
  value,
  onChange,
  locale = "ru",
  modified = false,
  onResetValue,
  info,
}: {
  label: string;
  value: StrokeJoin;
  onChange: (value: StrokeJoin) => void;
  locale?: PanelLocale;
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
      <Segment
        value={value}
        onChange={onChange}
        options={(["miter", "round", "bevel"] as const).map((id) => ({
          id,
          label: tx(STROKE_JOIN_LABELS[id], locale),
          glyph: <PickGlyph name={`join-${id}`} />,
        }))}
      />
    </Row>
  );
}
