<script lang="ts">
  import { bindPointerDrag, normalizeHex, parseRgb } from "../../core";
  import PanelIcon from "./PanelIcon.svelte";
  import Segment from "./Segment.svelte";
  import ValueField from "./ValueField.svelte";

  export type ColorFormat = "hex" | "rgb";
  type Hsv = { h: number; s: number; v: number };

  interface Props {
    value?: string;
    alpha?: number;
    onChange?: (hex: string, alpha: number) => void;
    format?: ColorFormat;
    onFormatChange?: (next: ColorFormat) => void;
    showAlpha?: boolean;
    showFormat?: boolean;
    showEyedropper?: boolean;
    locale?: "ru" | "en";
  }

  let {
    value = "#FFFFFF",
    alpha = 1,
    onChange,
    format = "hex",
    onFormatChange,
    showAlpha = true,
    showFormat = true,
    showEyedropper = true,
    locale = "ru",
  }: Props = $props();

  function hexToHsv(hex: string): Hsv {
    const rgb = parseRgb(normalizeHex(hex, "#000000"));
    const r = (rgb?.r ?? 0) / 255;
    const g = (rgb?.g ?? 0) / 255;
    const b = (rgb?.b ?? 0) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return { h: h * 360, s: max === 0 ? 0 : d / max, v: max };
  }

  function hsvToHex(hsv: Hsv): string {
    const h = (((hsv.h % 360) + 360) % 360) / 360;
    const s = Math.min(1, Math.max(0, hsv.s));
    const v = Math.min(1, Math.max(0, hsv.v));
    const i = Math.floor(h * 6);
    const f = h * 6 - i;
    const p = v * (1 - s);
    const q = v * (1 - f * s);
    const t = v * (1 - (1 - f) * s);
    const table: readonly (readonly [number, number, number])[] = [
      [v, t, p],
      [q, v, p],
      [p, v, t],
      [p, q, v],
      [t, p, v],
      [v, p, q],
    ];
    const [r, g, b] = table[i % 6] ?? [v, t, p];
    const toByte = (c: number) =>
      Math.round(c * 255)
        .toString(16)
        .padStart(2, "0");
    return `#${toByte(r)}${toByte(g)}${toByte(b)}`.toUpperCase();
  }

  function formatDisplay(hex: string, fmt: ColorFormat): string {
    const clean = normalizeHex(hex, "#000000");
    if (fmt === "rgb") {
      const rgb = parseRgb(clean);
      return rgb ? `${rgb.r} ${rgb.g} ${rgb.b}` : "0 0 0";
    }
    return clean.slice(1);
  }

  function parseInput(raw: string, fmt: ColorFormat): string | null {
    const trimmed = raw.trim();
    if (fmt === "hex") {
      const withHash = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
      const normalized = normalizeHex(withHash, "");
      return normalized || null;
    }
    const parts = trimmed
      .split(/[\s,]+/)
      .map((part) => Number(part.replace(",", ".")));
    if (parts.length < 3 || parts.some((part) => !Number.isFinite(part))) {
      return null;
    }
    const toByte = (n: number) =>
      Math.round(Math.min(255, Math.max(0, n)))
        .toString(16)
        .padStart(2, "0");
    return `#${toByte(parts[0]!)}${toByte(parts[1]!)}${toByte(parts[2]!)}`.toUpperCase();
  }

  const HUE_STOPS = Array.from(
    { length: 25 },
    (_, index) => `hsl(${index * 15} 100% 50%)`,
  ).join(",");

  let hsv = $state<Hsv>({ h: 0, s: 0, v: 1 });
  let currentAlpha = $derived(Math.min(1, Math.max(0, alpha)));
  let activeFormat = $derived<ColorFormat>(format);
  let picking = $state(false);
  let editingText = $state(false);
  let draftText = $state("");
  let cancelText = false;

  const currentHex = $derived(hsvToHex(hsv));
  const hueCss = $derived(`hsl(${hsv.h} 100% 50%)`);
  const formattedText = $derived(formatDisplay(currentHex, activeFormat));
  const shownText = $derived(editingText ? draftText : formattedText);

  const formatOptions = [
    { value: "hex", label: "HEX" },
    { value: "rgb", label: "RGB" },
  ] as const;

  $effect(() => {
    const normalized = normalizeHex(value, "#FFFFFF");
    if (normalized !== hsvToHex(hsv)) {
      hsv = hexToHsv(normalized);
    }
  });

  function t(ru: string, en: string): string {
    return locale === "en" ? en : ru;
  }

  function emitColor(nextHsv: Hsv, nextAlpha: number) {
    hsv = nextHsv;
    currentAlpha = nextAlpha;
    onChange?.(hsvToHex(nextHsv), nextAlpha);
  }

  function startDrag(
    event: PointerEvent,
    apply: (clientX: number, clientY: number, rect: DOMRect) => void,
  ) {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    const el = event.currentTarget;
    if (!(el instanceof HTMLElement)) return;
    const run = (x: number, y: number) => apply(x, y, el.getBoundingClientRect());
    run(event.clientX, event.clientY);
    bindPointerDrag(event.pointerId, {
      onMove(ev) {
        run(ev.clientX, ev.clientY);
      },
      onEnd() {},
    });
  }

  function handleSvPointerDown(event: PointerEvent) {
    startDrag(event, (x, y, rect) => {
      const inset = 8;
      const s = Math.min(
        1,
        Math.max(0, (x - rect.left - inset) / Math.max(1, rect.width - inset * 2)),
      );
      const v = Math.min(
        1,
        Math.max(0, 1 - (y - rect.top - inset) / Math.max(1, rect.height - inset * 2)),
      );
      emitColor({ ...hsv, s, v }, currentAlpha);
    });
  }

  function handleHuePointerDown(event: PointerEvent) {
    startDrag(event, (x, _y, rect) => {
      const travel = Math.max(rect.width - 8, 1);
      const ratio = Math.min(1, Math.max(0, (x - rect.left - 4) / travel));
      emitColor({ ...hsv, h: ratio * 360 }, currentAlpha);
    });
  }

  function handleAlphaPointerDown(event: PointerEvent) {
    startDrag(event, (x, _y, rect) => {
      const travel = Math.max(rect.width - 8, 1);
      const ratio = Math.min(1, Math.max(0, (x - rect.left - 4) / travel));
      emitColor(hsv, ratio);
    });
  }

  function handleFormatSelect(next: string) {
    const fmt: ColorFormat = next === "rgb" ? "rgb" : "hex";
    activeFormat = fmt;
    onFormatChange?.(fmt);
  }

  function commitText(raw: string) {
    const parsed = parseInput(raw, activeFormat);
    if (!parsed) return;
    emitColor(hexToHsv(parsed), currentAlpha);
  }

  function handleEyedropper() {
    if (typeof window === "undefined") return;
    const EyeDropperCtor = (
      window as unknown as {
        EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
      }
    ).EyeDropper;
    if (!EyeDropperCtor) return;
    picking = true;
    void new EyeDropperCtor()
      .open()
      .then((result) => {
        const normalized = normalizeHex(result.sRGBHex, "");
        if (normalized) emitColor(hexToHsv(normalized), currentAlpha);
      })
      .catch(() => undefined)
      .finally(() => {
        picking = false;
      });
  }
</script>

<section
  class="w-full overflow-hidden rounded-lg bg-black text-[14px] leading-none text-white"
>
  <div
    data-color-drag=""
    data-truecolor=""
    role="slider"
    tabindex="0"
    aria-label={t("Насыщенность и яркость", "Saturation and brightness")}
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(hsv.s * 100)}
    aria-valuetext={currentHex}
    class="relative h-[140px] cursor-crosshair touch-none"
    style={`background: linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hueCss});`}
    onpointerdown={handleSvPointerDown}
  >
    <span
      class="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black bg-white"
      style={`left: calc(8px + ${hsv.s} * (100% - 16px)); top: calc(8px + ${1 - hsv.v} * (100% - 16px));`}
    ></span>
  </div>

  <div class="p-1">
    <div
      data-color-drag=""
      data-truecolor=""
      role="slider"
      tabindex="0"
      aria-label={t("Оттенок", "Hue")}
      aria-valuemin={0}
      aria-valuemax={360}
      aria-valuenow={Math.round(hsv.h)}
      class="relative h-6 cursor-ew-resize touch-none overflow-hidden rounded"
      style={`background: linear-gradient(to right, ${HUE_STOPS});`}
      onpointerdown={handleHuePointerDown}
    >
      <span
        class="pointer-events-none absolute top-[3px] h-[18px] w-1 rounded-[1px] bg-black"
        style={`left: calc(2px + (100% - 8px) * ${hsv.h / 360});`}
      ></span>
    </div>
  </div>

  {#if showAlpha}
    <div class="p-1">
      <div
        data-color-drag=""
        data-truecolor=""
        role="slider"
        tabindex="0"
        aria-label={t("Непрозрачность", "Opacity")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(currentAlpha * 100)}
        class="relative h-6 cursor-ew-resize touch-none overflow-hidden rounded"
        style={`background: linear-gradient(to right, hsl(${hsv.h} 100% 50% / 0), hsl(${hsv.h} 100% 50%));`}
        onpointerdown={handleAlphaPointerDown}
      >
        <span
          class="pointer-events-none absolute top-[3px] h-[18px] w-1 rounded-[1px] bg-black"
          style={`left: calc(2px + (100% - 8px) * ${currentAlpha});`}
        ></span>
      </div>
    </div>
  {/if}

  {#if showFormat}
    <div class="p-1">
      <Segment
        width="fill"
        value={activeFormat}
        options={formatOptions}
        onChange={handleFormatSelect}
      />
    </div>
  {/if}

  <div class="flex h-8 items-center justify-between px-1">
    <span>{t("Цвет", "Colour")}</span>
    <span class="flex items-center gap-1">
      <span class="group/value relative inline-flex h-4 items-center">
        <span
          class={`font-mono text-[14px] leading-4 whitespace-nowrap tabular-nums text-white decoration-1 underline-offset-[3px] group-hover/value:underline ${
            editingText ? "underline" : ""
          }`}
        >
          {shownText || "000000"}
        </span>
        <input
          type="text"
          aria-label={t("Цвет", "Colour")}
          value={shownText}
          onfocus={(event) => {
            draftText = formattedText;
            editingText = true;
            event.currentTarget.select();
          }}
          oninput={(event) => {
            draftText = event.currentTarget.value;
          }}
          onblur={(event) => {
            const raw = event.currentTarget.value.trim();
            if (!cancelText && raw !== "") commitText(raw);
            cancelText = false;
            editingText = false;
          }}
          onkeydown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            } else if (event.key === "Escape") {
              cancelText = true;
              editingText = false;
              event.currentTarget.blur();
            }
          }}
          class="absolute inset-0 m-0 h-full w-full appearance-none border-0 bg-transparent p-0 text-left font-mono text-[14px] leading-none tabular-nums text-transparent caret-white outline-none"
        />
      </span>

      {#if showEyedropper}
        <button
          type="button"
          aria-label={t("Пипетка", "Eyedropper")}
          aria-pressed={picking}
          onclick={handleEyedropper}
          class={`flex size-6 items-center justify-center rounded transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
            picking
              ? "bg-white text-black"
              : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"
          }`}
        >
          <PanelIcon name="pipette" class="size-5" />
        </button>
      {/if}
    </span>
  </div>

  {#if showAlpha}
    <div class="flex h-8 items-center justify-between px-1">
      <span>{t("Непрозрачность", "Opacity")}</span>
      <ValueField
        value={Math.round(currentAlpha * 100)}
        min={0}
        max={100}
        step={1}
        unit="%"
        ariaLabel={t("Непрозрачность", "Opacity")}
        onChange={(next) => {
          emitColor(hsv, Math.min(100, Math.max(0, next)) / 100);
        }}
      />
    </div>
  {/if}
</section>
