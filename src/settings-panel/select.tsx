"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { closestPanelFont } from "../lib/panel-theme";
import { SELECT_LIST_MAX_PX, placeSelectOverlay } from "../lib/select-overlay";
import { PanelIcon } from "../panel-icon";
import { cn } from "../lib/utils";
import {
  EASE_OUT,
  FIELD,
  CHEVRON_MS,
  fieldValueSans,
} from "./chrome";
import { SectionCollapse } from "./row";

function selectBlocks(
  options: readonly { id: string; label: string }[],
  value: string,
  groups?: readonly { title: string; ids: readonly string[] }[],
) {
  const byId = new Map(options.map((option) => [option.id, option]));
  const visible = (id: string) => {
    if (id === value) return;
    return byId.get(id);
  };
  if (!groups?.length) {
    const items = options.filter((option) => option.id !== value);
    return items.length > 0 ? [{ title: undefined, items }] : [];
  }
  const grouped = new Set(groups.flatMap((group) => group.ids));
  const blocks: { title?: string; items: { id: string; label: string }[] }[] = [];
  const leading = options.filter(
    (option) => option.id !== value && !grouped.has(option.id),
  );
  if (leading.length > 0) blocks.push({ items: leading });
  for (const group of groups) {
    const items = group.ids.flatMap((id) => {
      const option = visible(id);
      return option ? [option] : [];
    });
    if (items.length > 0) blocks.push({ title: group.title, items });
  }
  return blocks;
}

/** Figma bordered select — selected row + open options */
export function PanelSelectList({
  value,
  options,
  ariaLabel,
  onChange,
  reduceMotion,
  className,
  optionIcon,
  groups,
  width,
  overlay = true,
  plain = false,
}: {
  value: string;
  options: readonly { id: string; label: string }[];
  ariaLabel: string;
  onChange: (id: string) => void;
  reduceMotion: boolean;
  className?: string;
  /** Icon before the label — in the trigger and in every option row. */
  optionIcon?: (id: string) => ReactNode;
  /** Captions inside the open list. Ids missing from `options` are skipped. */
  groups?: readonly { title: string; ids: readonly string[] }[];
  /** Fixed trigger width (px). Omit = size from className (Preset fills leftover). */
  width?: number;
  /**
   * Open in a body portal (default). Parent stays 28 — panel window is
   * overflow-hidden, so in-flow Open would grow hug height or get clipped.
   * Pass `false` only if the list must push layout.
   */
  overlay?: boolean;
  /** New row: value and chevron, no field box. */
  plain?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [fadeTop, setFadeTop] = useState(false);
  const [fadeBottom, setFadeBottom] = useState(false);
  const [box, setBox] = useState<{
    top: number;
    left: number;
    width: number;
    theme: string;
    font: string;
    side: "below" | "above";
    listMaxPx: number;
    bottom: number;
  } | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const selectedLabel =
    options.find((option) => option.id === value)?.label ?? value;
  const canOpen = options.length > 1;

  useEffect(() => {
    if (!canOpen) setOpen(false);
  }, [canOpen]);

  const updateFades = () => {
    const el = listRef.current;
    if (!el) return;
    const { scrollTop, clientHeight, scrollHeight } = el;
    setFadeTop(scrollTop > 1);
    setFadeBottom(scrollTop + clientHeight < scrollHeight - 1);
  };

  function readBox(from: HTMLElement | null) {
    if (!from) return;
    const rect = from.getBoundingClientRect();
    const place = placeSelectOverlay(
      rect.top,
      rect.bottom,
      window.innerHeight,
    );
    setBox({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      theme:
        from.closest("[data-panel-theme]")?.getAttribute("data-panel-theme") ??
        "dark",
      font: closestPanelFont(from),
      ...place,
    });
  }

  useLayoutEffect(() => {
    if (!overlay || !open) return;
    const anchor = anchorRef.current;
    if (!anchor) return;
    const place = () => readBox(anchor);
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, overlay]);

  useEffect(() => {
    if (!open) return;

    const onPointerMove = (event: PointerEvent) => {
      const root = rootRef.current;
      if (!root) return;
      const rect = root.getBoundingClientRect();
      const pad = 8;
      const away =
        event.clientX < rect.left - pad ||
        event.clientX > rect.right + pad ||
        event.clientY < rect.top - pad ||
        event.clientY > rect.bottom + pad;
      if (away) setOpen(false);
    };

    window.addEventListener("pointermove", onPointerMove);
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [open]);

  useEffect(() => {
    if (!open) {
      setFadeTop(false);
      setFadeBottom(false);
      return;
    }

    const el = listRef.current;
    if (!el) return;

    updateFades();
    el.addEventListener("scroll", updateFades, { passive: true });
    const ro = new ResizeObserver(updateFades);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", updateFades);
      ro.disconnect();
    };
  }, [open, options, value]);

  const fadeMask =
    fadeTop && fadeBottom
      ? "linear-gradient(to bottom, transparent, black 1.25rem, black calc(100% - 1.25rem), transparent)"
      : fadeTop
        ? "linear-gradient(to bottom, transparent, black 1.25rem, black 100%)"
        : fadeBottom
          ? "linear-gradient(to bottom, black 0%, black calc(100% - 1.25rem), transparent)"
          : undefined;

  const chrome = (
    <div
      ref={rootRef}
      className={cn(
        plain
          ? "relative flex w-full flex-col text-white"
          : "relative flex w-full rounded after:pointer-events-none after:absolute after:inset-0 after:z-10 after:rounded after:border after:border-[color:var(--sp-line-mid)] after:transition-[border-color] after:duration-150 after:ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:after:border-[color:var(--sp-line-strong)] focus-within:after:border-[color:var(--sp-line-focus)]",
        !plain && overlay && open && box?.side === "above" ? "flex-col-reverse" : plain ? "" : "flex-col",
        className,
      )}
      style={{
        background: plain ? "transparent" : FIELD,
        ...(width != null && !overlay ? { width } : undefined),
        ...(overlay && open && box ? { width: box.width } : undefined),
      }}
    >
      <button
        type="button"
        aria-expanded={canOpen && open}
        aria-haspopup={canOpen ? "listbox" : undefined}
        aria-label={ariaLabel}
        onClick={() => {
          if (!canOpen) return;
          if (!open && overlay) {
            readBox(anchorRef.current ?? rootRef.current);
          }
          setOpen((prev) => !prev);
        }}
        className={cn(
          "group/preset-trigger flex w-full items-center justify-between gap-1 text-left outline-none",
          plain ? "h-6 text-white" : "h-[28px] gap-2 px-1.5",
        )}
      >
        <span className={cn(
          "flex min-w-0 items-center gap-2 transition-colors duration-150",
          plain
            ? "text-white decoration-1 underline-offset-[3px] fine-hover:group-hover/preset-trigger:underline"
            : "text-[color:var(--sp-muted)] fine-hover:group-hover/preset-trigger:text-[color:var(--sp-fg)]",
        )}>
          {optionIcon?.(value)}
          <span className={cn("truncate", fieldValueSans)}>
            {selectedLabel}
          </span>
        </span>
        <PanelIcon
          name="chevron-up"
          className={cn(
            "size-5 shrink-0 text-[color:var(--sp-muted)] transition-[color,transform] duration-150 fine-hover:group-hover/preset-trigger:text-[color:var(--sp-fg)]",
            !reduceMotion && "ease-[cubic-bezier(0.23,1,0.32,1)]",
            !open && "rotate-180",
          )}
          style={
            reduceMotion
              ? undefined
              : {
                  transitionDuration: `${CHEVRON_MS}ms`,
                  transitionTimingFunction: EASE_OUT,
                }
          }
        />
      </button>

      <SectionCollapse open={canOpen && open} reduceMotion={reduceMotion}>
        <ul
          ref={listRef}
          className="flex flex-col gap-2 overflow-y-auto overscroll-contain px-1.5 pb-2 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="listbox"
          aria-label={ariaLabel}
          style={{
            maxHeight: overlay && box ? box.listMaxPx : SELECT_LIST_MAX_PX,
            ...(fadeMask
              ? {
                  maskImage: fadeMask,
                  WebkitMaskImage: fadeMask,
                }
              : undefined),
          }}
        >
          {selectBlocks(options, value, groups).map((block) => (
            <li
              key={block.title ?? block.items[0]?.id ?? "options"}
              className={cn(
                "flex flex-col gap-2",
                block.title && "border-t border-[color:var(--sp-section-line)] pt-1.5",
              )}
            >
              {block.items.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => {
                    onChange(option.id);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2 text-left outline-none",
                    fieldValueSans,
                    "text-[color:var(--sp-muted)] transition-colors duration-150 fine-hover:hover:text-[color:var(--sp-fg)] focus-visible:text-[color:var(--sp-fg)]",
                  )}
                >
                  {optionIcon?.(option.id)}
                  <span className="truncate">{option.label}</span>
                </button>
              ))}
            </li>
          ))}
        </ul>
      </SectionCollapse>
    </div>
  );

  if (!overlay) return chrome;

  return (
    <div
      ref={anchorRef}
      className={cn(
        plain ? "relative h-6 w-auto" : "relative h-[28px] overflow-hidden",
        !plain && (width != null ? "shrink-0" : "w-full min-w-0"),
      )}
      style={width != null ? { width } : undefined}
    >
      {open && box
        ? createPortal(
            <div
              className="fixed z-[130]"
              data-settings-panel=""
              data-panel-theme={box.theme}
              data-panel-font={box.font}
              style={{
                left: box.left,
                width: box.width,
                ...(box.side === "below"
                  ? { top: box.top }
                  : { bottom: box.bottom }),
              }}
            >
              {chrome}
            </div>,
            document.body,
          )
        : chrome}
    </div>
  );
}
