"use client";

import { ChangedName, Row, RowHint } from "./kit-chrome";
import { GapChips } from "./kit-ui";
import type { ResetDotProps } from "./types";

/**
 * Chip list: wheel / drag to adjust gap values, × to remove, dashed plus to add.
 */
export function SettingChips({
  label,
  onChange,
  value,
  modified = false,
  onResetValue,
  info,
}: {
  label: string;
  min?: number;
  max?: number;
  maxItems?: number;
  onChange: (value: string) => void;
  value: string;
} & ResetDotProps) {
  const name = (
    <ChangedName
      changed={modified}
      label={label}
      onReset={() => onResetValue?.()}
    />
  );
  return (
    <Row layout="wrap">
      <span className="flex h-8 w-full items-center justify-between gap-2">
        {info ? <RowHint text={info}>{name}</RowHint> : name}
        <GapChips value={value} onChange={onChange} />
      </span>
    </Row>
  );
}
