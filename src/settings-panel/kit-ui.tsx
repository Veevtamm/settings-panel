"use client";

import { useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import {
  EASING_PREVIEW_FRAMES,
  EASING_PREVIEW_MS,
  cubicBezierSpeed,
  easingFrameValues,
  formatBezierInput,
  parseBezierInput,
  sampleCubicBezier,
} from "../lib/cubic-bezier";
import { usePrefersReducedMotion } from "../lib/prefers-reduced-motion";
import { parseRgb } from "../lib/hex";
import {
  EASING_PRESET_GROUPS,
  EASING_PRESET_LABELS,
  easingForPreset,
  matchEasingPreset,
} from "../lib/easing-presets";
import { COPY_DONE_MS, bindPointerDrag } from "./chrome";
import { curveScale, curveValueAt } from "./curve-plot";
import { hexToHsv, hsvToHex } from "./color";
import { PresetCurveIcon } from "./preset-curve";
import { matchSpringPreset, SPRING_PRESET_GROUPS, springSettleMs, springValue } from "../lib/spring";
import {
  AXIS_X0,
  AXIS_X1,
  ensureAxisHandles,
  isCornerHandle,
  moveAxisPoint,
  sampleAxisPath,
  segmentControls,
  type AxisHandle,
  type AxisPoint,
} from "../lib/axis-curve";
import {
  FloatingMenu,
  Menu,
  PanelIcon,
  PanelLocale,
  Row,
  NumberStepper,
  Segment,
  TargetPick,
  rowMenuClass,
  ValueField,
  trimNum,
  rowLabel,
  tr,
} from "./kit-chrome";
export { PANEL_INK, PANEL_PAPER, StepMark } from "./kit-chrome";
export {
  rowLabel,
  rowLayout,
  stackLayout,
  dangerFillClass,
  dangerTextClass,
  menuHoverClass,
  rowMenuClass,
  paperHoverClass,
  swatchButtonClass,
  switchTrackClass,
  skipCellClass,
  menuSurfaceClass,
  NEW_PANEL_W_MIN,
  NEW_PANEL_W_MAX,
  NEW_PANEL_H_MIN,
  panelHeightCap,
  useScrollRoot,
  PanelIcon,
  PanelLocale,
  KitTheme,
  tr,
  ChangedName,
  RowHint,
  Row,
  Sortable,
  FloatWindow,
  Pop,
  ValueField,
  PANEL_SECTION_IDS,
  SectionFoldContext,
  WindowTitle,
  ParametersPanel,
  Section,
  DockAnchorContext,
  DockedWindows,
  Toast,
  ScreenDock,
  TargetPick,
  trimNum,
  CommandMark,
  KeyCap,
  HideDockKeys,
  useHideDockShortcut,
  NumberStepper,
  DockButton,
  DockGlyph,
  Track,
  PickGlyph,
  Segment,
  AnchorPick,
  IconPick,
  Menu,
  FloatingMenu,
} from "./kit-chrome";
export type { DockAnchor, Anchor, RowLayout } from "./kit-chrome";
export { TextField } from "./text-field";
export { ProjectMenu, projectMenuItems, PROJECT_MENU_WIDTH } from "./project-menu";
export type { ProjectMenuItem } from "./project-menu";
export { SectionCollapse } from "./row";

export type Hsva = { h: number; s: number; v: number; a: number };
export type Point = { x: number; y: number };
type Curve = [number, number, number, number];

const PRESET_GROUPS = EASING_PRESET_GROUPS.map((group) =>
  group.ids.map((id) => {
    const bezier = parseBezierInput(easingForPreset(id) ?? "");
    return {
      id,
      label: EASING_PRESET_LABELS[id],
      curve: [bezier?.x1 ?? 0, bezier?.y1 ?? 0, bezier?.x2 ?? 1, bezier?.y2 ?? 1] as Curve,
    };
  }),
);

export function hexToHsva(hex: string, alpha: number): Hsva | null {
  const body = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(body)) return null;
  const hsv = hexToHsv(`#${body}`);
  return { h: hsv.h * 360, s: hsv.s, v: hsv.v, a: alpha };
}

export function hsvaToRgb(color: Hsva): [number, number, number] {
  const hue = ((color.h % 360) + 360) % 360;
  const rgb = parseRgb(hsvToHex({ h: hue / 360, s: color.s, v: color.v }));
  return [rgb?.r ?? 0, rgb?.g ?? 0, rgb?.b ?? 0];
}

export function hexAlpha(hex: string, percent: number) {
  const alpha = Math.round((Math.min(100, Math.max(0, percent)) / 100) * 255)
    .toString(16)
    .padStart(2, "0");
  return `${hex}${alpha}`;
}

export function rgbToHex(rgb: [number, number, number]) {
  return rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function hsvaToHsl(color: Hsva) {
  const l = color.v * (1 - color.s / 2);
  const s = l === 0 || l === 1 ? 0 : (color.v - l) / Math.min(l, 1 - l);
  return [Math.round(color.h), Math.round(s * 100), Math.round(l * 100)] as const;
}

export type ColorFormat = "hex" | "rgb" | "hsl";

export function formatColor(color: Hsva, format: ColorFormat) {
  if (format === "rgb") return hsvaToRgb(color).join(" ");
  if (format === "hsl") return hsvaToHsl(color).join(" ");
  return rgbToHex(hsvaToRgb(color));
}

export function parseColorInput(raw: string, format: ColorFormat, alpha: number): Hsva | null {
  if (format === "hex") return hexToHsva(raw, alpha);
  const parts = raw.trim().split(/[\s,]+/).map((part) => Number(part.replace(",", ".")));
  if (parts.length < 3 || parts.some((part) => !Number.isFinite(part))) return null;
  if (format === "rgb") {
    return hexToHsva(
      rgbToHex(parts.slice(0, 3).map((part) => Math.round(Math.min(255, Math.max(0, part)))) as [number, number, number]),
      alpha,
    );
  }
  const hue = ((parts[0] % 360) + 360) % 360;
  const sat = Math.min(1, Math.max(0, parts[1] / 100));
  const light = Math.min(1, Math.max(0, parts[2] / 100));
  const chroma = sat * Math.min(light, 1 - light);
  const channel = (index: number) => {
    const k = (index + hue / 30) % 12;
    return light - chroma * Math.max(Math.min(k - 3, 9 - k, 1), -1);
  };
  return hexToHsva(rgbToHex([0, 8, 4].map((index) => Math.round(channel(index) * 255)) as [number, number, number]), alpha);
}

function springSeries(stiffness: number, damping: number, mass: number) {
  const config = { stiffness, damping, mass };
  const settleMs = springSettleMs(config);
  const span = Math.max(settleMs / 1000, 0.35) * 1.2;
  const steps = 180;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const t = (span * i) / steps;
    return { t, x: springValue(config, t) };
  });
  return { points, settleMs };
}

/** Page-shaped plot. t is its height, 0…1 is its width. */
type ScreenFrame = {
  x: number;
  y: number;
  w: number;
  h: number;
  screenW: number;
  screenH: number;
};

function layoutScreen(width: number, aspect: number): ScreenFrame {
  const screenW = width;
  const screenH = width / aspect;
  const padY = 14;
  const span = AXIS_X1 - AXIS_X0;
  const w = screenW * span;
  return {
    x: -((0 - AXIS_X0) / span) * w,
    y: padY,
    w,
    h: Math.max(1, screenH - padY * 2),
    screenW,
    screenH,
  };
}

function useViewportAspect() {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("resize", onChange);
      return () => window.removeEventListener("resize", onChange);
    },
    () => Math.max(0.45, Math.min(2.6, window.innerWidth / Math.max(1, window.innerHeight))),
    () => 16 / 9,
  );
}

function plotPoint(point: Point, frame?: ScreenFrame) {
  if (frame) {
    const span = AXIS_X1 - AXIS_X0;
    return {
      x: frame.x + ((point.y - AXIS_X0) / span) * frame.w,
      y: frame.y + point.x * frame.h,
    };
  }
  return { x: 8 + point.x * 224, y: 8 + point.y * 144 };
}

function PlotGrid({
  x,
  y,
  width,
  height,
  turned = false,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  turned?: boolean;
}) {
  return (
    <g stroke={SILVER} opacity="0.5">
      {[0.25, 0.5, 0.75].map((step) => (
        <g key={step} strokeWidth="0.5">
          <line x1={x + width * step} x2={x + width * step} y1={y} y2={y + height} />
          <line x1={x} x2={x + width} y1={y + height * step} y2={y + height * step} />
        </g>
      ))}
      <line
        x1={turned ? x + width : x}
        y1={turned ? y : y + height}
        x2={turned ? x : x + width}
        y2={turned ? y + height : y}
        strokeWidth="0.75"
        strokeDasharray="4 4"
      />
      <rect x={x} y={y} width={width} height={height} fill="none" strokeWidth="0.75" />
    </g>
  );
}

function axisPts(points: Point[]): AxisPoint[] {
  return points.map((point) => [point.x, point.y]);
}

function axisCurvePath(points: Point[], handles: AxisHandle[], smooth: boolean, frame?: ScreenFrame) {
  const samples = sampleAxisPath(axisPts(points), handles, 64, smooth ? 0 : 1);
  return samples
    .map((sample, index) => {
      const at = plotPoint({ x: sample.t, y: sample.x }, frame);
      return `${index === 0 ? "M" : "L"}${at.x} ${at.y}`;
    })
    .join(" ");
}

function axisArms(points: Point[], handles: AxisHandle[], index: number, frame?: ScreenFrame) {
  const pts = axisPts(points);
  const hs = ensureAxisHandles(pts, handles);
  if (isCornerHandle(hs[index])) return { inn: null, out: null };
  const out = index < pts.length - 1 ? segmentControls(pts, hs, index)[0] : null;
  const inn = index > 0 ? segmentControls(pts, hs, index - 1)[1] : null;
  return {
    out: out ? plotPoint({ x: out[0], y: out[1] }, frame) : null,
    inn: inn ? plotPoint({ x: inn[0], y: inn[1] }, frame) : null,
  };
}

/** Each whisker keeps its own offset. A 2-tuple handle is mirrored, so split it into the two sides currently on screen. */
function splitWhiskers(points: Point[], handles: AxisHandle[], index: number, frame?: ScreenFrame) {
  const pts = axisPts(points);
  const knot = pts[index] ?? [0, 0];
  const arms = axisArms(points, handles, index, frame);
  const fromPlot = (arm: { x: number; y: number } | null, sign: 1 | -1): [number, number] => {
    if (!arm) return [0.08, 0];
    const span = AXIS_X1 - AXIS_X0;
    const t = frame ? (arm.y - frame.y) / frame.h : (arm.x - 8) / 224;
    const value = frame
      ? AXIS_X0 + ((arm.x - frame.x) / frame.w) * span
      : (arm.y - 8) / 144;
    return [Math.round((t - knot[0]) * sign * 200) / 200, Math.round((value - knot[1]) * sign * 200) / 200];
  };
  return { out: fromPlot(arms.out, 1), inn: fromPlot(arms.inn, -1) };
}


const VOID = "var(--color-black)";
const SILVER = "var(--color-white)";
/** Picture of the speed curve. Not a chrome role, so it stays off the class list. */
const NO_MOTION_TARGETS: readonly string[] = [];
const MOTION_MODES = ["easing", "physics"] as const;
const SPEED = "rgb(232 162 60)";
const PLOT_BOX = 240;
const FRAME_STRIP = 14;
const FRAME_TICK = 2;
/** Same gap from the graph frame down to the ticks, and from the ticks down to the play row. */
const FRAME_GAP = 10;
const SPRING_H = 168;

export function ColorPicker({
  color,
  onChange,
  format,
  onFormat,
  target,
  targets,
  onTarget,
}: {
  color: Hsva;
  onChange: (next: Hsva) => void;
  format: ColorFormat;
  onFormat: (next: ColorFormat) => void;
  target: string;
  targets: readonly string[];
  onTarget: (label: string) => void;
}) {
  const locale = useContext(PanelLocale);
  const hue = `hsl(${color.h} 100% 50%)`;
  const [picking, setPicking] = useState(false);
  const padKnob = useRef<HTMLSpanElement>(null);
  const hueKnob = useRef<HTMLSpanElement>(null);
  const alphaKnob = useRef<HTMLSpanElement>(null);

  function placeBar(node: HTMLSpanElement | null, ratio: number) {
    if (node) node.style.left = `calc(2px + (100% - 8px) * ${ratio})`;
  }

  function drag(event: ReactPointerEvent<HTMLDivElement>, apply: (x: number, y: number, rect: DOMRect) => void) {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    const el = event.currentTarget;
    const run = (clientX: number, clientY: number) => apply(clientX, clientY, el.getBoundingClientRect());
    run(event.clientX, event.clientY);
    bindPointerDrag(event.pointerId, {
      onMove(ev) {
        run(ev.clientX, ev.clientY);
      },
      onEnd() {},
    });
  }

  return (
    <>
      <TargetPick
        label={tr(locale, "Элемент", "Element")}
        value={target}
        options={targets}
        onChange={onTarget}
      />
      <section className="w-full overflow-hidden rounded-lg bg-black text-[14px] leading-none text-white">
      <div
        data-color-drag=""
        data-truecolor=""
        className="relative h-[140px] cursor-crosshair touch-none"
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hue})` }}
        onPointerDown={(event) =>
          drag(event, (x, y, rect) => {
            const inset = 8;
            const s = Math.min(1, Math.max(0, (x - rect.left - inset) / (rect.width - inset * 2)));
            const v = Math.min(1, Math.max(0, 1 - (y - rect.top - inset) / (rect.height - inset * 2)));
            const knob = padKnob.current;
            if (knob) {
              knob.style.left = `calc(8px + ${s} * (100% - 16px))`;
              knob.style.top = `calc(8px + ${1 - v} * (100% - 16px))`;
            }
            onChange({ ...color, s, v });
          })
        }
      >
        <span
          ref={padKnob}
          className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black bg-white"
          style={{
            left: `calc(8px + ${color.s} * (100% - 16px))`,
            top: `calc(8px + ${1 - color.v} * (100% - 16px))`,
          }}
        />
      </div>
      <div className="p-1">
        <div
          data-color-drag=""
          data-truecolor=""
          className="relative h-6 cursor-ew-resize touch-none overflow-hidden rounded"
          style={{ background: `linear-gradient(to right, ${Array.from({ length: 25 }, (_, index) => `hsl(${index * 15} 100% 50%)`).join(",")})` }}
          onPointerDown={(event) =>
            drag(event, (x, _y, rect) => {
              const travel = Math.max(rect.width - 8, 1);
              const ratio = Math.min(1, Math.max(0, (x - rect.left - 4) / travel));
              placeBar(hueKnob.current, ratio);
              onChange({ ...color, h: ratio * 360 });
            })
          }
        >
          <span ref={hueKnob} className="absolute top-[3px] h-[18px] w-1 rounded-[1px] bg-black" style={{ left: `calc(2px + (100% - 8px) * ${color.h / 360})` }} />
        </div>
      </div>
      <div className="p-1">
        <div
          data-color-drag=""
          data-truecolor=""
          className="relative h-6 cursor-ew-resize touch-none overflow-hidden rounded"
          style={{
            background: `linear-gradient(to right, hsl(${color.h} 100% 50% / 0), hsl(${color.h} 100% 50%))`,
          }}
          onPointerDown={(event) =>
            drag(event, (x, _y, rect) => {
              const travel = Math.max(rect.width - 8, 1);
              const ratio = Math.min(1, Math.max(0, (x - rect.left - 4) / travel));
              placeBar(alphaKnob.current, ratio);
              onChange({ ...color, a: ratio });
            })
          }
        >
          <span ref={alphaKnob} className="absolute top-[3px] h-[18px] w-1 rounded-[1px] bg-black" style={{ left: `calc(2px + (100% - 8px) * ${color.a})` }} />
        </div>
      </div>
      <div className="p-1">
        <Segment
          equal
          value={format}
          onChange={onFormat}
          options={(["hex", "rgb", "hsl"] as const).map((id) => ({ id, label: id.toUpperCase() }))}
        />
      </div>
      <div className="flex h-8 items-center justify-between px-1">
        <span>{tr(locale, "Цвет", "Colour")}</span>
        <span className="flex items-center gap-1">
          <ValueField
            value={formatColor(color, format)}
            onCommit={(raw) => {
              const next = parseColorInput(raw, format, color.a);
              if (next) onChange(next);
            }}
          />
          <button
            type="button"
            aria-label={tr(locale, "Пипетка", "Eyedropper")}
            aria-pressed={picking}
            onClick={() => {
              const Ctor = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
              if (!Ctor) return;
              setPicking(true);
              void new Ctor()
                .open()
                .then((result) => {
                  const next = hexToHsva(result.sRGBHex, color.a);
                  if (next) onChange(next);
                })
                .catch(() => undefined)
                .finally(() => setPicking(false));
            }}
            className={`flex size-6 items-center justify-center rounded transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${picking ? "bg-white text-black" : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"}`}
          >
            <PanelIcon name="pipette" className="size-5" />
          </button>
        </span>
      </div>
      <div className="flex h-8 items-center justify-between px-1">
        <span>{tr(locale, "Непрозрачность", "Opacity")}</span>
        <ValueField
          value={String(Math.round(color.a * 100))}
          current={color.a * 100}
          min={0}
          max={100}
          unit="%"
          onCommit={(raw) => {
            const parsed = Number(raw);
            if (!Number.isFinite(parsed)) return;
            onChange({ ...color, a: Math.min(100, Math.max(0, parsed)) / 100 });
          }}
        />
      </div>
    </section>
    </>
  );
}

function previewChip(on: boolean) {
  const face = on
    ? "bg-white text-black"
    : "text-white fine-hover:hover:bg-white fine-hover:hover:text-black";
  return `flex h-6 items-center rounded border border-white px-1.5 text-[14px] leading-4 transition-[color,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${face}`;
}

export function CoordChip({ value, onCommit }: { value: number; onCommit: (next: number) => void }) {
  const [editing, setEditing] = useState(false);
  return (
    <span
      className={`group/chip flex h-6 min-w-0 items-center justify-center rounded inset-ring inset-ring-white transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${editing ? "bg-white" : "fine-hover:hover:bg-white"}`}
    >
      <ValueField
        block
        onEditingChange={setEditing}
        value={trimNum(value)}
        current={value}
        min={-2}
        max={2}
        step={0.01}
        onCommit={(next) => {
          const parsed = Number(next);
          if (Number.isFinite(parsed)) onCommit(parsed);
        }}
      />
    </span>
  );
}

export function MotionWindow({
  type,
  onType,
  curve,
  onCurve,
  spring,
  onSpring,
  target,
  targets = NO_MOTION_TARGETS,
  onTarget,
  modes = MOTION_MODES,
  bare = false,
}: {
  type: "easing" | "physics";
  onType: (next: "easing" | "physics") => void;
  curve: [number, number, number, number];
  onCurve: (next: [number, number, number, number]) => void;
  spring: { stiffness: number; damping: number; mass: number };
  onSpring: (next: { stiffness: number; damping: number; mass: number }) => void;
  /** Current curve or spring, shown as a dropdown above the plot. */
  target?: string;
  targets?: readonly string[];
  onTarget?: (label: string) => void;
  /** Which halves of the window exist. One mode hides the Кривая | Пружина segment. */
  modes?: readonly ("easing" | "physics")[];
  /** Parent already draws the white window. */
  bare?: boolean;
}) {
  const locale = useContext(PanelLocale);
  const reduce = usePrefersReducedMotion();
  const [menu, setMenu] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const [showSpeed, setShowSpeed] = useState(false);
  const [time, setTime] = useState(0);
  const timeRef = useRef(0);
  const loopRef = useRef(false);
  loopRef.current = loop;
  const [springMenu, setSpringMenu] = useState(false);
  const [coordsCopied, setCoordsCopied] = useState(false);
  const easeAnchor = useRef<HTMLDivElement>(null);
  const springAnchor = useRef<HTMLDivElement>(null);
  const curveRef = useRef(curve);
  curveRef.current = curve;
  const curvePathRef = useRef<SVGPathElement>(null);
  const curveLineRef = useRef<(SVGLineElement | null)[]>([null, null]);

  const durationRef = useRef(EASING_PREVIEW_MS);

  useEffect(() => {
    if (!playing || reduce) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      let next = timeRef.current + dt / durationRef.current;
      if (next >= 1) {
        if (loopRef.current) next %= 1;
        else {
          timeRef.current = 1;
          setTime(1);
          setPlaying(false);
          return;
        }
      }
      timeRef.current = next;
      setTime(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, type, reduce]);

  function togglePlay() {
    if (reduce) {
      const next = timeRef.current >= 0.999 ? 0 : 1;
      timeRef.current = next;
      setTime(next);
      return;
    }
    if (playing) {
      setPlaying(false);
      return;
    }
    if (timeRef.current >= 0.999) {
      timeRef.current = 0;
      setTime(0);
    }
    setPlaying(true);
  }
  const presetId = matchEasingPreset({ x1: curve[0], y1: curve[1], x2: curve[2], y2: curve[3] });
  const presetLabel = EASING_PRESET_LABELS[presetId as keyof typeof EASING_PRESET_LABELS] ?? EASING_PRESET_LABELS.custom;
  const presetGroups = PRESET_GROUPS.map((group) => group.map((item) => item.label));
  const series = springSeries(spring.stiffness, spring.damping, spring.mass);
  const springSpan = Math.max(series.settleMs / 1000, 0.35) * 1.2;
  durationRef.current = type === "physics" ? springSpan * 1000 : EASING_PREVIEW_MS;
  const springConfig = { stiffness: spring.stiffness, damping: spring.damping, mass: spring.mass };
  const springPlotX = (unit: number) => 8 + unit * 224;
  const springPlotY = (value: number) => ((104 - value * 84) * SPRING_H) / 120;
  const springNow = springValue(springConfig, time * springSpan);
  const springX = springPlotX(time);
  const springY = springPlotY(springNow);
  const springFrames = Array.from({ length: EASING_PREVIEW_FRAMES }, (_, index) =>
    springValue(springConfig, (springSpan * index) / (EASING_PREVIEW_FRAMES - 1)),
  );
  const springSpeedSteps = 32;
  const springSpeeds = Array.from({ length: springSpeedSteps + 1 }, (_, index) => {
    const at = (springSpan * index) / springSpeedSteps;
    const step = 0.001;
    const ahead = springValue(springConfig, at + step);
    const behind = springValue(springConfig, Math.max(0, at - step));
    return (ahead - behind) / (at < step ? step : at + step - Math.max(0, at - step));
  });
  const springPeak = Math.max(...springSpeeds.map((value) => Math.abs(value)), 1e-4);
  const springSpeedLine = springSpeeds
    .map((value, index) => `${index === 0 ? "M" : "L"}${springPlotX(index / springSpeedSteps)} ${springPlotY(value / springPeak)}`)
    .join(" ");
  const springSpeedFill = `${springSpeedLine} L ${springPlotX(1)} ${springPlotY(0)} L ${springPlotX(0)} ${springPlotY(0)} Z`;
  const springPath = series.points
    .map((point, index) => `${index === 0 ? "M" : "L"}${springPlotX(point.t / springSpan)} ${springPlotY(point.x)}`)
    .join(" ");
  const types = (
    [
      ["easing", tr(locale, "Кривая", "Easing")],
      ["physics", tr(locale, "Пружина", "Physics")],
    ] as const
  ).filter(([id]) => modes.includes(id));

  const springHit = matchSpringPreset(spring);
  const springPreset = SPRING_PRESET_GROUPS.flatMap((group) => group.presets).find((preset) => preset.id === springHit);
  const springLabel = springPreset
    ? locale === "en"
      ? springPreset.en
      : springPreset.ru
    : "Custom";
  const springGroups = SPRING_PRESET_GROUPS.map((group) =>
    group.presets.map((preset) => (locale === "en" ? preset.en : preset.ru)),
  );

  function choose(label: string) {
    const next = PRESET_GROUPS.flat().find((item) => item.label === label);
    if (next) onCurve(next.curve);
    setMenu(false);
  }

  function chooseSpring(label: string) {
    const preset = SPRING_PRESET_GROUPS.flatMap((group) => group.presets).find(
      (item) => (locale === "en" ? item.en : item.ru) === label,
    );
    if (preset) onSpring({ stiffness: preset.stiffness, damping: preset.damping, mass: preset.mass });
    setSpringMenu(false);
  }

  const { yMax, ySpan } = curveScale(curve[1], curve[3]);
  const plotPad = 8;
  const plotSpan = 224;
  const plotX = (t: number) => plotPad + t * plotSpan;
  const plotY = (v: number) => plotPad + ((yMax - v) / ySpan) * plotSpan;
  const start = { x: plotX(0), y: plotY(0) };
  const end = { x: plotX(1), y: plotY(1) };
  const p1 = { x: plotX(curve[0]), y: plotY(curve[1]) };
  const p2 = { x: plotX(curve[2]), y: plotY(curve[3]) };
  const bezier = `M ${start.x} ${start.y} C ${p1.x} ${p1.y} ${p2.x} ${p2.y} ${end.x} ${end.y}`;
  const bezierCurve = { x1: curve[0], y1: curve[1], x2: curve[2], y2: curve[3] };
  const eased = sampleCubicBezier(bezierCurve, time);
  const frames = easingFrameValues(bezierCurve);
  const speedSteps = 32;
  const speedSamples = Array.from({ length: speedSteps + 1 }, (_, index) =>
    cubicBezierSpeed(bezierCurve, index / speedSteps),
  );
  const speedPeak = Math.max(...speedSamples.map((value) => Math.abs(value)), 1e-4);
  const speedLine = speedSamples
    .map((value, index) => `${index === 0 ? "M" : "L"}${plotX(index / speedSteps)} ${plotY(value / speedPeak)}`)
    .join(" ");
  const speedFill = `${speedLine} L ${plotX(1)} ${plotY(0)} L ${plotX(0)} ${plotY(0)} Z`;
  const springFrameBottom = (112 * SPRING_H) / 120;
  const curveFrameBottom = Math.max(plotY(0), plotPad + plotSpan - (FRAME_GAP - FRAME_TICK * 2));
  const stripUnder = (frameBottom: number) => {
    const top = frameBottom + FRAME_GAP - FRAME_TICK;
    return { top, mid: top + FRAME_STRIP / 2, height: top + FRAME_STRIP + FRAME_GAP - FRAME_TICK };
  };
  const curveStrip = stripUnder(curveFrameBottom);
  const springStrip = stripUnder(springFrameBottom);

  function dragHandle(which: 0 | 1) {
    return (event: ReactPointerEvent<SVGCircleElement>) => {
      if (event.button !== 0) return;
      const svg = event.currentTarget.ownerSVGElement;
      if (!svg) return;
      event.preventDefault();
      event.stopPropagation();
      const localPoint = (clientX: number, clientY: number) => {
        const ctm = svg.getScreenCTM();
        if (!ctm) return { x: 0, y: 0 };
        const point = svg.createSVGPoint();
        point.x = clientX;
        point.y = clientY;
        return point.matrixTransform(ctm.inverse());
      };
      const paint = (next: Curve) => {
        const scale = curveScale(next[1], next[3]);
        const atX = (t: number) => plotPad + t * plotSpan;
        const atY = (v: number) => plotPad + ((scale.yMax - v) / scale.ySpan) * plotSpan;
        const put = (selector: string, attrs: Record<string, number>) => {
          const node = svg.querySelector(selector);
          if (!node) return;
          for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
        };
        for (const step of [0.25, 0.5, 0.75]) {
          put(`[data-curve-x="${step}"]`, { x1: atX(step), x2: atX(step), y1: atY(0), y2: atY(1) });
          put(`[data-curve-y="${step}"]`, { x1: atX(0), x2: atX(1), y1: atY(step), y2: atY(step) });
        }
        put("[data-curve-box]", {
          x: atX(0),
          y: atY(1),
          width: atX(1) - atX(0),
          height: atY(0) - atY(1),
        });
        put("[data-curve-diag]", { x1: atX(0), y1: atY(0), x2: atX(1), y2: atY(1) });
        put("[data-curve-end='0']", { cx: atX(0), cy: atY(0) });
        put("[data-curve-end='1']", { cx: atX(1), cy: atY(1) });
        put("[data-curve-handle='0']", { cx: atX(next[0]), cy: atY(next[1]) });
        put("[data-curve-handle='1']", { cx: atX(next[2]), cy: atY(next[3]) });
        const line0 = curveLineRef.current[0];
        const line1 = curveLineRef.current[1];
        if (line0) {
          line0.setAttribute("x1", String(atX(0)));
          line0.setAttribute("y1", String(atY(0)));
          line0.setAttribute("x2", String(atX(next[0])));
          line0.setAttribute("y2", String(atY(next[1])));
        }
        if (line1) {
          line1.setAttribute("x1", String(atX(1)));
          line1.setAttribute("y1", String(atY(1)));
          line1.setAttribute("x2", String(atX(next[2])));
          line1.setAttribute("y2", String(atY(next[3])));
        }
        curvePathRef.current?.setAttribute(
          "d",
          `M ${atX(0)} ${atY(0)} C ${atX(next[0])} ${atY(next[1])} ${atX(next[2])} ${atY(next[3])} ${atX(1)} ${atY(1)}`,
        );
      };
      const apply = (ev: PointerEvent) => {
        const local = localPoint(ev.clientX, ev.clientY);
        const py = (local.y - plotPad) / plotSpan;
        const other = which === 0 ? curveRef.current[3] : curveRef.current[1];
        const t = Math.min(1, Math.max(0, (local.x - plotPad) / plotSpan));
        const v = Math.round(curveValueAt(py, other) * 1000) / 1000;
        const next = [...curveRef.current] as Curve;
        next[which * 2] = t;
        next[which * 2 + 1] = v;
        paint(next);
        onCurve(next);
      };
      apply(event.nativeEvent);
      bindPointerDrag(event.pointerId, {
        onMove: apply,
        onEnd() {},
      });
    };
  }

  return (
    <section
      data-chrome=""
      className={
        bare
          ? "flex w-full flex-col gap-1.5 p-2 text-black"
          : "flex w-[296px] shrink-0 flex-col gap-1.5 rounded-2xl bg-white p-2 text-black"
      }
    >
      <header className="flex h-4 items-center px-1">
        <span className="flex min-w-0 items-center gap-1">
          <PanelIcon name="spline" className="size-5" />
          <span className="text-[14px] leading-4">{tr(locale, "Движение", "Motion")}</span>
        </span>
      </header>
      {target && onTarget && targets.length > 0 ? (
        <TargetPick label={tr(locale, "Элемент", "Element")} value={target} options={targets} onChange={onTarget} />
      ) : null}
      <div className="overflow-hidden rounded-lg bg-black">
        {types.length > 1 ? (
          <div className="px-1 pt-1">
            <Segment
              equal
              value={type}
              onChange={onType}
              options={types.map(([id, label]) => ({ id, label }))}
            />
          </div>
        ) : null}
        <svg data-plot="" viewBox={`0 0 ${PLOT_BOX} ${type === "physics" ? springStrip.height : curveStrip.height}`} className="block w-full touch-none">
          {type === "physics" ? (
            <PlotGrid x={8} y={(8 * SPRING_H) / 120} width={224} height={(104 * SPRING_H) / 120} />
          ) : (
            <g stroke={SILVER} opacity="0.5">
              {[0.25, 0.5, 0.75].map((step) => (
                <g key={step} strokeWidth="0.5">
                  <line data-curve-x={step} x1={plotX(step)} x2={plotX(step)} y1={plotY(0)} y2={plotY(1)} />
                  <line data-curve-y={step} x1={plotX(0)} x2={plotX(1)} y1={plotY(step)} y2={plotY(step)} />
                </g>
              ))}
              <rect
                data-curve-box=""
                x={plotX(0)}
                y={plotY(1)}
                width={plotX(1) - plotX(0)}
                height={plotY(0) - plotY(1)}
                fill="none"
                strokeWidth="0.75"
              />
              <line data-curve-diag="" x1={plotX(0)} y1={plotY(0)} x2={plotX(1)} y2={plotY(1)} strokeWidth="0.75" strokeDasharray="4 4" />
            </g>
          )}
          {type === "physics" ? (
            <>
              {showSpeed ? (
                <g pointerEvents="none">
                  <path d={springSpeedFill} fill={SPEED} opacity="0.18" />
                  <path d={springSpeedLine} fill="none" stroke={SPEED} strokeWidth="1.5" />
                </g>
              ) : null}
              <line x1="8" x2="232" y1={springPlotY(1)} y2={springPlotY(1)} stroke={SILVER} strokeDasharray="2 3" strokeOpacity="0.5" />
              <path d={springPath} fill="none" stroke={SILVER} strokeWidth="1.5" />
              <circle cx={springX} cy={springY} r="4" fill={SILVER} pointerEvents="none" />
              <g pointerEvents="none" stroke={SILVER} strokeWidth="1">
                {springFrames.map((value, index) => (
                  <line key={index} x1={springPlotX(value)} x2={springPlotX(value)} y1={springStrip.top + FRAME_TICK} y2={springStrip.top + FRAME_STRIP - FRAME_TICK} />
                ))}
                <circle cx={springPlotX(springNow)} cy={springStrip.mid} r="3" fill={SILVER} stroke="none" />
              </g>
            </>
          ) : (
            <>
              {showSpeed ? (
                <g pointerEvents="none">
                  <path d={speedFill} fill={SPEED} opacity="0.18" />
                  <path d={speedLine} fill="none" stroke={SPEED} strokeWidth="1.5" />
                </g>
              ) : null}
              <path ref={curvePathRef} d={bezier} fill="none" stroke={SILVER} strokeWidth="1.5" />
              <line ref={(node) => { curveLineRef.current[0] = node; }} x1={start.x} y1={start.y} x2={p1.x} y2={p1.y} stroke={SILVER} strokeOpacity="0.5" />
              <line ref={(node) => { curveLineRef.current[1] = node; }} x1={end.x} y1={end.y} x2={p2.x} y2={p2.y} stroke={SILVER} strokeOpacity="0.5" />
              <g pointerEvents="none">
                <line x1={plotX(time)} x2={plotX(time)} y1={plotY(0)} y2={plotY(1)} stroke={SILVER} strokeOpacity="0.85" />
                <circle cx={plotX(time)} cy={plotY(eased)} r="4" fill={SILVER} />
              </g>
              <circle data-curve-end="0" cx={start.x} cy={start.y} r="3" fill={VOID} stroke={SILVER} strokeWidth="1.5" />
              <circle data-curve-end="1" cx={end.x} cy={end.y} r="3" fill={VOID} stroke={SILVER} strokeWidth="1.5" />
              {([0, 1] as const).map((which) => {
                const point = which === 0 ? p1 : p2;
                return (
                  <circle
                    key={which}
                    data-curve-handle={which}
                    cx={point.x}
                    cy={point.y}
                    r="5"
                    fill={VOID}
                    stroke={SILVER}
                    strokeWidth="1.5"
                    className="cursor-grab"
                    onPointerDown={dragHandle(which)}
                  />
                );
              })}
              <g pointerEvents="none" stroke={SILVER} strokeWidth="1">
                {frames.map((value, index) => (
                  <line key={index} x1={plotX(value)} x2={plotX(value)} y1={curveStrip.top + FRAME_TICK} y2={curveStrip.top + FRAME_STRIP - FRAME_TICK} />
                ))}
                <circle cx={plotX(eased)} cy={curveStrip.mid} r="3" fill={SILVER} stroke="none" />
              </g>
            </>
          )}
        </svg>
        {type === "easing" || type === "physics" ? (
          <div className="flex items-center gap-1 px-1 pb-1">
            <button
              type="button"
              aria-label={playing ? tr(locale, "Пауза", "Pause") : tr(locale, "Воспроизвести", "Play")}
              aria-pressed={playing}
              onClick={togglePlay}
              className="flex size-6 shrink-0 items-center justify-center rounded text-white inset-ring inset-ring-white transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:bg-white fine-hover:hover:text-black motion-reduce:transition-none"
            >
              <PanelIcon name={playing ? "pause" : "play"} className="size-4" />
            </button>
            <button type="button" aria-pressed={loop} onClick={() => setLoop((on) => !on)} className={previewChip(loop)}>
              {tr(locale, "Зациклить", "Loop")}
            </button>
            <button
              type="button"
              aria-pressed={showSpeed}
              onClick={() => setShowSpeed((on) => !on)}
              className={previewChip(showSpeed)}
            >
              {tr(locale, "Скорость", "Speed")}
            </button>
          </div>
        ) : null}
        {type === "easing" ? (
          <Row bind="card" layout="stack">
            <span className="flex h-8 w-full items-center justify-between">
              <span className={rowLabel}>{tr(locale, "Координаты", "Coords")}</span>
              <button
                type="button"
                aria-label={locale === "en" ? "Copy coordinates" : "Копировать координаты"}
                onClick={() => {
                  const text = formatBezierInput({ x1: curve[0], y1: curve[1], x2: curve[2], y2: curve[3] });
                  void navigator.clipboard.writeText(text);
                  setCoordsCopied(true);
                  window.setTimeout(() => setCoordsCopied(false), COPY_DONE_MS);
                }}
                className="flex size-6 items-center justify-center rounded text-white transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"
              >
                <PanelIcon name={coordsCopied ? "check" : "file"} className="size-5" />
              </button>
            </span>
            <span className="grid h-6 w-full grid-cols-4 gap-1 pt-1">
              {curve.map((value, index) => (
                <CoordChip
                  key={index}
                  value={value}
                  onCommit={(next) => {
                    const copy = [...curve] as [number, number, number, number];
                    copy[index] = next;
                    onCurve(copy);
                  }}
                />
              ))}
            </span>
          </Row>
        ) : null}
        {type === "physics" ? (
          <>
            {(
              [
                [tr(locale, "Жёсткость", "Stiffness"), "stiffness", 1, 1000, 1],
                [tr(locale, "Затухание", "Damping"), "damping", 0, 100, 0.5],
                [tr(locale, "Масса", "Mass"), "mass", 0.1, 10, 0.1],
              ] as const
            ).map(([label, key, low, high, step]) => (
              <Row key={key} bind="card">
                <span className={rowLabel}>{label}</span>
                <ValueField
                  value={trimNum(spring[key])}
                  current={spring[key]}
                  min={low}
                  max={high}
                  step={step}
                  onCommit={(next) => {
                    const parsed = Number(next);
                    if (Number.isFinite(parsed)) onSpring({ ...spring, [key]: parsed });
                  }}
                />
              </Row>
            ))}
            <Row bind="card">
              <span className={rowLabel}>{tr(locale, "Длительность", "Duration")}</span>
              <span className="text-white/50">{series.settleMs} ms</span>
            </Row>
            <div ref={springAnchor} tabIndex={-1} onClick={() => setSpringMenu((open) => !open)} className={rowMenuClass}>
              <Row bind="card">
                <span className={rowLabel}>{tr(locale, "Пресет", "Preset")}</span>
                <span className="flex items-center gap-1">
                  {springLabel}
                  <PanelIcon name="chevrons-up-down" className="size-5" />
                </span>
              </Row>
              <FloatingMenu open={springMenu} anchor={springAnchor} onClose={() => setSpringMenu(false)}>
                <Menu groups={springGroups} value={springLabel} onChange={chooseSpring} />
              </FloatingMenu>
            </div>
          </>
        ) : null}
        {type !== "physics" ? (
          <div ref={easeAnchor} tabIndex={-1} onClick={() => setMenu((open) => !open)} className={rowMenuClass}>
            <Row bind="card">
              <span className={rowLabel}>{tr(locale, "Кривая", "Ease")}</span>
              <span className="flex items-center gap-1">
                {presetLabel}
                <PanelIcon name="chevrons-up-down" className="size-5" />
              </span>
            </Row>
            <FloatingMenu open={menu} anchor={easeAnchor} onClose={() => setMenu(false)}>
              <Menu
                mark={(option) => (
                  <PresetCurveIcon
                    id={PRESET_GROUPS.flat().find((item) => item.label === option)?.id ?? "custom"}
                    strokeWidth={1.37}
                  />
                )}
                groups={presetGroups}
                value={presetLabel}
                onChange={choose}
              />
            </FloatingMenu>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function AxisWindow({
  points,
  onPoints,
  handles,
  onHandles,
  selected,
  onSelect,
  style,
  onStyle,
  target,
  targets = NO_MOTION_TARGETS,
  onTarget,
  /** Page axes travel downward. The plot turns so that path is vertical. */
  turned = false,
}: {
  points: Point[];
  onPoints: (next: Point[]) => void;
  handles: AxisHandle[];
  onHandles: (next: AxisHandle[]) => void;
  selected: number;
  onSelect: (index: number) => void;
  style: "corner" | "smooth";
  onStyle: (next: "corner" | "smooth") => void;
  /** Current axis, shown as a dropdown above the plot. */
  target?: string;
  targets?: readonly string[];
  onTarget?: (label: string) => void;
  turned?: boolean;
}) {
  const locale = useContext(PanelLocale);
  const aspect = useViewportAspect();
  const frame = turned ? layoutScreen(240, aspect) : undefined;
  const pointsRef = useRef(points);
  const selectedRef = useRef(selected);
  pointsRef.current = points;
  selectedRef.current = selected;

  function setPointCount(next: number) {
    let list = pointsRef.current.map((point) => ({ ...point }));
    let selectedIndex = selectedRef.current;
    while (list.length < next && list.length < 12) {
      let gap = 0;
      let index = 0;
      for (let i = 0; i < list.length - 1; i += 1) {
        const size = list[i + 1].x - list[i].x;
        if (size > gap) {
          gap = size;
          index = i;
        }
      }
      list.splice(index + 1, 0, {
        x: (list[index].x + list[index + 1].x) / 2,
        y: (list[index].y + list[index + 1].y) / 2,
      });
      selectedIndex = index + 1;
    }
    while (list.length > next && list.length > 2) {
      const index = selectedIndex > 0 && selectedIndex < list.length - 1 ? selectedIndex : 1;
      list = list.filter((_, i) => i !== index);
      selectedIndex = Math.max(0, index - 1);
    }
    pointsRef.current = list;
    selectedRef.current = selectedIndex;
    onPoints(list);
    onSelect(selectedIndex);
  }

  return (
    <section data-chrome="" className="flex w-[296px] shrink-0 flex-col gap-1.5 rounded-2xl bg-white p-2 text-black">
      <header className="flex h-4 items-center px-1">
        <span className="flex min-w-0 items-center gap-1">
          <PanelIcon name="waypoints" className="size-5" />
          <span className="text-[14px] leading-4">{tr(locale, "Ось", "Axis")}</span>
        </span>
      </header>
      {target && onTarget ? (
        <TargetPick label={tr(locale, "Элемент", "Element")} value={target} options={targets} onChange={onTarget} />
      ) : null}
      <div className="overflow-hidden rounded-lg bg-black">
        <svg
          data-plot=""
          viewBox={frame ? `0 0 ${frame.screenW} ${frame.screenH}` : "0 0 240 160"}
          className="block w-full touch-none"
          style={frame ? { aspectRatio: aspect } : undefined}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.stopPropagation();
            const svg = event.currentTarget;
            const rect = svg.getBoundingClientRect();
            const boxW = frame ? frame.screenW : 240;
            const boxH = frame ? frame.screenH : 160;
            const view = (clientX: number, clientY: number) => ({
              x: ((clientX - rect.left) / rect.width) * boxW,
              y: ((clientY - rect.top) / rect.height) * boxH,
            });
            const local = (clientX: number, clientY: number) => {
              const at = view(clientX, clientY);
              if (frame) {
                const span = AXIS_X1 - AXIS_X0;
                return {
                  x: Math.min(1, Math.max(0, (at.y - frame.y) / frame.h)),
                  y: Math.min(
                    AXIS_X1,
                    Math.max(AXIS_X0, AXIS_X0 + ((at.x - frame.x) / frame.w) * span),
                  ),
                };
              }
              return {
                x: Math.min(1, Math.max(0, (at.x - 8) / 224)),
                y: Math.min(1, Math.max(0, (at.y - 8) / 144)),
              };
            };
            const start = view(event.clientX, event.clientY);
            const arms = style === "smooth" ? axisArms(points, handles, selected, frame) : { inn: null, out: null };
            const distTo = (arm: { x: number; y: number } | null) => (arm ? Math.hypot(arm.x - start.x, arm.y - start.y) : Infinity);
            const outDist = distTo(arms.out);
            const inDist = distTo(arms.inn);
            const arm = outDist < 14 && outDist <= inDist ? "out" : inDist < 14 ? "in" : null;
            const hit = local(event.clientX, event.clientY);
            let nearest = selected;
            if (!arm) {
              let best = Infinity;
              points.forEach((point, index) => {
                const dx = point.x - hit.x;
                const dy = point.y - hit.y;
                const dist = dx * dx + dy * dy;
                if (dist < best) {
                  best = dist;
                  nearest = index;
                }
              });
              onSelect(nearest);
            }
            const sides = splitWhiskers(points, handles, selected, frame);
            const paintAxis = (nextPoints: Point[], nextHandles: AxisHandle[], index: number) => {
              const knot = svg.querySelector<SVGCircleElement>(`[data-knot="${index}"]`);
              const at = plotPoint(nextPoints[index] ?? { x: 0, y: 0 }, frame);
              if (knot) {
                knot.setAttribute("cx", String(at.x));
                knot.setAttribute("cy", String(at.y));
              }
              svg.querySelector("[data-axis-path]")?.setAttribute(
                "d",
                axisCurvePath(nextPoints, nextHandles, style === "smooth", frame),
              );
              if (style !== "smooth") return;
              const drawn = axisArms(nextPoints, nextHandles, index, frame);
              for (const [name, armAt] of [["in", drawn.inn], ["out", drawn.out]] as const) {
                const node = svg.querySelector<SVGRectElement>(`[data-arm="${name}"]`);
                const line = svg.querySelector<SVGLineElement>(`[data-arm-line="${name}"]`);
                if (!armAt || !node) continue;
                node.setAttribute("x", String(armAt.x - 3));
                node.setAttribute("y", String(armAt.y - 3));
                node.setAttribute("transform", `rotate(45 ${armAt.x} ${armAt.y})`);
                if (!line) continue;
                line.setAttribute("x1", String(at.x));
                line.setAttribute("y1", String(at.y));
                line.setAttribute("x2", String(armAt.x));
                line.setAttribute("y2", String(armAt.y));
              }
            };
            const move = (ev: PointerEvent) => {
              const place = local(ev.clientX, ev.clientY);
              if (arm) {
                const knot = points[selected];
                if (!knot) return;
                const prev = points[selected - 1];
                const next = points[selected + 1];
                const out = [...sides.out] as [number, number];
                const inn = [...sides.inn] as [number, number];
                if (arm === "out") {
                  const lo = knot.x + 0.04;
                  const hi = (next?.x ?? 1) - 0.04;
                  const x = hi > lo ? Math.min(hi, Math.max(lo, place.x)) : knot.x + 0.04;
                  out[0] = Math.round((x - knot.x) * 200) / 200;
                  out[1] = Math.round((place.y - knot.y) * 200) / 200;
                } else {
                  const lo = (prev?.x ?? 0) + 0.04;
                  const hi = knot.x - 0.04;
                  const x = hi > lo ? Math.min(hi, Math.max(lo, place.x)) : knot.x - 0.04;
                  inn[0] = Math.round((knot.x - x) * 200) / 200;
                  inn[1] = Math.round((knot.y - place.y) * 200) / 200;
                }
                const nextHandles = ensureAxisHandles(axisPts(points), handles);
                nextHandles[selected] = [out[0], out[1], inn[0], inn[1]];
                paintAxis(points, nextHandles, selected);
                onHandles(nextHandles);
                return;
              }
              const moved = moveAxisPoint(axisPts(points), handles, nearest, place.x, place.y);
              const nextPoints = moved.pts.map(([x, y]) => ({ x, y }));
              paintAxis(nextPoints, moved.handles, nearest);
              onPoints(nextPoints);
              onHandles(moved.handles);
            };
            bindPointerDrag(event.pointerId, {
              onMove: move,
              onEnd() {},
            });
          }}
        >
          {frame ? (
            <PlotGrid x={0} y={0} width={frame.screenW} height={frame.screenH} />
          ) : (
            <PlotGrid x={8} y={8} width={224} height={144} />
          )}
          <path data-axis-path="" d={axisCurvePath(points, handles, style === "smooth", frame)} fill="none" stroke={SILVER} strokeWidth="1.5" />
          {style === "smooth" && points[selected] ? (
            <g stroke={SILVER} strokeOpacity="0.5" strokeWidth="1">
              {(() => {
                const at = plotPoint(points[selected], frame);
                const arms = axisArms(points, handles, selected, frame);
                return (
                  <>
                    {arms.inn ? <line data-arm-line="in" x1={at.x} y1={at.y} x2={arms.inn.x} y2={arms.inn.y} /> : null}
                    {arms.out ? <line data-arm-line="out" x1={at.x} y1={at.y} x2={arms.out.x} y2={arms.out.y} /> : null}
                    {[arms.inn, arms.out].map((arm, index) =>
                      arm ? (
                        <rect
                          key={index}
                          data-arm={index === 0 ? "in" : "out"}
                          x={arm.x - 3}
                          y={arm.y - 3}
                          width="6"
                          height="6"
                          fill={SILVER}
                          stroke={VOID}
                          transform={`rotate(45 ${arm.x} ${arm.y})`}
                        />
                      ) : null,
                    )}
                  </>
                );
              })()}
            </g>
          ) : null}
          {points.map((point, index) => {
            const at = plotPoint(point, frame);
            return <circle key={index} data-knot={index} cx={at.x} cy={at.y} r={index === selected ? 4 : 3} fill={VOID} stroke={SILVER} strokeWidth="1.5" />;
          })}
        </svg>
        <Row bind="bars">
          <span className={rowLabel}>{tr(locale, "Точки", "Points")}</span>
          <NumberStepper
            value={points.length}
            min={2}
            max={12}
            label={tr(locale, "Точки", "Points")}
            lessLabel="Меньше"
            moreLabel="Больше"
            onChange={setPointCount}
          />
        </Row>
        <Row bind="bars">
          <span className={rowLabel}>{tr(locale, "Линия", "Line")}</span>
          <Segment
            value={style}
            onChange={onStyle}
            options={[
              { id: "corner", label: tr(locale, "Угловая", "Corner") },
              { id: "smooth", label: tr(locale, "Гладкая", "Smooth") },
            ]}
          />
        </Row>
      </div>
    </section>
  );
}

export function GapChips({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const listRef = useRef<HTMLDivElement>(null);
  const [pulse, setPulse] = useState(0);
  const [pulseAt, setPulseAt] = useState<number | null>(null);
  const blink = (index: number) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setPulseAt(index);
    setPulse((n) => n + 1);
  };
  const blinkRef = useRef(blink);
  blinkRef.current = blink;
  const chips = value
    .split(/[,;\s]+/)
    .map((part) => Number.parseInt(part, 10))
    .filter((part) => Number.isFinite(part));
  const shown = chips.length > 0 ? chips : [8];
  const shownRef = useRef(shown);
  shownRef.current = shown;

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const onWheel = (event: WheelEvent) => {
      const chip = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-chip]");
      if (!chip) return;
      event.preventDefault();
      if (event.deltaY === 0) return;
      const index = Number(chip.dataset.chip);
      const current = shownRef.current;
      const next = current.map((item, itemIndex) =>
        itemIndex === index ? Math.min(32, Math.max(2, item + (event.deltaY < 0 ? 1 : -1))) : item,
      );
      onChange(next.join(", "));
      blinkRef.current(index);
    };
    list.addEventListener("wheel", onWheel, { passive: false });
    return () => list.removeEventListener("wheel", onWheel);
  }, [onChange]);

  return (
    <span ref={listRef} className="ml-auto flex w-full max-w-[108px] flex-wrap justify-end gap-1 py-1">
      {shown.map((item, index) => (
        <button
          key={pulseAt === index ? `${index}-${pulse}` : index}
          type="button"
          data-chip={index}
          onDoubleClick={() => {
            if (shown.length < 2) return;
            onChange(shown.filter((_, itemIndex) => itemIndex !== index).join(", "));
          }}
          className={`flex size-6 shrink-0 items-center justify-center rounded font-mono text-[14px] text-white inset-ring inset-ring-white transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:bg-white fine-hover:hover:text-black motion-reduce:transition-none${pulseAt === index ? " sp-chip-flash" : ""}`}
        >
          {item}
        </button>
      ))}
      <button
        type="button"
        aria-label="Добавить зазор"
        disabled={shown.length >= 6}
        onClick={() => onChange([...shown, shown[shown.length - 1] ?? 8].join(", "))}
        className="group/add relative flex size-6 shrink-0 items-center justify-center rounded text-white transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:bg-white fine-hover:hover:text-black motion-reduce:transition-none"
      >
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute inset-0 size-6 fine-hover:group-hover/add:hidden" fill="none" aria-hidden>
          <rect x="0.5" y="0.5" width="23" height="23" rx="3.5" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2" />
        </svg>
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
          <path fill="currentColor" d="M11.1 5h1.8v6.1H19v1.8h-6.1V19h-1.8v-6.1H5v-1.8h6.1V5Z" />
        </svg>
      </button>
    </span>
  );
}

export const ORIENT_RATIO = { square: 1, portrait: 4 / 3, landscape: 3 / 4 } as const;

