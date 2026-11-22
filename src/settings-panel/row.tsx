"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { closestPanelFont } from "../lib/panel-theme";
import { useChromeStyle } from "./panel-style";
import { PanelIcon } from "../panel-icon";
import { cn } from "../lib/utils";
import { usePrefersReducedMotion } from "../lib/prefers-reduced-motion";
import {
  EASE_OUT,
  HINT_DELAY_MS,
  HINT_POP_MS,
  HINT_SESSION_MS,
  ICON,
  PANEL_HINT_Z,
  SECTION_MS,
  rowLabelClass,
  rowLabelMainClass,
} from "./chrome";
import { SectionIconPicker } from "./icon-picker";
import type { ResetDotProps } from "./types";

let hintSessionUntil = 0;

export function useDeferredMount(
  open: boolean,
  reduceMotion: boolean,
  exitMs: number,
) {
  const [mounted, setMounted] = useState(open);

  useLayoutEffect(() => {
    if (open) setMounted(true);
  }, [open]);

  useEffect(() => {
    if (open) return;
    if (reduceMotion) {
      setMounted(false);
      return;
    }
    const id = window.setTimeout(() => setMounted(false), exitMs);
    return () => window.clearTimeout(id);
  }, [exitMs, open, reduceMotion]);

  return mounted;
}

export function SectionCollapse({
  open,
  reduceMotion,
  children,
}: {
  open: boolean;
  reduceMotion: boolean;
  children: ReactNode;
}) {
  const mounted = useDeferredMount(open, reduceMotion, SECTION_MS);
  const [expanded, setExpanded] = useState(open);
  // The track has to be in the DOM at 0fr for a painted frame. Otherwise the
  // row is already 1fr when the content appears, and the height snaps.
  const grown = open && (reduceMotion || expanded);

  useLayoutEffect(() => {
    if (!open || !mounted) {
      setExpanded(false);
      return;
    }
    if (reduceMotion) {
      setExpanded(true);
      return;
    }
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setExpanded(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [mounted, open, reduceMotion]);

  return (
    <div
      className={cn(
        "grid min-h-0",
        grown ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        !reduceMotion && "transition-[grid-template-rows]",
      )}
      style={
        reduceMotion
          ? undefined
          : {
              transitionDuration: `${SECTION_MS}ms`,
              transitionTimingFunction: EASE_OUT,
            }
      }
      data-collapsed={open ? undefined : ""}
      inert={open ? undefined : true}
    >
      <div className="min-h-0 overflow-hidden">
        <div
          className={cn(
            !reduceMotion && "transition-opacity",
            grown ? "opacity-100" : "opacity-0",
          )}
          style={
            reduceMotion
              ? undefined
              : {
                  transitionDuration: grown
                    ? `${SECTION_MS}ms`
                    : `${Math.round(SECTION_MS * 0.7)}ms`,
                  transitionTimingFunction: EASE_OUT,
                }
          }
        >
          {mounted ? children : null}
        </div>
      </div>
    </div>
  );
}

/** Hint after the label — Lucide `info`; tooltip Figma `5242:391`. */
function hintBox(icon: HTMLElement) {
  let box: Element | null = icon.closest("[data-setting-row]");
  if (!box) {
    let walk: HTMLElement | null = icon;
    while (walk) {
      if (walk.getBoundingClientRect().width >= 200) {
        box = walk;
        break;
      }
      walk = walk.parentElement;
    }
  }
  const rect = (box ?? icon).getBoundingClientRect();
  const theme =
    icon.closest("[data-panel-theme]")?.getAttribute("data-panel-theme") ??
    "dark";
  const below = rect.top < 120;
  return {
    left: rect.left,
    width: rect.width,
    top: below ? rect.bottom + 5 : rect.top - 5,
    below,
    theme,
    font: closestPanelFont(icon),
  };
}

export function InfoHint({ label, text }: { label: string; text: string }) {
  const iconRef = useRef<HTMLSpanElement>(null);
  const delayRef = useRef(0);
  const [pos, setPos] = useState<ReturnType<typeof hintBox> | null>(null);
  const [instant, setInstant] = useState(false);
  const [pop, setPop] = useState(false);
  const reduceMotion = usePrefersReducedMotion();

  const reveal = (skipWait: boolean) => {
    const icon = iconRef.current;
    if (!icon) return;
    setInstant(skipWait);
    setPop(skipWait || reduceMotion);
    setPos(hintBox(icon));
  };

  const show = () => {
    window.clearTimeout(delayRef.current);
    const skipWait = Date.now() < hintSessionUntil;
    if (skipWait) {
      reveal(true);
      return;
    }
    delayRef.current = window.setTimeout(() => reveal(false), HINT_DELAY_MS);
  };

  const hide = () => {
    window.clearTimeout(delayRef.current);
    if (pos) hintSessionUntil = Date.now() + HINT_SESSION_MS;
    setPos(null);
    setPop(false);
  };

  useLayoutEffect(() => {
    if (!pos || instant || reduceMotion) return;
    const id = requestAnimationFrame(() => setPop(true));
    return () => cancelAnimationFrame(id);
  }, [instant, pos, reduceMotion]);

  useEffect(() => () => window.clearTimeout(delayRef.current), []);

  return (
    <span
      ref={iconRef}
      data-panel-no-move=""
      tabIndex={0}
      role="note"
      aria-label={`${label}: ${text}`}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      className="flex size-5 shrink-0 cursor-default items-center justify-center text-[color:var(--sp-muted)] outline-none transition-colors duration-150 fine-hover:hover:text-[color:var(--sp-fg)] focus-visible:text-[color:var(--sp-fg)]"
    >
      <PanelIcon name="info" className="block size-5" />
      {pos
        ? createPortal(
            <div
              role="tooltip"
              data-panel-theme={pos.theme}
              data-panel-font={pos.font}
              className={cn(
                "pointer-events-none fixed",
                pos.below ? "translate-y-0" : "-translate-y-full",
              )}
              style={{
                left: pos.left,
                top: pos.top,
                width: pos.width,
                zIndex: PANEL_HINT_Z,
              }}
            >
              <div
                className={cn(
                  "rounded-[6px] border border-[color:var(--sp-line)] bg-[color:var(--sp-tooltip)] p-[6px] font-sans text-[12px] leading-normal text-[color:var(--sp-fg)]",
                  !instant &&
                    !reduceMotion &&
                    "transition-[opacity,transform]",
                  pop
                    ? "scale-100 opacity-100"
                    : "scale-[0.97] opacity-0",
                )}
                style={
                  instant || reduceMotion
                    ? undefined
                    : {
                        transitionDuration: `${HINT_POP_MS}ms`,
                        transitionTimingFunction: EASE_OUT,
                      }
                }
              >
                {text}
              </div>
            </div>,
            document.body,
          )
        : null}
    </span>
  );
}

export function RowLabel({
  label,
  className,
  tone = "label",
  modified,
  onResetValue,
  info,
  icon,
  onIconChange,
  locale = "ru",
}: {
  label: string;
  className?: string;
  /** `main` = Figma `text/main`. Default `label` = `text-2`. */
  tone?: "label" | "main";
} & ResetDotProps) {
  const fresh = useChromeStyle() === "new";
  return (
    <span className={cn("flex min-w-0 items-center gap-1.5", className)}>
      {onIconChange ? (
        <SectionIconPicker
          label={label}
          locale={locale}
          onChange={onIconChange}
          value={icon}
        />
      ) : icon ? (
        <PanelIcon
          name={icon}
          className="size-5 shrink-0"
          style={{ color: ICON }}
        />
      ) : null}
      {modified && onResetValue ? (
        <button
          type="button"
          aria-label={`${label}: вернуть дефолт`}
          title="Вернуть дефолт"
          onClick={onResetValue}
          className="group/reset-dot -mx-0.5 flex size-3.5 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-1 focus-visible:ring-[color:var(--sp-line-focus)]"
        >
          <span
            aria-hidden
            className={cn(
              "size-[5px] rounded-full transition-colors duration-150",
              fresh
                ? "bg-white"
                : "bg-[color:var(--sp-muted)] fine-hover:group-hover/reset-dot:bg-[color:var(--sp-fg)]",
            )}
          />
        </button>
      ) : null}
      <span
        className={
          fresh
            ? "truncate text-white decoration-1 underline-offset-[3px] group-hover/row:underline"
            : tone === "main"
              ? rowLabelMainClass
              : rowLabelClass
        }
      >
        {label}
      </span>
      {info ? <InfoHint label={label} text={info} /> : null}
    </span>
  );
}

/**
 * Hover fill on a scene row. Section padding is 6px on the left, and this
 * adds 6px more, so the pill starts 6px from the glass and the label sits
 * at 12px. The right edge stays the section's 8px — fields are not inset.
 */
export const ROW_HOVER =
  "rounded-[4px] pl-[6px] transition-colors duration-150 fine-hover:hover:bg-[color:var(--sp-row-hover)]";

export function SettingRow({
  label,
  children,
  ...dots
}: {
  label: string;
  children: ReactNode;
} & ResetDotProps) {
  const fresh = useChromeStyle() === "new";
  return (
    <div
      className={
        fresh
          ? "group/row relative flex h-8 items-center justify-between gap-2 bg-black px-1 text-[14px] leading-none text-white"
          : "group flex h-[28px] items-center justify-between gap-4"
      }
      data-setting-row=""
      data-row={fresh ? "" : undefined}
      style={
        fresh
          ? {
              ["--sp-fg" as string]: "var(--color-white)",
              ["--sp-muted" as string]: "color-mix(in srgb, var(--color-white) 55%, transparent)",
              ["--sp-label" as string]: "var(--color-white)",
            }
          : undefined
      }
    >
      <RowLabel label={label} {...dots} />
      {children}
    </div>
  );
}