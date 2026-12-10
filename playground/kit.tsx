import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { KIT_LAYERS, type KitLayerId } from "./kit-catalog";
import { useRowOrderDrag } from "../src/settings-panel/row-order-drag";
import { PairGlyph } from "../src/settings-panel/number";
import { PanelIcon } from "../src/panel-icon";
import { LUCIDE_ICON_NAMES } from "../src/lucide-glyphs";
import { CodeField } from "../src/settings-panel/code-field";
import { CheckboxList, Combobox, RadioGroup, type FieldOption } from "../src/settings-panel/entry-controls";
import { DateField, MonthField, type CalendarDate, type CalendarMonth } from "../src/settings-panel/date-field";
import { TextField } from "../src/settings-panel/text-field";
import { dangerTextClass, rowLabel } from "../src/settings-panel/kit-chrome";
import { SectionCollapse } from "../src/settings-panel/row";
import { usePrefersReducedMotion } from "../src/lib/prefers-reduced-motion";
import { TransitionPlayer } from "../src/lib/transition-player";
import { TimelineWindow } from "../src/settings-panel/timeline-window";
import type { PlayerSegment } from "../src/settings-panel/player";
import { ProjectMenu, projectMenuItems } from "../src/settings-panel/project-menu";
import { ProjectRow } from "../src/settings-panel/project-row";
import { PageBar } from "./page-bar";
import type { AxisHandle } from "../src/lib/axis-curve";
import {
  AnchorPick,
  AxisWindow,
  ChangedName,
  ColorPicker,
  CoordChip,
  DockButton,
  DockGlyph,
  GapChips,
  HideDockKeys,
  IconPick,
  Menu,
  MotionWindow,
  PickGlyph,
  ParametersPanel,
  Row,
  RowHint,
  Section,
  SectionFoldContext,
  NumberStepper,
  Segment,
  skipCellClass,
  switchTrackClass,
  Toast,
  Track,
  ValueField,
  type Anchor,
  type ColorFormat,
  type Hsva,
} from "../src/settings-panel/kit-ui";

const PRIMITIVES = [
  { name: "ink", variable: "--sp-ink" },
  { name: "paper", variable: "--sp-paper" },
  { name: "danger", variable: "--sp-danger" },
] as const;

const PRIMITIVE_VARS = PRIMITIVES.map((item) => item.variable);

const ROW_COLORS = [
  { name: "black", mix: "var(--color-black)", job: "Заливка" },
  { name: "white", mix: "var(--color-white)", job: "Текст" },
  { name: "white / 75", mix: "color-mix(in srgb, var(--color-white) 75%, transparent)", job: "Вторая строка, угол поля" },
  { name: "white / 50", mix: "color-mix(in srgb, var(--color-white) 50%, transparent)", job: "Единица, плейсхолдер" },
  { name: "white / 25", mix: "color-mix(in srgb, var(--color-white) 25%, transparent)", job: "Превью" },
  { name: "danger", mix: "var(--sp-danger)", job: "Удаление" },
] as const;

const FILE_FACES = [
  { name: "ABC Areal", sample: "Чернила и бумага", family: "var(--sp-font-areal)" },
  { name: "ABC Areal Mono", sample: "012345", family: "var(--sp-font-areal-mono)" },
] as const;

const TYPE_STEPS = [
  { sample: "Чернила", face: "var(--sp-font-areal)", className: "text-[14px] leading-4", size: "14 / 16", job: "Ряд, заголовок, кнопка" },
  { sample: "220 px", face: "var(--sp-font-areal)", className: "text-[14px] leading-4 tabular-nums", size: "14 / 16", job: "Число и единица" },
  { sample: "012345", face: "var(--sp-font-areal-mono)", className: "text-[14px] leading-4", size: "14 / 16", job: "Код" },
  { sample: "2 из 8", face: "var(--sp-font-areal)", className: "text-[11px] leading-3 text-black/50", size: "11 / 12", job: "Подпись, строка, бейдж" },
] as const;

function paintedHex(color: string) {
  const nums = color.match(/[\d.]+/g)?.map(Number);
  if (!nums || nums.length < 3) return "";
  const scaled = color.includes("color(");
  const channels = nums.slice(0, 3).map((channel) => (scaled && channel <= 1 ? Math.round(channel * 255) : Math.round(channel)));
  return `#${channels.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

function usePaintedHex(variables: readonly string[]) {
  const [hex, setHex] = useState<Record<string, string>>({});
  useLayoutEffect(() => {
    const probe = document.createElement("span");
    document.body.append(probe);
    const next: Record<string, string> = {};
    for (const variable of variables) {
      probe.style.color = `var(${variable})`;
      next[variable] = paintedHex(getComputedStyle(probe).color);
    }
    probe.remove();
    setHex(next);
  }, [variables]);
  return hex;
}

function Swatch({ style, onInk = false }: { style?: CSSProperties; onInk?: boolean }) {
  return <span data-photo-edge={onInk ? "on-ink" : ""} aria-hidden className="size-6 shrink-0 rounded" style={style} />;
}

function Token({ swatch, name, meta }: { swatch: ReactNode; name: string; meta: string }) {
  return (
    <span className="flex w-16 flex-col items-center gap-1 px-1 py-2 text-center">
      {swatch}
      <span className="text-[14px] leading-4">{name}</span>
      <span className="font-mono text-[11px] leading-3 text-black/50">{meta}</span>
    </span>
  );
}

function ColorFoundations() {
  const hex = usePaintedHex(PRIMITIVE_VARS);
  return (
    <>
      <Card name="Примитивы">
        <Plate>
          <div className="flex flex-wrap">
            {PRIMITIVES.map((item) => (
              <Token
                key={item.name}
                swatch={<Swatch style={{ background: `var(${item.variable})` }} />}
                name={item.name}
                meta={hex[item.variable] ?? ""}
              />
            ))}
          </div>
        </Plate>
      </Card>
      <Card name="Ряд">
        <div className="flex w-max flex-col gap-1 rounded-2xl bg-black p-2 text-white">
          {ROW_COLORS.map((color) => (
            <div key={color.name} className="flex items-center justify-between gap-6 px-1 py-1">
              <span className="flex items-center gap-2">
                <Swatch onInk style={{ background: color.mix }} />
                <span className="text-[14px] leading-4">{color.name}</span>
              </span>
              <span className="text-[11px] leading-3 whitespace-nowrap text-white/50">{color.job}</span>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}

function Face({ name, sample, family }: { name: string; sample: string; family: string }) {
  return (
    <div className="flex flex-col px-1 py-2">
      <span className="text-[11px] leading-3 text-black/50">{name}</span>
      <span className="text-[20px] leading-6" style={{ fontFamily: family }}>
        {sample}
      </span>
    </div>
  );
}

function TypeScale() {
  return (
    <Plate hug>
      {TYPE_STEPS.map((step) => (
        <div key={step.job} className="flex items-baseline justify-between gap-6 px-1 py-1">
          <span className={step.className} style={{ fontFamily: step.face }}>
            {step.sample}
          </span>
          <span className="text-[11px] leading-3 whitespace-nowrap text-black/50 tabular-nums">
            {step.size} · {step.job}
          </span>
        </div>
      ))}
    </Plate>
  );
}

const KitQueryContext = createContext("");

function Card({ name, children }: { name: string; children: ReactNode }) {
  const query = useContext(KitQueryContext);
  if (query && !name.toLowerCase().includes(query)) return null;
  return (
    <div data-kit-card={name} className="flex w-max max-w-full flex-col gap-2">
      <h4 className="px-1 text-[14px] leading-4 text-white/50">{name}</h4>
      {children}
    </div>
  );
}

function Band({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section data-kit-band={name} className="flex flex-col gap-4">
      <h3 className="px-1 text-[15px] leading-5">{name}</h3>
      <div className="flex flex-wrap items-start gap-8">{children}</div>
    </section>
  );
}

function Layer({
  id,
  active,
  name,
  children,
}: {
  id: Exclude<KitLayerId, "all">;
  active: KitLayerId;
  name: string;
  children: ReactNode;
}) {
  if (active !== "all" && active !== id) return null;
  return (
    <section data-kit-layer={id} className="flex flex-col gap-8">
      <h2 className="px-1 text-[20px] leading-6">{name}</h2>
      {children}
    </section>
  );
}

function Plate({ children, hug = false }: { children: ReactNode; hug?: boolean }) {
  return <div className={`flex flex-col gap-1 rounded-2xl bg-white p-2 text-black ${hug ? "w-max max-w-full" : "w-[296px]"}`}>{children}</div>;
}

const PROJECTS: { title: string; meta: string; status?: "draft" | "hidden" | "removed"; tone: string }[] = [
  { title: "Project One", meta: "campaign — 2020", tone: "bg-white/75" },
  { title: "Project With a Long Name", meta: "editorial — 2025", tone: "bg-white/50" },
  { title: "Draft Project", meta: "campaign — 2024", status: "draft", tone: "bg-white/25" },
  { title: "Project Four", meta: "commercial — 2025", tone: "bg-white/75" },
  { title: "Untitled", meta: "— 2026", status: "hidden", tone: "bg-white/25" },
  { title: "Removed Project", meta: "campaign — 2023", status: "removed", tone: "bg-white/50" },
];

function PhotoTile({
  number,
  cover = false,
  makeCover = false,
  ratio = 4 / 5,
  onPointerDown,
}: {
  number?: string;
  cover?: boolean;
  makeCover?: boolean;
  ratio?: number;
  onPointerDown?: (event: ReactPointerEvent<HTMLElement>) => void;
}) {
  return (
    <span
      data-chrome=""
      onPointerDown={onPointerDown}
      data-photo-edge=""
      className="group relative block cursor-grab touch-none overflow-hidden rounded select-none"
      style={{ height: 120, width: Math.round(120 * ratio) }}
    >
      <span data-truecolor="" className="absolute inset-0" style={{ background: "#737373" }} />
      {number ? (
        <span className="absolute top-0.5 left-0.5 rounded-[2px] bg-black p-1 text-[11px] leading-3 text-white [text-box:trim-both_cap_alphabetic]">
          {number}
        </span>
      ) : null}
      {cover ? (
        <span className="absolute bottom-0.5 left-1/2 max-w-[calc(100%-4px)] -translate-x-1/2 rounded-[2px] bg-black p-1 text-[11px] leading-3 text-white [text-box:trim-both_cap_alphabetic]">
          Обложка
        </span>
      ) : null}
      <button
        type="button"
        aria-label="Удалить"
        className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-[3px] bg-black text-white opacity-0 fine-hover:hover:bg-white fine-hover:hover:text-black group-hover:opacity-100"
      >
        <PanelIcon name="x" className="size-3" strokeWidth={1.75} />
      </button>
      {makeCover ? (
        <button
          type="button"
          className="absolute bottom-0.5 left-1/2 w-max max-w-[calc(100%-4px)] -translate-x-1/2 rounded bg-black px-1 py-1 text-center text-[11px] leading-3 text-white opacity-0 [text-box:trim-both_cap_alphabetic] fine-hover:hover:bg-white fine-hover:hover:text-black group-hover:opacity-100"
        >
          Сделать обложкой
        </button>
      ) : null}
    </span>
  );
}

const PHOTO_ROW = [
  { id: "a", ratio: 9 / 16 },
  { id: "b", ratio: 2 / 3 },
  { id: "c", ratio: 3 / 4 },
  { id: "d", cover: true, ratio: 4 / 5 },
  { id: "e", ratio: 1 },
  { id: "f", ratio: 4 / 3 },
  { id: "g", ratio: 3 / 2 },
  { id: "h", ratio: 16 / 9 },
];

function PhotoRow() {
  const [photos, setPhotos] = useState(PHOTO_ROW);
  const drag = useRowOrderDrag(
    photos.map((item) => item.id),
    (next) => {
      setPhotos((list) => {
        const byId = new Map(list.map((item) => [item.id, item]));
        return next.flatMap((id) => {
          const item = byId.get(id);
          return item ? [item] : [];
        });
      });
    },
    { axis: "x", lift: "bare" },
  );

  return (
    <>
      <div ref={drag.listRef} className="relative flex items-start gap-2">
        {photos.map((photo, index) => (
          <div key={photo.id} data-sort-id={photo.id}>
            <PhotoTile
              number={String(index + 1).padStart(2, "0")}
              cover={photo.cover}
              makeCover={!photo.cover}
              ratio={photo.ratio}
              onPointerDown={(event) => {
                const target = event.target;
                if (target instanceof Element && target.closest("button")) return;
                drag.onPointerDown(photo.id, event);
              }}
            />
          </div>
        ))}
      </div>
      {drag.lift}
    </>
  );
}

const ADD_CAPTION = "absolute top-[calc(50%+14px)] left-1/2 w-max -translate-x-1/2 text-center text-[11px] leading-3 tabular-nums";

function AddPhoto({ empty = false, progress, index, total }: { empty?: boolean; progress?: number; index?: number; total?: number }) {
  const loading = progress != null;
  const caption = index != null && total != null ? `${index} из ${total}` : `${progress}%`;
  return (
    <button
      type="button"
      aria-label={empty || loading ? undefined : "Добавить медиа"}
      aria-busy={loading || undefined}
      data-chrome=""
      className={`relative h-20 rounded-lg border border-dashed border-black text-black fine-hover:hover:border-solid fine-hover:hover:bg-black fine-hover:hover:text-white ${CHIP_HOVER} ${empty ? "w-[284px]" : "w-16"}`}
    >
      {loading ? (
        <>
          <span className="absolute top-1/2 left-1/2 h-1 w-[calc((100%-16px)/2)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-current/20" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label={index != null && total != null ? `Загрузка, ${caption}` : "Загрузка"}>
            <span className="block h-full bg-current" style={{ width: `${progress}%` }} />
          </span>
          <span className={`${ADD_CAPTION} max-w-[calc(100%-8px)]`}>{caption}</span>
        </>
      ) : (
        <>
          <svg viewBox="0 0 16 16" className="absolute top-1/2 left-1/2 size-4 -translate-x-1/2 -translate-y-1/2" aria-hidden>
            <path fill="currentColor" d="M7 3h2v10H7zM3 7h10v2H3z" />
          </svg>
          {empty ? <span className={`${ADD_CAPTION} max-w-[calc(100%-16px)] opacity-50`}>Перетащите медиа или нажмите</span> : null}
        </>
      )}
    </button>
  );
}

const ROLE_LIST = ["Photography", "Styling", "Makeup", "Hair", "Casting"];

const CHIP_HOVER = "transition-[color,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none";

function chipClass(pressed: boolean) {
  const face = pressed
    ? "bg-white text-black"
    : "text-white fine-hover:hover:bg-white fine-hover:hover:text-black";
  return `flex h-6 items-center gap-1 rounded border border-white px-1.5 text-[14px] leading-4 disabled:opacity-40 ${CHIP_HOVER} ${face}`;
}

function LinkButton() {
  return (
    <button
      type="button"
      aria-label="Ссылка"
      className="flex size-6 shrink-0 items-center justify-center rounded text-white transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"
    >
      <PanelIcon name="link" className="size-5" />
    </button>
  );
}

function TextSpecimen() {
  const [withLink, setWithLink] = useState("Текст");
  const [plain, setPlain] = useState("Текст");
  return (
    <span className="flex w-[284px] flex-col gap-1">
      <span className="block overflow-hidden rounded-lg bg-black">
        <TextField label="Текст" placeholder="Текст" plain value={withLink} rows={5} onChange={setWithLink} aside={<LinkButton />} />
      </span>
      <span className="block overflow-hidden rounded-lg bg-black">
        <TextField label="Текст" placeholder="Текст" plain value={plain} rows={5} onChange={setPlain} />
      </span>
    </span>
  );
}

const FONT_OPTIONS = ["Areal", "Areal Mono", "Areal Superfamily"];

const SOURCE_OPTIONS: readonly FieldOption[] = [
  { id: "scene", label: "Сцена" },
  { id: "camera", label: "Камера" },
  { id: "light", label: "Свет" },
  { id: "ground", label: "Фон" },
];

const EFFECT_OPTIONS: readonly FieldOption[] = [
  { id: "shadow", label: "Тень" },
  { id: "grain", label: "Зерно" },
  { id: "vignette", label: "Виньетка" },
];

function RadioSpecimen() {
  const [value, setValue] = useState("scene");
  return <RadioGroup label="Источник" value={value} options={SOURCE_OPTIONS} onChange={setValue} />;
}

function CheckboxSpecimen() {
  const [value, setValue] = useState<string[]>(["shadow", "vignette"]);
  return <CheckboxList label="Эффекты" value={value} options={EFFECT_OPTIONS} onChange={setValue} />;
}

function ComboboxSpecimen() {
  const [query, setQuery] = useState("Are");
  return <Combobox label="Шрифт" query={query} onQuery={setQuery} options={FONT_OPTIONS} onPick={setQuery} />;
}

function DateSpecimen() {
  const [value, setValue] = useState<CalendarDate>({ year: 2026, month: 12, day: 7 });
  const [open, setOpen] = useState(false);
  return <DateField label="Дата" value={value} onChange={setValue} open={open} onOpenChange={setOpen} />;
}

function MonthSpecimen() {
  const [value, setValue] = useState<CalendarMonth>({ year: 2026, month: 12 });
  const [open, setOpen] = useState(false);
  return <MonthField label="Месяц" value={value} onChange={setValue} open={open} onOpenChange={setOpen} />;
}

function PasswordField({ error = false }: { error?: boolean }) {
  const [value, setValue] = useState("");
  const [shown, setShown] = useState(false);
  return (
    <span className={`group flex h-8 w-[284px] items-center gap-2 rounded-lg bg-black px-2 text-white ${error ? "inset-ring inset-ring-[color:var(--sp-danger)]" : ""}`}>
      <input
        type={shown ? "text" : "password"}
        value={value}
        autoComplete="current-password"
        placeholder="Пароль"
        aria-label="Пароль"
        aria-invalid={error || undefined}
        onChange={(event) => setValue(event.target.value)}
        style={!shown && value ? ({ WebkitTextSecurity: "disc" } as CSSProperties) : undefined}
        className={`min-w-0 flex-1 bg-transparent leading-4 text-white outline-none placeholder:text-[14px] placeholder:text-white/50 ${!shown && value ? "font-mono text-[16px] leading-none tracking-[0.06em]" : `text-[14px] ${shown && value ? "decoration-1 underline-offset-[3px] focus:underline fine-hover:group-hover:underline" : ""}`}`}
      />
      <button
        type="button"
        aria-label={shown ? "Скрыть пароль" : "Показать пароль"}
        aria-pressed={shown}
        onClick={() => setShown((current) => !current)}
        className="flex size-4 shrink-0 items-center justify-center"
      >
        <PanelIcon name={shown ? "eye-off" : "eye"} className="size-4" />
      </button>
    </span>
  );
}

function AdminButton({ children, label, fill = false }: { children: ReactNode; label?: string; fill?: boolean }) {
  const face = "border border-black text-black fine-hover:hover:bg-black fine-hover:hover:text-white";
  const box = label ? "size-8 shrink-0 justify-center" : fill ? "h-8 min-w-0 flex-1 justify-center px-2.5" : "h-8 px-2.5";
  return (
    <button type="button" aria-label={label} className={`flex items-center gap-1 rounded-lg text-[14px] leading-4 ${box} ${CHIP_HOVER} ${face}`}>
      {children}
    </button>
  );
}

function Credit() {
  const [present, setPresent] = useState(true);
  const [handle, setHandle] = useState("username");
  const [catalog, setCatalog] = useState(ROLE_LIST);
  const [roles, setRoles] = useState(["Photography", "Styling"]);
  const [menu, setMenu] = useState(false);
  const [menuTop, setMenuTop] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLSpanElement>(null);
  const anchor = useRef<HTMLElement | null>(null);
  function openMenu(target: HTMLElement) {
    const row = chips.current;
    if (!row) return;
    if (menu && anchor.current === target) {
      anchor.current = null;
      setMenu(false);
      return;
    }
    const chipBox = target.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    anchor.current = target;
    setMenuTop(chipBox.bottom - rowBox.top + 4);
    setMenu(true);
  }
  useEffect(() => {
    if (!menu) return;
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && root.current?.contains(event.target)) return;
      setMenu(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(false);
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);
  if (!present) {
    return (
      <button
        type="button"
        onClick={() => {
          setHandle("username");
          setRoles(["Photography", "Styling"]);
          setPresent(true);
        }}
        aria-label="Добавить участника"
        className={`flex h-[62px] w-[284px] items-center justify-center rounded-lg border border-dashed border-black text-black fine-hover:hover:border-solid fine-hover:hover:bg-black fine-hover:hover:text-white ${CHIP_HOVER}`}
      >
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
          <path fill="currentColor" d="M7 3h2v10H7zM3 7h10v2H3z" />
        </svg>
      </button>
    );
  }
  return (
    <div ref={root} className={`relative w-[284px] ${menu ? "z-20" : ""}`}>
      <div className="flex flex-col gap-1.5 rounded-lg bg-black p-1 text-white">
        <span className="flex items-center gap-2">
          <span
            aria-label="Имя"
            data-placeholder="Имя или ник"
            role="textbox"
            contentEditable
            suppressContentEditableWarning
            spellCheck={false}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
            onInput={(event) => {
              const field = event.currentTarget;
              if (!field.textContent) field.replaceChildren();
            }}
            onBlur={(event) => setHandle(event.currentTarget.textContent ?? "")}
            className="min-w-0 flex-1 cursor-text text-[14px] font-normal leading-4 outline-none empty:before:text-white/50 empty:before:content-[attr(data-placeholder)]"
          >
            {handle}
          </span>
          <button
            type="button"
            aria-label="Удалить"
            onClick={() => setPresent(false)}
            className="flex size-6 shrink-0 items-center justify-center rounded text-white transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"
          >
            <PanelIcon name="x" className="size-5" />
          </button>
        </span>
        <span ref={chips} className="relative flex flex-wrap items-center gap-1">
          {roles.map((role) => (
            <span key={role} className={`flex h-6 items-center gap-1 rounded border border-white px-1.5 text-[14px] leading-4 text-white fine-hover:hover:bg-white fine-hover:hover:text-black ${CHIP_HOVER}`}>
              <button type="button" onClick={(event) => openMenu(event.currentTarget.parentElement ?? event.currentTarget)} className="min-w-0">
                {role}
              </button>
              <button
                type="button"
                aria-label={`Убрать ${role}`}
                onClick={(event) => {
                  event.stopPropagation();
                  setRoles((current) => current.filter((item) => item !== role));
                }}
                className="flex size-4 shrink-0 items-center justify-center"
              >
                <PanelIcon name="x" className="size-4" strokeWidth={1.75} />
              </button>
            </span>
          ))}
          <button type="button" onClick={(event) => openMenu(event.currentTarget)} className={`flex h-6 items-center gap-1 rounded border border-dashed border-white px-1.5 text-[14px] leading-4 text-white fine-hover:hover:border-solid fine-hover:hover:bg-white fine-hover:hover:text-black ${CHIP_HOVER}`}>
            <span aria-hidden>+</span>
            Роль
          </button>
          {menu ? (
            <div className="absolute left-0 z-30 w-60 overflow-hidden rounded-lg border border-white" style={{ top: menuTop }}>
          <Menu
            options={catalog}
            value=""
            selected={roles}
            onChange={(role) =>
              setRoles((current) => (current.includes(role) ? current.filter((item) => item !== role) : [...current, role]))
            }
            onCreate={(label) => {
              setCatalog((current) => (current.includes(label) ? current : [...current, label]));
              setRoles((current) => (current.includes(label) ? current : [...current, label]));
            }}
            onRemove={(role) => {
              setCatalog((current) => current.filter((item) => item !== role));
              setRoles((current) => current.filter((item) => item !== role));
            }}
          />
        </div>
          ) : null}
        </span>
      </div>
    </div>
  );
}

function Chip({
  pressed = false,
  children,
  onClick,
  disabled,
}: {
  pressed?: boolean;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const className = chipClass(pressed);
  if (!onClick) return <span className={className}>{children}</span>;
  return (
    <button type="button" aria-pressed={pressed} disabled={disabled} onClick={onClick} className={className}>
      {children}
    </button>
  );
}

function ChoiceChips({ value, options, onChange }: { value: string; options: string[]; onChange: (next: string) => void }) {
  return (
    <span className="flex items-center gap-1">
      {options.map((option) => (
        <Chip key={option} pressed={option === value} onClick={() => onChange(option)}>
          {option}
        </Chip>
      ))}
    </span>
  );
}

function DockDivider() {
  return <span className="h-4 w-0.5 shrink-0 rounded-full bg-black/50" />;
}

function SceneDock({ state, done = false }: { state: "closed" | "open" | "search"; done?: boolean }) {
  const open = state !== "closed";
  const search = state === "search";
  return (
    <div className="flex h-9 w-fit items-center gap-1 rounded-lg bg-white p-1 text-black">
      <DockButton name="log-out" label="Выход" />
      <DockDivider />
      <DockButton name="settings" label="Настройки" />
      <DockDivider />
      <span className={`flex h-7 items-center rounded ${open ? "inset-ring inset-ring-black" : ""}`}>
        <button type="button" aria-label="Панель" aria-pressed={open} className={`group/dock flex size-7 items-center justify-center rounded ${open ? "bg-black text-white" : "text-black"}`}>
          <DockGlyph name="sliders-horizontal" close={open} />
        </button>
        {open ? (
          <>
            <button type="button" aria-label="Сброс" disabled={!done} className={`flex size-7 items-center justify-center rounded ${done ? "text-black" : "text-black/50"}`}>
              <PanelIcon name="trash-2" className="size-5" />
            </button>
            <button type="button" aria-label="Копировать" disabled={!done} className={`flex size-7 items-center justify-center rounded ${done ? "text-black" : "text-black/50"}`}>
              <PanelIcon name={done ? "check" : "file"} className="size-5" />
            </button>
            <button type="button" aria-label="Ссылка" className="flex size-7 items-center justify-center rounded">
              <PanelIcon name={done ? "check" : "link"} className="size-5" />
            </button>
            <button type="button" aria-label={search ? "Закрыть поиск" : "Поиск"} aria-pressed={search} className={`group/dock flex size-7 items-center justify-center rounded ${search ? "bg-black text-white" : ""}`}>
              <DockGlyph name="search" close={search} />
            </button>
            {search ? (
              <input
                type="search"
                placeholder="Поиск"
                aria-label="Поиск"
                className="h-7 w-36 bg-transparent pr-2 pl-1 text-[14px] leading-[18px] text-black outline-none placeholder:text-black/50"
              />
            ) : null}
          </>
        ) : null}
      </span>
      <DockButton name="spline" label="Кривая" />
      <DockButton name="waypoints" label="Ось" />
      <DockButton name="palette" label="Палитра" badge={2} />
    </div>
  );
}

function ProjectMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden className={className} fill="none" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} transform="translate(2 2) scale(0.66666667)">
        <path d="M12 3H5C4.46957 3 3.96086 3.21071 3.58579 3.58579C3.21071 3.96086 3 4.46957 3 5V19C3 19.5304 3.21071 20.0391 3.58579 20.4142C3.96086 20.7893 4.46957 21 5 21H19C19.5304 21 20.0391 20.7893 20.4142 20.4142C20.7893 20.0391 21 19.5304 21 19V12M18.375 2.62523C18.7728 2.2274 19.3124 2.00391 19.875 2.00391C20.4376 2.00391 20.9771 2.2274 21.375 2.62523C21.7728 3.02305 21.9963 3.56262 21.9963 4.12523C21.9963 4.68784 21.7728 5.2274 21.375 5.62523L12.362 14.6392C12.1245 14.8765 11.8312 15.0501 11.509 15.1442L8.63597 15.9842C8.54992 16.0093 8.45871 16.0108 8.37188 15.9886C8.28505 15.9663 8.2058 15.9212 8.14242 15.8578C8.07904 15.7944 8.03386 15.7151 8.01162 15.6283C7.98937 15.5415 7.99087 15.4503 8.01597 15.3642L8.85597 12.4912C8.9505 12.1693 9.12451 11.8763 9.36197 11.6392L18.375 2.62523Z" />
      </g>
    </svg>
  );
}

function ProjectWindow({ status, deleting = false }: { status: string; deleting?: boolean }) {
  return (
    <section className="relative w-[300px] overflow-hidden rounded-2xl bg-white p-2 text-black">
      <div className={deleting ? "pointer-events-none blur-md" : ""}>
        <div className="flex h-5 items-center gap-1">
          <ProjectMark className="size-5 shrink-0" />
          <span className="min-w-0 flex-1 truncate text-[14px] leading-4">Project One</span>
          <svg viewBox="0 0 20 20" className="size-5 shrink-0" aria-hidden>
            <g fill="currentColor">
              <circle cx="4.5" cy="10" r="1.15" />
              <circle cx="10" cy="10" r="1.15" />
              <circle cx="15.5" cy="10" r="1.15" />
            </g>
          </svg>
          <PanelIcon name="x" className="size-5 shrink-0" />
        </div>
        <div className="mt-1.5 overflow-hidden rounded-lg bg-black text-white">
          <Row>
            <span className={rowLabel}>Статус</span>
            <span className="text-[14px] leading-4 text-white/50">{status}</span>
          </Row>
          {deleting ? (
            <>
              <Row>
                <span className={rowLabel}>Название</span>
                <span className="text-[14px] leading-4">Project One</span>
              </Row>
              <Row>
                <span className={rowLabel}>Год</span>
                <span className="text-[14px] leading-4">2020</span>
              </Row>
              <div className="px-1 pt-1 pb-2">
                <p className="text-[14px] leading-4">Текст</p>
                <p className="mt-1 text-[14px] leading-4 text-white/50">Короткое описание проекта, которое стоит на странице.</p>
              </div>
            </>
          ) : null}
        </div>
        {deleting ? (
          <div className="mt-2">
            <p className="flex h-4 items-center px-1 text-[14px] leading-4">Участники</p>
            <div className="mt-1.5 flex h-[62px] items-center justify-center rounded-lg border border-dashed border-black">
              <PanelIcon name="plus" className="size-4" />
            </div>
          </div>
        ) : null}
      </div>
      {deleting ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center px-4">
          <div role="dialog" aria-labelledby="kit-delete-project" className="w-[240px] rounded-2xl bg-white p-3 shadow-[0_8px_24px_rgba(0,0,0,0.18)]">
            <p id="kit-delete-project" className="text-center text-[14px] leading-5">Удалить проект?</p>
            <div className="mt-3 flex gap-1">
              <button type="button" className={`flex h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded-lg border border-black px-2 text-[14px] leading-4 text-black fine-hover:hover:bg-black fine-hover:hover:text-white ${CHIP_HOVER}`}><PanelIcon name="x" />Отмена</button>
              <button type="button" className={`flex h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded-lg border border-[color:var(--sp-danger)] px-2 text-[14px] leading-4 text-[color:var(--sp-danger)] fine-hover:hover:bg-[var(--sp-danger)] fine-hover:hover:text-[color:var(--sp-on-danger)] ${CHIP_HOVER}`}><PanelIcon name="trash-2" />Удалить</button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function ProjectMenuSpecimen() {
  const [hidden, setHidden] = useState(false);
  return (
    <ProjectMenu
      items={projectMenuItems(hidden)}
      onSelect={(id) => {
        if (id === "hide") setHidden((value) => !value);
      }}
    />
  );
}

function ProjectList() {
  const [rows, setRows] = useState(PROJECTS);
  const drag = useRowOrderDrag(
    rows.map((item) => item.title),
    (next) => {
      setRows((list) => {
        const byTitle = new Map(list.map((item) => [item.title, item]));
        return next.flatMap((title) => {
          const item = byTitle.get(title);
          return item ? [item] : [];
        });
      });
    },
    { lift: "black" },
  );

  return (
    <>
      <div ref={drag.listRef} className="relative flex w-[284px] flex-col rounded-lg bg-black">
        {rows.map((item, index) => (
          <div key={item.title} data-sort-id={item.title}>
            <ProjectRow
              {...item}
              edge={index === 0 ? "first" : index === rows.length - 1 ? "last" : undefined}
              onPointerDown={(event) => drag.onPointerDown(item.title, event)}
            />
          </div>
        ))}
      </div>
      {drag.lift}
    </>
  );
}

function Name({ label, changed = false, onReset }: { label: string; changed?: boolean; onReset?: () => void }) {
  return <ChangedName changed={changed} label={label} onReset={onReset ?? (() => {})} />;
}

function ParametersSpecimen() {
  const sections = ["scene", "card"];
  const [closed, setClosed] = useState<ReadonlySet<string>>(() => new Set(["card"]));
  const canCollapse = sections.some((id) => !closed.has(id));
  return (
    <ParametersPanel
      title="Параметры"
      canCollapse={canCollapse}
      collapseLabel="Свернуть все"
      expandLabel="Развернуть все"
      onToggleFold={() => setClosed(canCollapse ? new Set(sections) : new Set())}
      className="w-[296px]"
    >
      <SectionFoldContext.Provider
        value={{
          closed,
          toggle: (id) =>
            setClosed((current) => {
              const next = new Set(current);
              if (next.has(id)) next.delete(id);
              else next.add(id);
              return next;
            }),
        }}
      >
        <div className="flex flex-col gap-2">
          <Section foldId="scene" title="Сцена" action={<PanelIcon name="eye-off" className="size-5" />}>
            <Row>
              <Name label="Фон" />
              <span className="flex items-center gap-2">
                <ValueField value="55" unit="%" current={55} min={0} max={100} onCommit={() => {}} />
                <ValueField value="101014" unit="HEX" onCommit={() => {}} />
                <span aria-hidden data-color-sample="" className="size-6 rounded" style={{ background: "#101014" }} />
              </span>
            </Row>
          </Section>
          <Section foldId="card" title="Карточка">
            <Row>
              <Name label="Сторона" />
              <ValueField value="220" unit="px" current={220} min={80} max={480} onCommit={() => {}} />
            </Row>
          </Section>
        </div>
      </SectionFoldContext.Provider>
    </ParametersPanel>
  );
}

const KIT_CLIPS: PlayerSegment[] = [
  { id: "card", caption: "Карточка", kind: "phase", max: 4000, value: 600, start: 0 },
  { id: "bars", caption: "Плашки", kind: "phase", max: 4000, value: 1000, start: 800 },
  { id: "zoom", caption: "Зум", kind: "phase", max: 4000, value: 500, start: 2200 },
];

function TimelineSpecimen() {
  const reduce = usePrefersReducedMotion();
  const [player] = useState(() => {
    const next = new TransitionPlayer({
      id: "kit-timeline",
      build: () => ({ animations: [], totalMs: 4000 }),
    });
    next.rebuild();
    return next;
  });
  useEffect(() => () => player.dispose(), [player]);
  const [segments, setSegments] = useState(KIT_CLIPS);
  return (
    <TimelineWindow
      frame
      open
      reduceMotion={reduce}
      theme="light"
      font="sans"
      locale="ru"
      segments={segments}
      total={4000}
      min={10}
      step={10}
      defaults={KIT_CLIPS}
      controller={player}
      label="Появление"
      onChange={(next) => {
        setSegments((current) =>
          current.map((segment, index) => ({
            ...segment,
            value: next.durations[index] ?? segment.value,
            start: next.starts[index] ?? segment.start,
          })),
        );
      }}
    />
  );
}

export function KitPage() {
  const [side, setSide] = useState(220);
  const [size, setSize] = useState(28);
  const [columns, setColumns] = useState(4);
  const [lead, setLead] = useState(0);
  const [curveOn, setCurveOn] = useState(false);
  const [shadow, setShadow] = useState(false);
  const [hex, setHex] = useState("F2F2F2");
  const [opacity, setOpacity] = useState(100);
  const [scrub, setScrub] = useState(220);
  const [padX, setPadX] = useState(24);
  const [padY, setPadY] = useState(24);
  const [range, setRange] = useState<[number, number]>([400, 700]);
  const [rangeOpen, setRangeOpen] = useState(false);
  const reduce = usePrefersReducedMotion();
  const [segment, setSegment] = useState("axis");
  const [orient, setOrient] = useState("square");
  const [fit, setFit] = useState("left");
  const [align, setAlign] = useState("left");
  const [join, setJoin] = useState("miter");
  const [order, setOrder] = useState("start");
  const [anchor, setAnchor] = useState<Anchor>("center");
  const [gaps, setGaps] = useState("8, 12");
  const [menu, setMenu] = useState("Мягкая");
  const [skips, setSkips] = useState<boolean[]>([false, true, false, false, false, false, false, false]);
  const [coords, setCoords] = useState<[number, number, number, number]>([0.22, 1, 0.36, 1]);
  const [quad, setQuad] = useState([0.22, 1, 0.36, 1]);
  const [tri, setTri] = useState([1, 0.5, 0]);
  const [spring, setSpring] = useState({ stiffness: 170, damping: 26, mass: 1 });
  const [points, setPoints] = useState([
    { x: 0, y: 0.2 },
    { x: 0.35, y: 0.75 },
    { x: 0.7, y: 0.35 },
    { x: 1, y: 0.85 },
  ]);
  const [handles, setHandles] = useState<AxisHandle[]>([null, null, null, null]);
  const [axisAt, setAxisAt] = useState(1);
  const [axisStyle, setAxisStyle] = useState<"corner" | "smooth">("smooth");
  const [motion, setMotion] = useState<"easing" | "physics">("easing");
  const [physics, setPhysics] = useState<"easing" | "physics">("physics");
  const [color, setColor] = useState<Hsva>({ h: 28, s: 0.45, v: 0.95, a: 1 });
  const [format, setFormat] = useState<ColorFormat>("hex");
  const [target, setTarget] = useState("Карточка");
  const [dates, setDates] = useState("Day");
  const [layerFilter, setLayerFilter] = useState<KitLayerId>("all");
  const [kitQuery, setKitQuery] = useState("");
  const [stateChanged, setStateChanged] = useState(true);
  const [theme, setTheme] = useState<"sun" | "moon">("sun");

  useEffect(() => {
    const palette = document.documentElement;
    const dark = theme === "moon";
    palette.style.setProperty("--color-black", dark ? "var(--sp-paper)" : "var(--sp-ink)");
    palette.style.setProperty("--color-white", dark ? "var(--sp-ink)" : "var(--sp-paper)");
    return () => {
      palette.style.removeProperty("--color-black");
      palette.style.removeProperty("--color-white");
    };
  }, [theme]);

  const normalizedQuery = kitQuery.trim().toLowerCase();

  return (
    <KitQueryContext.Provider value={normalizedQuery}>
    <main data-new-ui="" className="min-h-dvh bg-[var(--sp-stage)] px-8 pt-8 pb-24 text-[color:var(--sp-on-stage)]" style={{ fontFamily: "var(--sp-font-areal)" }}>
      <PageBar trailing={<IconPick value={theme} onChange={setTheme} options={[{ id: "sun", icon: "sun" }, { id: "moon", icon: "moon" }]} />} />
      <div className="pointer-events-none sticky top-4 z-20 mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="pointer-events-auto flex items-center gap-1 rounded-lg bg-white p-1 text-black shadow-[0_4px_16px_rgba(0,0,0,0.12)]">
          {KIT_LAYERS.map((layer) => {
            const on = layerFilter === layer.id;
            return (
              <button
                key={layer.id}
                type="button"
                aria-pressed={on}
                onClick={() => setLayerFilter(layer.id)}
                className={`h-7 rounded px-2.5 text-[14px] leading-4 transition-colors duration-150 ${on ? "bg-black text-white" : "text-black/50 fine-hover:hover:text-black"}`}
              >
                {layer.label}
              </button>
            );
          })}
        </div>
        <div className="pointer-events-auto flex h-9 w-[240px] items-center gap-1.5 rounded-lg bg-white px-2 text-black shadow-[0_4px_16px_rgba(0,0,0,0.12)]">
          <PanelIcon name="search" className="size-4 shrink-0 text-black/50" />
          <input
            type="search"
            value={kitQuery}
            onChange={(event) => setKitQuery(event.target.value)}
            placeholder="Поиск по киту"
            aria-label="Поиск по киту"
            className="h-full min-w-0 flex-1 bg-transparent text-[14px] leading-4 text-black outline-none placeholder:text-black/50 [&::-webkit-search-cancel-button]:hidden"
          />
        </div>
      </div>
      <div className={`flex flex-col gap-10 ${theme === "moon" ? "photo-theme-dark" : ""}`}>
      <Layer id="foundation" active={layerFilter} name="Основа">
        <Band name="Цвета">
          <ColorFoundations />
        </Band>
        <Band name="Шрифты">
          <Card name="Гарнитура">
            <Plate hug>
              {FILE_FACES.map((face) => (
                <Face key={face.name} {...face} />
              ))}
            </Plate>
          </Card>
          <Card name="Кегль">
            <TypeScale />
          </Card>
        </Band>
      </Layer>
      <Layer id="atoms" active={layerFilter} name="Атомы">
      <Band name="Иконки">
        <div className="flex max-w-full flex-wrap gap-1 rounded-2xl bg-white p-2 text-black">
          {LUCIDE_ICON_NAMES.map((name) => (
            <span key={name} className="flex w-[148px] flex-col items-center gap-1 px-1 py-2">
              <PanelIcon name={name} className="size-5" />
              <span className="text-center text-[11px] leading-3 text-black/50">{name}</span>
            </span>
          ))}
        </div>
      </Band>
      <Band name="Ряд">
        <Card name="Секция">
          <Plate>
            <Section
              title="Карточка"
              action={<PanelIcon name="eye" className="size-5" />}
            >
              <Row>
                <Name label="Сторона" changed={side !== 220} onReset={() => setSide(220)} />
                <ValueField
                  value={String(side)}
                  current={side}
                  min={80}
                  max={480}
                  unit="px"
                  onCommit={(next) => {
                    const parsed = Number(next);
                    if (Number.isFinite(parsed)) setSide(parsed);
                  }}
                />
              </Row>
            </Section>
          </Plate>
        </Card>

        <Card name="Ряд">
          <Plate>
            <Row>
              <Name label="Сторона" changed={side !== 220} onReset={() => setSide(220)} />
              <ValueField
                value={String(side)}
                current={side}
                min={80}
                max={480}
                unit="px"
                onCommit={(next) => {
                  const parsed = Number(next);
                  if (Number.isFinite(parsed)) setSide(parsed);
                }}
              />
            </Row>
          </Plate>
        </Card>

        <Card name="Состояния">
          <Plate>
            <Section title="Состояния ряда">
              <Row>
                <Name label="Покой" />
                <span className="text-[14px] leading-4 text-white">220 px</span>
              </Row>
              <Row>
                <Name label="Изменён" changed={stateChanged} onReset={() => setStateChanged((v) => !v)} />
                <span className="text-[14px] leading-4 text-white">{stateChanged ? "280 px" : "220 px"}</span>
              </Row>
              <Row>
                <RowHint text="Пояснение эффекта параметра при наведении на название">
                  <Name label="Подсказка" />
                </RowHint>
                <span className="text-[14px] leading-4 text-white">16 px</span>
              </Row>
              <Row>
                <Name label="Только чтение" />
                <span className="text-[14px] leading-4 text-white/50">172 px</span>
              </Row>
            </Section>
          </Plate>
        </Card>
      </Band>

      <Band name="Ввод">
        <Card name="Число">
          <Plate>
            <Row>
              <Name label="Кегль" changed={size !== 28} onReset={() => setSize(28)} />
              <ValueField
                value={String(size)}
                current={size}
                min={10}
                max={96}
                unit="px"
                onCommit={(next) => {
                  const parsed = Number(next);
                  if (Number.isFinite(parsed)) setSize(parsed);
                }}
              />
            </Row>
          </Plate>
        </Card>

        <Card name="Пара">
          <Plate>
            <Row>
              <Name label="Отступы" />
              <span className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="text-white">
                    <PairGlyph icon="padX" />
                  </span>
                  <ValueField
                    value={String(padX)}
                    current={padX}
                    min={0}
                    max={120}
                    unit="px"
                    onCommit={(next) => {
                      const parsed = Number(next);
                      if (Number.isFinite(parsed)) setPadX(parsed);
                    }}
                  />
                </span>
                <span className="flex items-center gap-1">
                  <span className="text-white">
                    <PairGlyph icon="padY" />
                  </span>
                  <ValueField
                    value={String(padY)}
                    current={padY}
                    min={0}
                    max={120}
                    unit="px"
                    onCommit={(next) => {
                      const parsed = Number(next);
                      if (Number.isFinite(parsed)) setPadY(parsed);
                    }}
                  />
                </span>
              </span>
            </Row>
          </Plate>
        </Card>

        <Card name="Скраб">
          <Plate>
            <Row layout="stack">
              <span className="flex h-6 items-center justify-between">
                <Name label="Сторона" />
                <ValueField
                  value={String(scrub)}
                  unit="px"
                  current={scrub}
                  min={80}
                  max={480}
                  onCommit={(next) => {
                    const parsed = Number(next);
                    if (Number.isFinite(parsed)) setScrub(Math.min(480, Math.max(80, parsed)));
                  }}
                />
              </span>
              <Track min={80} max={480} start={scrub} home={220} onChange={setScrub} />
            </Row>
          </Plate>
        </Card>

        <Card name="Диапазон">
          <Plate>
            <Row layout="scrub">
              <span className="flex h-8 w-full items-center justify-between">
                <Name label="Толщина" />
                <span className="flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <span className="text-[14px] leading-4 text-white/50">от</span>
                    <ValueField
                      value={String(range[0])}
                      current={range[0]}
                      min={100}
                      max={range[1]}
                      step={10}
                      onCommit={(next) => {
                        const parsed = Number(next);
                        if (Number.isFinite(parsed)) setRange([parsed, range[1]]);
                      }}
                    />
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="text-[14px] leading-4 text-white/50">до</span>
                    <ValueField
                      value={String(range[1])}
                      current={range[1]}
                      min={range[0]}
                      max={900}
                      step={10}
                      onCommit={(next) => {
                        const parsed = Number(next);
                        if (Number.isFinite(parsed)) setRange([range[0], parsed]);
                      }}
                    />
                  </span>
                  <button
                    type="button"
                    aria-pressed={rangeOpen}
                    aria-label="Линейка"
                    onClick={() => setRangeOpen((value) => !value)}
                    className={`group/dock flex size-6 items-center justify-center rounded transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${rangeOpen ? "bg-white text-black" : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"}`}
                  >
                    <DockGlyph name="settings-2" close={rangeOpen} />
                  </button>
                </span>
              </span>
              <SectionCollapse open={rangeOpen} reduceMotion={reduce}>
                <div className="pt-1 pb-1">
                  <Track
                    min={100}
                    max={900}
                    step={10}
                    dual
                    start={range[0]}
                    end={range[1]}
                    home={400}
                    homeEnd={700}
                    onChange={(start, end) => setRange([start, end])}
                  />
                </div>
              </SectionCollapse>
            </Row>
          </Plate>
        </Card>

        <Card name="Степпер">
          <Plate>
            <Row>
              <Name label="Колонки" changed={columns !== 4} onReset={() => setColumns(4)} />
              <NumberStepper
                value={columns}
                min={1}
                max={6}
                label="Колонки"
                lessLabel="Меньше"
                moreLabel="Больше"
                onChange={setColumns}
              />
            </Row>
          </Plate>
        </Card>

        <Card name="Поле">
          <Plate>
            <span className="grid h-8 grid-cols-4 gap-1 rounded-lg bg-black p-1">
              {quad.map((value, index) => (
                <CoordChip
                  key={index}
                  value={value}
                  onCommit={(next) => setQuad((current) => current.map((item, at) => (at === index ? next : item)))}
                />
              ))}
            </span>
            <span className="grid h-8 grid-cols-3 gap-1 rounded-lg bg-black p-1">
              {tri.map((value, index) => (
                <CoordChip
                  key={index}
                  value={value}
                  onCommit={(next) => setTri((current) => current.map((item, at) => (at === index ? next : item)))}
                />
              ))}
            </span>
          </Plate>
        </Card>
      </Band>

      <Band name="Кнопка">
        <Card name="Кнопка">
          <Plate>
            <Row>
              <Name label="Задержка" changed={lead !== 0} onReset={() => setLead(0)} />
              <span className="flex items-center gap-1">
                <ValueField
                  value={String(lead)}
                  current={lead}
                  min={0}
                  max={400}
                  step={10}
                  unit="ms"
                  onCommit={(next) => {
                    const parsed = Number(next);
                    if (Number.isFinite(parsed)) setLead(parsed);
                  }}
                />
                <button
                  type="button"
                  aria-label="Кривая"
                  aria-pressed={curveOn}
                  onClick={() => setCurveOn((value) => !value)}
                  className={`group/dock flex size-6 items-center justify-center rounded transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${curveOn ? "bg-white text-black" : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"}`}
                >
                  <DockGlyph name="spline" close={curveOn} />
                </button>
              </span>
            </Row>
          </Plate>
        </Card>

        <Card name="Переключатель">
          <Plate>
            <Row>
              <Name label="Тень" changed={shadow} onReset={() => setShadow(false)} />
              <button
                type="button"
                aria-pressed={shadow}
                onClick={() => setShadow((value) => !value)}
                className={switchTrackClass(shadow)}
              >
                <span className={`absolute top-0 left-0 size-6 rounded bg-black inset-ring inset-ring-white transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${shadow ? "translate-x-6" : "translate-x-0"}`} />
              </button>
            </Row>
          </Plate>
        </Card>

        <Card name="Кнопки">
          <Plate hug>
            <span className="flex w-[284px] items-center gap-1">
              <AdminButton label="Сбросить">
                <PanelIcon name="eraser" className="size-5" />
              </AdminButton>
              <AdminButton label="Сохранить">
                <PanelIcon name="save" className="size-5" />
              </AdminButton>
              <AdminButton fill>
                <PanelIcon name="send" />
                Опубликовать
              </AdminButton>
            </span>
          </Plate>
        </Card>
      </Band>

      <Band name="Выбор">
        <Card name="Сегмент">
          <Plate>
            <Row>
              <Name label="Ширина" />
              <Segment
                value={segment}
                onChange={setSegment}
                options={[
                  { id: "axis", label: "Ось" },
                  { id: "fill", label: "Во всю" },
                ]}
              />
            </Row>
          </Plate>
        </Card>

        <Card name="Ориентация">
          <Plate>
            <Row>
              <Name label="Ориентация" />
              <IconPick
                value={orient}
                onChange={setOrient}
                options={[
                  { id: "square", icon: "square" },
                  { id: "portrait", icon: "rectangle-vertical" },
                  { id: "landscape", icon: "rectangle-horizontal" },
                ]}
              />
            </Row>
          </Plate>
        </Card>

        <Card name="Фит">
          <Plate>
            <Row>
              <Name label="Фит" />
              <IconPick
                value={fit}
                onChange={setFit}
                options={[
                  { id: "left", icon: "align-start-vertical" },
                  { id: "center", icon: "align-center-vertical" },
                  { id: "right", icon: "align-end-vertical" },
                ]}
              />
            </Row>
          </Plate>
        </Card>

        <Card name="Выравнивание">
          <Plate>
            <Row>
              <Name label="Выравнивание" />
              <IconPick
                value={align}
                onChange={setAlign}
                options={[
                  { id: "left", icon: "align-left" },
                  { id: "center", icon: "align-center" },
                  { id: "right", icon: "align-right" },
                  { id: "justify", icon: "align-justify" },
                ]}
              />
            </Row>
          </Plate>
        </Card>

        <Card name="Стык">
          <Plate>
            <Row>
              <Name label="Тип стыка" />
              <Segment
                value={join}
                onChange={setJoin}
                options={(["miter", "round", "bevel"] as const).map((id) => ({
                  id,
                  label: id,
                  glyph: <PickGlyph name={`join-${id}`} />,
                }))}
              />
            </Row>
          </Plate>
        </Card>

        <Card name="Порядок">
          <Plate>
            <Row>
              <Name label="Порядок" />
              <Segment
                value={order}
                onChange={setOrder}
                options={(["start", "center", "end"] as const).map((id) => ({
                  id,
                  label: id,
                  glyph: <PickGlyph name={`order-${id}`} />,
                }))}
              />
            </Row>
          </Plate>
        </Card>

        <Card name="Якорь">
          <Plate>
            <Row layout="stack">
              <span className="flex h-6 w-full items-center">
                <Name label="Якорь" />
              </span>
              <AnchorPick value={anchor} onChange={setAnchor} />
            </Row>
          </Plate>
        </Card>

        <Card name="Меню">
          <Plate>
            <Row>
              <Name label="Кромка" />
              <span className="flex items-center gap-1 text-white">
                {menu}
                <PanelIcon name="chevrons-up-down" className="size-5" />
              </span>
            </Row>
            <div className="overflow-hidden rounded-lg border border-white">
              <Menu options={["Мягкая", "Круглая", "Острая"]} value={menu} onChange={setMenu} />
            </div>
          </Plate>
        </Card>
      </Band>

      <Band name="Набор">
        <Card name="Чипы">
          <Plate>
            <Row>
              <Name label="Dates" />
              <ChoiceChips value={dates} options={["Day", "Week", "Month"]} onChange={setDates} />
            </Row>
          </Plate>
        </Card>

        <Card name="Зазоры">
          <Plate>
            <Row layout="wrap">
              <span className="flex h-8 items-center">
                <Name label="Зазоры" />
              </span>
              <GapChips value={gaps} onChange={setGaps} />
            </Row>
          </Plate>
        </Card>

        <Card name="Пропуски">
          <Plate>
            <Row layout="wrap">
              <span className="flex h-8 items-center">
                <Name label="Пропуски" />
              </span>
              <span className="ml-auto flex flex-col gap-1 py-1">
                {[0, 1].map((row) => (
                  <span key={row} className="flex max-w-full flex-wrap justify-end gap-1">
                    {Array.from({ length: 4 }, (_, col) => {
                      const index = row * 4 + col;
                      const off = skips[index];
                      return (
                        <button
                          key={col}
                          type="button"
                          aria-pressed={off}
                          onClick={() => setSkips((current) => current.map((item, at) => (at === index ? !item : item)))}
                          className={skipCellClass(off)}
                        />
                      );
                    })}
                  </span>
                ))}
              </span>
            </Row>
            <Row>
              <span>Перемешать</span>
              <button
                type="button"
                aria-label="Перемешать"
                onClick={() => setSkips(Array.from({ length: 8 }, () => Math.random() < 0.35))}
                className="flex size-6 items-center justify-center rounded text-white transition-[box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white motion-reduce:transition-none"
              >
                <PanelIcon name="rotate-ccw" className="size-5" />
              </button>
            </Row>
          </Plate>
        </Card>
      </Band>

      <Band name="Цвет">
        <Card name="Цвет">
          <Plate>
            <Row>
              <Name label="Карточка" />
              <span className="flex items-center gap-2">
                <ValueField
                  value={String(opacity)}
                  unit="%"
                  current={opacity}
                  min={0}
                  max={100}
                  onCommit={(next) => {
                    const parsed = Number(next);
                    if (Number.isFinite(parsed)) setOpacity(parsed);
                  }}
                />
                <ValueField
                  value={hex}
                  unit="HEX"
                  onCommit={(next) => setHex(next.replace("#", "").toUpperCase())}
                />
                <span aria-hidden className="size-6 rounded" style={{ background: `#${hex}` }} />
              </span>
            </Row>
          </Plate>
        </Card>

        <Card name="Пикер">
          <section className="flex w-[296px] shrink-0 flex-col gap-1.5 rounded-2xl bg-white p-2 text-black">
            <header className="flex h-4 items-center gap-1 px-1">
              <PanelIcon name="palette" className="size-5" />
              <span className="text-[14px] leading-4">Палитра</span>
            </header>
            <ColorPicker
              color={color}
              onChange={setColor}
              format={format}
              onFormat={setFormat}
              target={target}
              targets={["Фон", "Карточка", "Обводка", "Текст"]}
              onTarget={setTarget}
            />
          </section>
        </Card>
      </Band>

      <Band name="Подпись">
        <Card name="В виде ряда">
          <Plate>
            <Row>
              <RowHint text="Сторона минус отступы слева и справа">
                <span className="decoration-1 underline-offset-[3px] group-hover/row:underline">Ширина</span>
              </RowHint>
              <span className="text-white/50">172 px</span>
            </Row>
          </Plate>
        </Card>

        <Card name="Хоткеи">
          <Plate>
            <Row>
              <span className="decoration-1 underline-offset-[3px] group-hover/row:underline">Скрыть бар</span>
              <HideDockKeys />
            </Row>
          </Plate>
        </Card>

        <Card name="Вне ряда">
          <Plate hug>
            <p className="flex h-4 items-center px-1 text-[14px] leading-4 whitespace-nowrap text-black/50">
              Сторона минус отступы слева и справа
            </p>
          </Plate>
        </Card>

        <Card name="Тост">
          <Toast text="Отменено · Сторона" detail="1" />
        </Card>
      </Band>

      <Band name="Вход">
        <Card name="Пароль">
          <Plate hug>
            <PasswordField />
          </Plate>
        </Card>
        <Card name="Неверный пароль">
          <Plate hug>
            <PasswordField error />
            <p className={`px-1 text-[14px] leading-4 ${dangerTextClass}`}>Неверный пароль</p>
          </Plate>
        </Card>
        <Card name="Код">
          <Plate hug>
            <CodeField />
            <p className="px-1 text-[14px] leading-4 text-black/50">Введите код</p>
          </Plate>
        </Card>
        <Card name="Неверный код">
          <Plate hug>
            <CodeField error />
            <p className={`px-1 text-[14px] leading-4 ${dangerTextClass}`}>Неверный код</p>
          </Plate>
        </Card>
      </Band>

      <Band name="Поле">
        <Card name="Радио">
          <Plate hug>
            <RadioSpecimen />
          </Plate>
        </Card>
        <Card name="Флажки">
          <Plate hug>
            <CheckboxSpecimen />
          </Plate>
        </Card>
        <Card name="Комбобокс">
          <Plate hug>
            <ComboboxSpecimen />
          </Plate>
        </Card>
        <Card name="Дата">
          <Plate hug>
            <DateSpecimen />
          </Plate>
        </Card>
        <Card name="Месяц">
          <Plate hug>
            <MonthSpecimen />
          </Plate>
        </Card>
      </Band>
      </Layer>

      <Layer id="organisms" active={layerFilter} name="Организмы">
      <Band name="Панель">
        <Card name="Параметры">
          <ParametersSpecimen />
        </Card>
      </Band>
      <Band name="Док">
        <Card name="Закрыт">
          <SceneDock state="closed" />
        </Card>
        <Card name="Открыт">
          <SceneDock state="open" />
        </Card>
        <Card name="Поиск">
          <SceneDock state="search" />
        </Card>
        <Card name="Скопировано">
          <SceneDock state="open" done />
        </Card>
      </Band>

      <Band name="Список">
        <Card name="Ряд">
          <Plate hug>
            <ProjectRow {...PROJECTS[2]} alone />
          </Plate>
        </Card>
        <Card name="Удалён">
          <Plate hug>
            <ProjectRow {...PROJECTS[5]} alone />
          </Plate>
        </Card>
        <Card name="На сайте">
          <ProjectWindow status="на сайте" />
        </Card>
        <Card name="Есть изменения">
          <ProjectWindow status="на сайте · есть изменения" />
        </Card>
        <Card name="Удаление">
          <ProjectWindow status="на сайте" deleting />
        </Card>
        <Card name="Список">
          <Plate hug>
            <ProjectList />
          </Plate>
        </Card>
        <Card name="Меню проекта">
          <Plate hug>
            <ProjectMenuSpecimen />
          </Plate>
        </Card>
        <Card name="Текст">
          <Plate hug>
            <TextSpecimen />
          </Plate>
        </Card>
      </Band>

      <Band name="Медиа">
        <Card name="Добавить медиа">
          <Plate hug>
            <span className="flex items-start gap-2">
              <AddPhoto />
              <AddPhoto progress={62} index={2} total={8} />
              <AddPhoto empty />
              <AddPhoto empty progress={62} index={2} total={8} />
            </span>
          </Plate>
        </Card>
        <Card name="Фото">
          <Plate hug>
            <PhotoRow />
          </Plate>
        </Card>
      </Band>

      <Card name="Кредит">
        <Plate hug>
          <Credit />
        </Plate>
      </Card>

      <Band name="Окна">
        <div className="flex flex-col gap-2">
          <h4 className="px-1 text-[14px] leading-4 text-white/50">Кривая</h4>
          <MotionWindow type={motion} onType={setMotion} curve={coords} onCurve={setCoords} spring={spring} onSpring={setSpring} />
        </div>

        <div className="flex flex-col gap-2">
          <h4 className="px-1 text-[14px] leading-4 text-white/50">Пружина</h4>
          <MotionWindow type={physics} onType={setPhysics} curve={coords} onCurve={setCoords} spring={spring} onSpring={setSpring} />
        </div>

        <div className="flex w-full flex-col gap-2">
          <h4 className="px-1 text-[14px] leading-4 text-white/50">Таймлайн</h4>
          <TimelineSpecimen />
        </div>

        <div className="flex flex-col gap-2">
          <h4 className="px-1 text-[14px] leading-4 text-white/50">Ось</h4>
          <AxisWindow
            points={points}
            onPoints={setPoints}
            handles={handles}
            onHandles={setHandles}
            selected={axisAt}
            onSelect={setAxisAt}
            style={axisStyle}
            onStyle={(style) => {
              setAxisStyle(style);
              setHandles(points.map(() => (style === "corner" ? [0, 0] : null)));
            }}
          />
        </div>
      </Band>
      </Layer>
      </div>
    </main>
    </KitQueryContext.Provider>
  );
}
