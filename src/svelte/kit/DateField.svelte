<script lang="ts">
  import FloatingMenu from "./FloatingMenu.svelte";
  import { menuHoverClass } from "./tokens";

  export interface CalendarDate {
    year: number;
    month: number;
    day: number;
  }

  const MONTHS = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"] as const;
  const MONTH_TITLES = [
    "Январь",
    "Февраль",
    "Март",
    "Апрель",
    "Май",
    "Июнь",
    "Июль",
    "Август",
    "Сентябрь",
    "Октябрь",
    "Ноябрь",
    "Декабрь",
  ] as const;
  const WEEKDAYS = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"] as const;
  const YEAR_MIN = 1900;
  const YEAR_MAX = 2100;

  interface Props {
    label: string;
    value: CalendarDate;
    open?: boolean;
    onChange?: (next: CalendarDate) => void;
    onOpenChange?: (open: boolean) => void;
  }

  let {
    label,
    value,
    open = $bindable(false),
    onChange,
    onOpenChange,
  }: Props = $props();

  const fieldId = `sp-date-${Math.random().toString(36).slice(2, 9)}`;

  let anchorEl = $state<HTMLSpanElement | null>(null);
  let yearScrollerEl = $state<HTMLSpanElement | null>(null);
  let yearFade = $state({ top: 0, bottom: 0 });
  let editing = $state(false);
  let draft = $state("");
  let face = $state<"days" | "months" | "years">("days");
  let viewYear = $state(2026);
  let viewMonth = $state(1);

  const formatted = $derived(
    `${String(value.day).padStart(2, "0")}.${String(value.month).padStart(2, "0")}.${value.year}`,
  );

  function parseDate(raw: string): CalendarDate | null {
    const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(raw);
    if (!match) return null;
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
      return null;
    }
    return { year, month, day };
  }

  $effect(() => {
    const parsed = parseDate(draft);
    if (
      !parsed ||
      parsed.year !== value.year ||
      parsed.month !== value.month ||
      parsed.day !== value.day
    ) {
      draft = formatted;
    }
    viewYear = value.year;
    viewMonth = value.month;
    face = "days";
  });

  function syncYearFade() {
    const el = yearScrollerEl;
    if (!el) return;
    const top = Math.min(12, Math.max(0, el.scrollTop));
    const bottom = Math.min(16, Math.max(0, el.scrollHeight - el.clientHeight - el.scrollTop));
    if (yearFade.top === top && yearFade.bottom === bottom) return;
    yearFade = { top, bottom };
  }

  const yearMask = $derived(
    yearFade.top === 0 && yearFade.bottom === 0
      ? undefined
      : `linear-gradient(to bottom, ${yearFade.top ? "transparent" : "black"} 0, black ${yearFade.top}px, black calc(100% - ${yearFade.bottom}px), ${yearFade.bottom ? "transparent" : "black"} 100%)`,
  );

  $effect(() => {
    if (face !== "years" || !yearScrollerEl) return;
    const current = yearScrollerEl.querySelector<HTMLElement>("[aria-pressed='true']");
    if (current) {
      const top =
        current.getBoundingClientRect().top -
        yearScrollerEl.getBoundingClientRect().top +
        yearScrollerEl.scrollTop;
      yearScrollerEl.scrollTop = top - (yearScrollerEl.clientHeight - current.offsetHeight) / 2;
    }
    syncYearFade();
  });

  function setOpen(next: boolean) {
    open = next;
    onOpenChange?.(next);
    if (!next) face = "days";
  }

  const weeks = $derived.by(() => {
    const start = (new Date(viewYear, viewMonth - 1, 1).getDay() + 6) % 7;
    const count = new Date(viewYear, viewMonth, 0).getDate();
    const cells: (number | null)[] = [
      ...Array<null>(start).fill(null),
      ...Array.from({ length: count }, (_, idx) => idx + 1),
    ];
    while (cells.length % 7 !== 0) cells.push(null);
    const rows: (number | null)[][] = [];
    for (let idx = 0; idx < cells.length; idx += 7) {
      rows.push(cells.slice(idx, idx + 7));
    }
    return rows;
  });

  const yearRows = $derived.by(() => {
    const min = Math.min(YEAR_MIN, viewYear);
    const max = Math.max(YEAR_MAX, viewYear);
    const rows: number[][] = [];
    for (let next = min; next <= max; next += 4) {
      rows.push([0, 1, 2, 3].map((step) => next + step).filter((y) => y <= max));
    }
    return rows;
  });

  const monthRows = [MONTHS.slice(0, 4), MONTHS.slice(4, 8), MONTHS.slice(8, 12)] as const;
</script>

<span class="block w-full">
  <span
    bind:this={anchorEl}
    class="flex h-8 items-center justify-between gap-2 rounded-lg bg-black px-1 text-[14px] leading-4 text-white"
  >
    <label for={fieldId} class="shrink-0">{label}</label>
    <span class="flex items-center gap-1">
      <span class="group/value relative inline-flex h-4 items-center">
        <span
          class={`font-mono text-[14px] leading-4 whitespace-nowrap text-white decoration-1 underline-offset-[3px] group-hover/value:underline ${
            editing ? "underline" : ""
          }`}
        >
          {draft || " "}
        </span>
        <input
          id={fieldId}
          value={draft}
          inputmode="numeric"
          spellcheck="false"
          autocomplete="off"
          aria-label={label}
          onfocus={() => {
            editing = true;
          }}
          oninput={(event) => {
            const next = event.currentTarget.value;
            draft = next;
            const parsed = parseDate(next);
            if (parsed) onChange?.(parsed);
          }}
          onblur={() => {
            editing = false;
            if (!parseDate(draft)) draft = formatted;
          }}
          class="absolute inset-0 w-full appearance-none border-0 bg-transparent p-0 text-right font-mono text-[14px] leading-none text-transparent caret-white outline-none"
        />
      </span>

      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Закрыть календарь" : "Открыть календарь"}
        onclick={() => setOpen(!open)}
        class={`flex size-6 shrink-0 items-center justify-center rounded transition-[color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
          open
            ? "bg-white text-black"
            : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"
        }`}
      >
        <svg viewBox="0 0 16 16" class="size-4" aria-hidden="true">
          <rect
            x="1.75"
            y="2.75"
            width="12.5"
            height="11.5"
            rx="1.5"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          />
          <path d="M1.75 6.25H14.25" fill="none" stroke="currentColor" stroke-width="1.5" />
          <path d="M5 1.25V4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
          <path d="M11 1.25V4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
        </svg>
      </button>
    </span>
  </span>

  <FloatingMenu {open} anchor={anchorEl} onClose={() => setOpen(false)}>
    <span
      class="flex w-full flex-col bg-black p-1"
      role="group"
      aria-label={`${MONTH_TITLES[viewMonth - 1]} ${viewYear}`}
    >
      <span class="flex h-6 items-center justify-between text-[14px] leading-4">
        <button
          type="button"
          aria-pressed={face === "months"}
          aria-label="Выбор месяца"
          onclick={() => {
            face = face === "months" ? "days" : "months";
          }}
          class={`flex h-6 px-2 items-center justify-center rounded transition-shadow duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
            face === "months"
              ? "bg-white text-black"
              : `text-white/50 fine-hover:hover:text-white ${menuHoverClass}`
          }`}
        >
          {MONTH_TITLES[viewMonth - 1]}
        </button>

        <button
          type="button"
          aria-pressed={face === "years"}
          aria-label="Выбор года"
          onclick={() => {
            face = face === "years" ? "days" : "years";
          }}
          class={`flex h-6 px-2 items-center justify-center rounded font-mono transition-shadow duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${
            face === "years"
              ? "bg-white text-black"
              : `text-white/50 fine-hover:hover:text-white ${menuHoverClass}`
          }`}
        >
          {viewYear}
        </button>
      </span>

      {#if face === "months"}
        {#each monthRows as names (names[0])}
          <span class="flex">
            {#each names as name (name)}
              {@const nextMonth = MONTHS.indexOf(name) + 1}
              {@const on = nextMonth === viewMonth}
              <button
                type="button"
                aria-pressed={on}
                onclick={() => {
                  viewMonth = nextMonth;
                  face = "days";
                }}
                class={`h-6 flex-1 rounded text-[14px] leading-4 ${
                  on ? "bg-white text-black" : `text-white ${menuHoverClass}`
                }`}
              >
                {name}
              </button>
            {/each}
          </span>
        {/each}
      {:else if face === "years"}
        <span
          bind:this={yearScrollerEl}
          onscroll={syncYearFade}
          style:mask-image={yearMask}
          style:-webkit-mask-image={yearMask}
          class="flex h-[96px] flex-col overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {#each yearRows as rowYears (rowYears[0])}
            <span class="flex shrink-0">
              {#each rowYears as nextYear (nextYear)}
                {@const on = nextYear === viewYear}
                <button
                  type="button"
                  aria-pressed={on}
                  onclick={() => {
                    viewYear = nextYear;
                    face = "days";
                  }}
                  class={`h-6 flex-1 rounded font-mono text-[14px] leading-4 ${
                    on ? "bg-white text-black" : `text-white ${menuHoverClass}`
                  }`}
                >
                  {nextYear}
                </button>
              {/each}
            </span>
          {/each}
        </span>
      {:else}
        <span class="flex">
          {#each WEEKDAYS as wd (wd)}
            <span class="flex h-4 flex-1 items-center justify-center text-[11px] leading-3 text-white/50">
              {wd}
            </span>
          {/each}
        </span>
        {#each weeks as week, wIdx (wIdx)}
          <span class="flex">
            {#each week as day, dIdx (`${wIdx}-${dIdx}`)}
              {@const on =
                day !== null &&
                viewYear === value.year &&
                viewMonth === value.month &&
                day === value.day}
              <span class="flex h-6 flex-1">
                {#if day !== null}
                  <button
                    type="button"
                    onclick={() => {
                      onChange?.({ year: viewYear, month: viewMonth, day });
                      setOpen(false);
                    }}
                    class={`h-full w-full rounded text-[14px] leading-4 ${
                      on ? "bg-white text-black" : `text-white ${menuHoverClass}`
                    }`}
                  >
                    {day}
                  </button>
                {/if}
              </span>
            {/each}
          </span>
        {/each}
      {/if}
    </span>
  </FloatingMenu>
</span>
