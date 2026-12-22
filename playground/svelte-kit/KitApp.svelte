<script lang="ts">
  import { reveal } from "../../src/svelte/kit/transitions";
  import ScrubButton from "../../src/svelte/kit/ScrubButton.svelte";
  import IconGallery from "./IconGallery.svelte";
  import {
    PANEL_VERSION,
    TransitionPlayer,
    readPanelTheme,
    subscribePanelTheme,
    writePanelTheme,
    type AxisHandle,
    type CubicBezier,
    type PanelTheme,
    type PanelIconName,
    type PlayerClipsChange,
    type PlayerSegment,
    type PlayerSetting,
    type SettingAnchor,
    type SettingXAnchor,
    type SpringConfig,
  } from "../../src/core";
  import {
    AnchorPick,
    AxisEditor,
    CheckboxList,
    CodeField,
    ColorPicker,
    Combobox,
    DateField,
    FloatingMenu,
    GapChips,
    Menu,
    MonthField,
    MotionWindow,
    NumberStepper,
    PairField,
    PanelIcon,
    RadioGroup,
    Row,
    Section,
    Segment,
    SettingsPanel,
    SettingsTimeline,
    SkipCells,
    Sortable,
    StrokeJoin,
    Switch,
    TextField,
    Track,
    ValueField,
    dangerTextClass,
    trimNum,
    type EasingTarget,
    type SpringTarget,
    type SvelteSettingsGroup,
  } from "../../src/svelte";
  import AdminDemo from "./AdminDemo.svelte";
  import type { StrokeJoinValue } from "../../src/svelte/kit/StrokeJoin.svelte";

  type KitLayer = "all" | "foundation" | "atoms" | "organisms" | "scene" | "admin";
  type CurveTuple = [number, number, number, number];
  type SpringValues = { stiffness: number; damping: number; mass: number };
  type MotionMode = "easing" | "physics";
  type ColorFormat = "hex" | "rgb";
  type AxisEditorPoint = { x: number; y: number };
  type AxisLineStyle = "corner" | "smooth";

  interface SceneSettings extends Record<string, unknown> {
    size: number;
    radius: number;
    padX: number;
    padY: number;
    anchor: SettingAnchor;
    color: string;
    opacity: number;
    elevated: boolean;
    duration: number;
    title: string;
    note: string;
    gapX: number;
    gapY: number;
    timelineTotal: number;
    phaseIn: number;
    phaseInStart: number;
    phaseMove: number;
    phaseMoveStart: number;
    phaseOut: number;
    phaseOutStart: number;
    easings: Record<string, CubicBezier>;
    springs: Record<string, SpringConfig>;
  }

  const SCENE_PANEL_ID = "svelte-kit-scene";

  const LAYER_OPTIONS = [
    { value: "all", label: "Все" },
    { value: "foundation", label: "Основа" },
    { value: "atoms", label: "Атомы" },
    { value: "organisms", label: "Организмы" },
    { value: "scene", label: "Сцена" },
    { value: "admin", label: "Админка" },
  ] as const;

  const THEME_OPTIONS = [
    { value: "light", icon: "sun" as const, ariaLabel: "Светлая тема" },
    { value: "dark", icon: "moon" as const, ariaLabel: "Тёмная тема" },
  ] as const;

  const colorRoles = [
    { name: "Ink", token: "--color-black", desc: "Текст, капсулы", tone: "bg-black text-white" },
    { name: "Paper", token: "--color-white", desc: "Окна, поля", tone: "bg-white text-black inset-ring inset-ring-black/15" },
    { name: "Stage", token: "--sp-stage", desc: "Фон стенда", tone: "bg-[var(--sp-stage)] text-[color:var(--sp-on-stage)]" },
    { name: "Danger", token: "--sp-danger", desc: "Удаление", tone: "bg-[var(--sp-danger)] text-[color:var(--sp-on-danger)]" },
  ] as const;
  const opacitySteps = [
    { label: "Вторая строка", value: 75 },
    { label: "Единицы", value: 50 },
    { label: "Превью", value: 25 },
  ];
  const roleHex = $derived.by(() => {
    const css = getComputedStyle(document.documentElement);
    const ink = theme === "dark" ? "--sp-paper" : "--sp-ink";
    const paper = theme === "dark" ? "--sp-ink" : "--sp-paper";
    return colorRoles.map(({ token }) => css.getPropertyValue(
      token === "--color-black" ? ink : token === "--color-white" ? paper : token,
    ).trim().toUpperCase());
  });

  function makeSceneDefaults(): SceneSettings {
    return {
      size: 204,
      radius: 24,
      padX: 16,
      padY: 16,
      anchor: "center",
      color: "#1F5EFF",
      opacity: 92,
      elevated: true,
      duration: 420,
      title: "Svelte 5 Scene",
      note: "Живая карточка реагирует на все параметры схемы.",
      gapX: 8,
      gapY: 6,
      timelineTotal: 900,
      phaseIn: 240,
      phaseInStart: 0,
      phaseMove: 360,
      phaseMoveStart: 180,
      phaseOut: 260,
      phaseOutStart: 520,
      easings: {
        card: { x1: 0.23, y1: 1, x2: 0.32, y2: 1 },
      },
      springs: {
        bounce: { stiffness: 320, damping: 24, mass: 1 },
      },
    };
  }

  const SCENE_DEFAULTS: SceneSettings = makeSceneDefaults();

  const SCENE_AXIS_DEFAULTS: readonly AxisEditorPoint[] = [
    { x: 0, y: 0.8 },
    { x: 0.45, y: 0.25 },
    { x: 1, y: 0.55 },
  ];

  // Global kit chrome state
  let activeLayer = $state<KitLayer>(location.hash === "#icons" ? "foundation" : "all");
  let searchQuery = $state("");
  let searchInput: HTMLInputElement;
  let theme = $state<PanelTheme>(readPanelTheme(SCENE_PANEL_ID));

  $effect(() => {
    return subscribePanelTheme(SCENE_PANEL_ID, () => {
      theme = readPanelTheme(SCENE_PANEL_ID);
    });
  });

  $effect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = theme;
    }
  });

  function setTheme(next: PanelTheme) {
    theme = next;
    writePanelTheme(SCENE_PANEL_ID, next);
  }

  // Atoms state
  let idleValue = $state(16);
  let changedValue = $state(48);
  let hintValue = $state(24);
  let paddingPx = $state(24);
  let durationMs = $state(320);
  let columnsCount = $state(4);
  let singleTrack = $state(60);
  let rangeFrom = $state(25);
  let rangeTo = $state(75);
  let switchOn = $state(true);
  let textMode = $state("grid");
  let alignMode = $state("center");
  let anchor3x3 = $state<SettingAnchor>("center");
  let anchor1x3 = $state<SettingXAnchor>("center");
  let inlineMenuValue = $state("easeOutQuart");
  let floatingMenuValue = $state("normal");
  let floatingMenuOpen = $state(false);
  let menuTriggerEl = $state<HTMLButtonElement | null>(null);

  // Atoms: Text & Pairs
  let singleLineText = $state("Заголовок сцены");
  let multiLineText = $state("Многострочное поле с плавной прокруткой и сбросом к исходному значению.");
  let pairGapX = $state(16);
  let pairGapY = $state(12);
  let pairPadX = $state(24);
  let pairPadY = $state(20);

  // Atoms: Chips, SkipCells, StrokeJoin
  let gapChipsValue = $state("4, 8, 16, 24");
  let skipCellsValue = $state("1 3; 0 4; 2");
  let strokeJoinValue = $state<StrokeJoinValue>("round");
  let orientValue = $state("square");
  let fitValue = $state("center");
  let orderValue = $state("start");
  let scrubOpen = $state(true);
  let scrubValue = $state(220);
  let leadMs = $state(0);
  let curveButtonOn = $state(false);
  let actionOn = $state(false);
  let chipValue = $state("Week");
  let colorOpacity = $state(92);
  let colorHex = $state("1F5EFF");
  let weightFrom = $state(400);
  let weightTo = $state(700);
  let weightOpen = $state(true);
  let quad = $state([0.23, 1, 0.32, 1]);
  let tri = $state([16, 24, 8]);
  let passwordValue = $state("");
  let passwordShow = $state(false);
  let passwordError = $state(false);

  // Let CSS balance the examples once, then keep controls in their column as they expand.
  function pinColumns(container: HTMLElement) {
    function balance() {
      const cards = Array.from(container.querySelectorAll<HTMLElement>(":scope > article"));
      for (const card of cards) card.style.removeProperty("break-before");
      const starts = cards.filter((card, i) => i > 0 && card.offsetLeft > cards[i - 1].offsetLeft);
      for (const card of starts) card.style.breakBefore = "column";
    }

    balance();
    const observer = new MutationObserver(balance);
    observer.observe(container, { childList: true });
    window.addEventListener("resize", balance);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", balance);
    };
  }

  function attachMenuTrigger(node: HTMLButtonElement) {
    menuTriggerEl = node;
    return () => {
      if (menuTriggerEl === node) menuTriggerEl = null;
    };
  }

  const floatingMenuItems = $derived([
    { id: "normal", label: "Обычный режим", icon: "sliders-horizontal" as const },
    { id: "compact", label: "Компактный вид", icon: "layout-grid" as const },
    { id: "grid", label: "Показать сетку", icon: "grid-3x3" as const },
    { id: "reset", label: "Сбросить всё", icon: "rotate-ccw" as const, tone: "danger" as const },
  ]);

  // Organisms state
  let sectionOpen = $state(true);
  let sectionGap = $state(16);
  let sectionCols = $state(3);
  let sectionSnap = $state(true);

  let sortDemoOrder = $state(["gap", "cols", "radius", "snap"]);
  let sortDemoGap = $state(16);
  let sortDemoCols = $state(3);
  let sortDemoRadius = $state(12);
  let sortDemoSnap = $state(true);

  let pickerColor = $state("#E85D2A");
  let pickerAlpha = $state(0.85);
  let pickerFormat = $state<ColorFormat>("hex");

  let motionMode = $state<MotionMode>("easing");
  let motionCurve = $state<CurveTuple>([0.23, 1, 0.32, 1]);
  let motionSpring = $state<SpringValues>({ stiffness: 300, damping: 24, mass: 1 });

  let axisPoints = $state<AxisEditorPoint[]>([
    { x: 0, y: 0.78 },
    { x: 0.5, y: 0.22 },
    { x: 1, y: 0.52 },
  ]);
  let axisHandles = $state<AxisHandle[]>([]);
  let axisSelected = $state(1);
  let axisLineStyle = $state<AxisLineStyle>("smooth");

  // Organisms: Timeline demo backed by a real TransitionPlayer
  const TIMELINE_DEFAULTS = {
    total: 900,
    segments: [
      { value: 240, start: 0 },
      { value: 360, start: 180 },
      { value: 260, start: 520 },
    ],
  } as const;

  let timelineTotal = $state<number>(TIMELINE_DEFAULTS.total);
  let timelineSegments = $state<PlayerSegment[]>([
    { id: "enter", caption: "Вход", kind: "phase", max: 600, value: 240, start: 0 },
    { id: "shift", caption: "Сдвиг", kind: "phase", max: 800, value: 360, start: 180 },
    { id: "settle", caption: "Финиш", kind: "phase", max: 600, value: 260, start: 520 },
  ]);

  let tlDots = $state<(HTMLSpanElement | null)[]>([null, null, null]);

  function attachTimelineDot(index: number) {
    return (node: HTMLSpanElement) => {
      tlDots[index] = node;
      return () => {
        if (tlDots[index] === node) tlDots[index] = null;
      };
    };
  }

  const demoTimelinePlayer = new TransitionPlayer({
    id: "kit-timeline-demo",
    build: () => {
      const animations: Animation[] = [];
      const phases: number[] = [];
      const segs = timelineSegments;
      let maxEnd = timelineTotal;

      segs.forEach((seg, idx) => {
        const el = tlDots[idx];
        const delay = seg.start ?? 0;
        const duration = Math.max(10, seg.value);
        maxEnd = Math.max(maxEnd, delay + duration);
        if (el && typeof el.animate === "function") {
          animations.push(
            el.animate(
              [
                { transform: "translateX(0px) scale(0.85)", opacity: 0.35 },
                { transform: "translateX(132px) scale(1)", opacity: 1 },
              ],
              {
                duration,
                delay,
                fill: "both",
                easing: "cubic-bezier(0.23, 1, 0.32, 1)",
              },
            ),
          );
          phases.push(idx);
        }
      });

      return { animations, phases, totalMs: Math.max(10, maxEnd) };
    },
  });

  $effect(() => {
    void timelineTotal;
    void timelineSegments;
    void tlDots[0];
    void tlDots[1];
    void tlDots[2];
    demoTimelinePlayer.rebuild();
  });

  $effect(() => {
    return () => {
      demoTimelinePlayer.dispose();
    };
  });

  function handleTimelineChange(next: PlayerClipsChange) {
    timelineTotal = next.total;
    timelineSegments = timelineSegments.map((seg, idx) => ({
      ...seg,
      value: next.durations[idx] ?? seg.value,
      start: next.starts[idx] ?? seg.start,
    }));
  }

  // Scene live state driven by real schema-driven <SettingsPanel>
  let sceneSettings = $state<SceneSettings>(makeSceneDefaults());
  let scenePulse = $state(false);
  let sceneAxisPoints = $state<AxisEditorPoint[]>(
    SCENE_AXIS_DEFAULTS.map((pt) => ({ ...pt })),
  );
  let sceneAxisHandles = $state<AxisHandle[]>([]);
  let sceneAxisSelected = $state(1);
  let sceneAxisLineStyle = $state<AxisLineStyle>("smooth");

  let scenePhaseEls = $state<(HTMLSpanElement | null)[]>([null, null, null]);

  function attachScenePhase(index: number) {
    return (node: HTMLSpanElement) => {
      scenePhaseEls[index] = node;
      return () => {
        if (scenePhaseEls[index] === node) scenePhaseEls[index] = null;
      };
    };
  }

  const scenePlayer = new TransitionPlayer({
    id: "kit-scene-transition",
    build: () => {
      const s = sceneSettings;
      const curve = s.easings.card ?? { x1: 0.23, y1: 1, x2: 0.32, y2: 1 };
      const easing = `cubic-bezier(${curve.x1}, ${curve.y1}, ${curve.x2}, ${curve.y2})`;
      const specs = [
        { el: scenePhaseEls[0], delay: s.phaseInStart, duration: s.phaseIn },
        { el: scenePhaseEls[1], delay: s.phaseMoveStart, duration: s.phaseMove },
        { el: scenePhaseEls[2], delay: s.phaseOutStart, duration: s.phaseOut },
      ];
      const animations: Animation[] = [];
      const phases: number[] = [];
      let maxEnd = s.timelineTotal;

      specs.forEach((spec, idx) => {
        const dur = Math.max(10, spec.duration);
        const del = Math.max(0, spec.delay);
        maxEnd = Math.max(maxEnd, del + dur);
        if (spec.el && typeof spec.el.animate === "function") {
          animations.push(
            spec.el.animate(
              [
                { transform: "scaleX(0.18)", opacity: 0.35 },
                { transform: "scaleX(1)", opacity: 1 },
              ],
              {
                duration: dur,
                delay: del,
                fill: "both",
                easing,
              },
            ),
          );
          phases.push(idx);
        }
      });

      return { animations, phases, totalMs: Math.max(10, maxEnd) };
    },
  });

  $effect(() => {
    void sceneSettings.timelineTotal;
    void sceneSettings.phaseIn;
    void sceneSettings.phaseInStart;
    void sceneSettings.phaseMove;
    void sceneSettings.phaseMoveStart;
    void sceneSettings.phaseOut;
    void sceneSettings.phaseOutStart;
    void sceneSettings.easings;
    void scenePhaseEls[0];
    void scenePhaseEls[1];
    void scenePhaseEls[2];
    scenePlayer.rebuild();
  });

  $effect(() => {
    return () => {
      scenePlayer.dispose();
    };
  });

  const sceneGroups: readonly SvelteSettingsGroup<SceneSettings>[] = [
    {
      id: "geometry",
      icon: "proportions",
      title: { ru: "Геометрия", en: "Geometry" },
      sections: [
        {
          title: { ru: "Геометрия", en: "Geometry" },
          untitled: true,
          settings: [
            {
              key: "size",
              label: { ru: "Размер", en: "Size" },
              min: 140,
              max: 280,
              step: 4,
              unit: "px",
              scrub: true,
            },
            {
              key: "radius",
              label: { ru: "Радиус", en: "Radius" },
              min: 0,
              max: 96,
              step: 2,
              unit: "px",
              scrub: true,
            },
          ],
          pairs: [
            {
              label: { ru: "Отступы", en: "Padding" },
              fields: [
                {
                  key: "padX",
                  ariaLabel: { ru: "Отступ X", en: "Padding X" },
                  icon: "padX",
                  min: 8,
                  max: 40,
                  step: 2,
                  unit: "px",
                },
                {
                  key: "padY",
                  ariaLabel: { ru: "Отступ Y", en: "Padding Y" },
                  icon: "padY",
                  min: 8,
                  max: 40,
                  step: 2,
                  unit: "px",
                },
              ],
            },
          ],
          anchors: [
            {
              key: "anchor",
              label: { ru: "Якорь", en: "Anchor" },
            },
          ],
        },
      ],
    },
    {
      id: "style",
      icon: "palette",
      title: { ru: "Стиль", en: "Style" },
      sections: [
        {
          title: { ru: "Стиль", en: "Style" },
          untitled: true,
          colors: [
            {
              key: "color",
              opacityKey: "opacity",
              label: { ru: "Цвет", en: "Color" },
            },
          ],
          toggles: [
            {
              key: "elevated",
              label: { ru: "Тень", en: "Shadow" },
            },
          ],
        },
      ],
    },
    {
      id: "motion",
      icon: "spline",
      title: { ru: "Движение", en: "Motion" },
      sections: [
        {
          title: { ru: "Движение", en: "Motion" },
          untitled: true,
          settings: [
            {
              key: "duration",
              label: { ru: "Длительность", en: "Duration" },
              min: 80,
              max: 1200,
              step: 20,
              unit: "ms",
              easingId: "card",
              scrub: true,
            },
          ],
        },
      ],
    },
    {
      id: "content",
      icon: "type",
      title: { ru: "Текст и пары", en: "Text & Pairs" },
      sections: [
        {
          title: { ru: "Текст и пары", en: "Text & Pairs" },
          untitled: true,
          texts: [
            {
              key: "title",
              label: { ru: "Заголовок", en: "Title" },
              rows: 1,
            },
            {
              key: "note",
              label: { ru: "Подпись", en: "Note" },
              rows: 3,
            },
          ],
          pairs: [
            {
              label: { ru: "Зазоры", en: "Gaps" },
              fields: [
                {
                  key: "gapX",
                  ariaLabel: { ru: "Зазор X", en: "Gap X" },
                  icon: "gapX",
                  min: 0,
                  max: 24,
                  step: 2,
                  unit: "px",
                },
                {
                  key: "gapY",
                  ariaLabel: { ru: "Зазор Y", en: "Gap Y" },
                  icon: "gapY",
                  min: 0,
                  max: 24,
                  step: 2,
                  unit: "px",
                },
              ],
            },
          ],
        },
      ],
    },
  ];

  const sceneEasingTargets: readonly EasingTarget[] = [
    { id: "card", label: { ru: "Карточка", en: "Card" } },
  ];

  const sceneSpringTargets: readonly SpringTarget[] = [
    { id: "bounce", label: { ru: "Отскок", en: "Bounce" } },
  ];

  const scenePlayers: readonly PlayerSetting<SceneSettings>[] = [
    {
      label: { ru: "Переход карточки", en: "Card Transition" },
      totalKey: "timelineTotal",
      controller: scenePlayer,
      min: 20,
      step: 10,
      unit: "ms",
      phases: [
        {
          key: "phaseIn",
          startKey: "phaseInStart",
          caption: { ru: "Вход", en: "Enter" },
          kind: "phase",
          max: 600,
        },
        {
          key: "phaseMove",
          startKey: "phaseMoveStart",
          caption: { ru: "Сдвиг", en: "Shift" },
          kind: "phase",
          max: 800,
        },
        {
          key: "phaseOut",
          startKey: "phaseOutStart",
          caption: { ru: "Акцент", en: "Accent" },
          kind: "phase",
          max: 600,
        },
      ],
    },
  ];

  function resetScene() {
    sceneSettings = makeSceneDefaults();
    sceneAxisPoints = SCENE_AXIS_DEFAULTS.map((pt) => ({ ...pt }));
    sceneAxisHandles = [];
    sceneAxisLineStyle = "smooth";
  }

  function anchorAlignmentClass(anchor: SettingAnchor): string {
    switch (anchor) {
      case "top left":
        return "items-start justify-start";
      case "top":
        return "items-start justify-center";
      case "top right":
        return "items-start justify-end";
      case "left":
        return "items-center justify-start";
      case "center":
        return "items-center justify-center";
      case "right":
        return "items-center justify-end";
      case "bottom left":
        return "items-end justify-start";
      case "bottom":
        return "items-end justify-center";
      case "bottom right":
        return "items-end justify-end";
    }
  }

  const sceneCurve = $derived(
    sceneSettings.easings.card ?? { x1: 0.23, y1: 1, x2: 0.32, y2: 1 },
  );

  const sceneSpring = $derived(
    sceneSettings.springs.bounce ?? { stiffness: 320, damping: 24, mass: 1 },
  );

  const sceneBezierCss = $derived(
    `cubic-bezier(${trimNum(sceneCurve.x1)}, ${trimNum(sceneCurve.y1)}, ${trimNum(sceneCurve.x2)}, ${trimNum(sceneCurve.y2)})`,
  );

  const sceneAlpha = $derived(Math.min(1, Math.max(0, sceneSettings.opacity / 100)));

  const sceneAxisSparklineD = $derived.by(() => {
    if (sceneAxisPoints.length === 0) return "";
    return sceneAxisPoints
      .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${Math.round(pt.x * 120)} ${Math.round(pt.y * 36)}`)
      .join(" ");
  });

  // Card visibility filtering
  const normalizedQuery = $derived(searchQuery.trim().toLowerCase());

  function isCardVisible(layer: Exclude<KitLayer, "all">, title: string): boolean {
    if (activeLayer !== "all" && activeLayer !== layer) return false;
    if (!normalizedQuery) return true;
    return title.toLowerCase().includes(normalizedQuery);
  }

  const visibleCount = $derived.by(() => {
    const allCards: readonly [Exclude<KitLayer, "all">, string][] = [
      ["foundation", "Цвета"],
      ["foundation", "Шрифты"],
      ["foundation", "Иконки"],
      ["atoms", "Состояния ряда"],
      ["atoms", "Числа и диапазоны"],
      ["atoms", "Выбор и переключатели"],
      ["atoms", "Текст и пары"],
      ["atoms", "Чипы, ячейки и стыки"],
      ["atoms", "Дата и месяц"],
      ["atoms", "Радио и чекбоксы"],
      ["atoms", "Комбобокс"],
      ["atoms", "Код"],
      ["atoms", "Скраб"],
      ["atoms", "Диапазон"],
      ["atoms", "Поле"],
      ["atoms", "Ориентация"],
      ["atoms", "Фит"],
      ["atoms", "Порядок"],
      ["atoms", "Кнопка"],
      ["atoms", "Кнопки"],
      ["atoms", "Чипы"],
      ["atoms", "Цвет"],
      ["atoms", "Подпись, хоткеи, тост"],
      ["atoms", "Пароль"],
      ["organisms", "Секция"],
      ["organisms", "Перестановка рядов"],
      ["organisms", "Палитра"],
      ["organisms", "Движение"],
      ["organisms", "Ось"],
      ["organisms", "Таймлайн"],
      ["scene", "Сцена"],
      ["admin", "Админка"],
    ];
    return allCards.filter(([layer, title]) => isCardVisible(layer, title)).length;
  });

  const foundationVisible = $derived(
    isCardVisible("foundation", "Цвета") ||
      isCardVisible("foundation", "Шрифты") ||
      isCardVisible("foundation", "Иконки"),
  );
  const atomsVisible = $derived(
    isCardVisible("atoms", "Состояния ряда") ||
      isCardVisible("atoms", "Числа и диапазоны") ||
      isCardVisible("atoms", "Выбор и переключатели") ||
      isCardVisible("atoms", "Текст и пары") ||
      isCardVisible("atoms", "Чипы, ячейки и стыки") ||
      isCardVisible("atoms", "Дата и месяц") ||
      isCardVisible("atoms", "Радио и чекбоксы") ||
      isCardVisible("atoms", "Комбобокс") ||
      isCardVisible("atoms", "Код") ||
      isCardVisible("atoms", "Скраб") ||
      isCardVisible("atoms", "Диапазон") ||
      isCardVisible("atoms", "Поле") ||
      isCardVisible("atoms", "Ориентация") ||
      isCardVisible("atoms", "Фит") ||
      isCardVisible("atoms", "Порядок") ||
      isCardVisible("atoms", "Кнопка") ||
      isCardVisible("atoms", "Кнопки") ||
      isCardVisible("atoms", "Чипы") ||
      isCardVisible("atoms", "Цвет") ||
      isCardVisible("atoms", "Подпись, хоткеи, тост") ||
      isCardVisible("atoms", "Пароль"),
  );
  const organismsVisible = $derived(
    isCardVisible("organisms", "Секция") ||
      isCardVisible("organisms", "Перестановка рядов") ||
      isCardVisible("organisms", "Палитра") ||
      isCardVisible("organisms", "Движение") ||
      isCardVisible("organisms", "Ось") ||
      isCardVisible("organisms", "Таймлайн"),
  );
  const sceneVisible = $derived(isCardVisible("scene", "Сцена"));
  const adminVisible = $derived(isCardVisible("admin", "Админка"));
  let demoCodeError = $state(false);
  let demoDate = $state({ year: 2026, month: 12, day: 11 });
  let demoMonth = $state({ year: 2026, month: 12 });
  let demoRadio = $state("local");
  let demoChecks = $state<string[]>(["grain", "blur"]);
  let demoComboQuery = $state("");
  const RADIO_OPTIONS = [
    { id: "local", label: "Локальный файл" },
    { id: "cdn", label: "Облако R2" },
    { id: "camera", label: "Камера" },
  ] as const;
  const CHECK_OPTIONS = [
    { id: "grain", label: "Зерно" },
    { id: "blur", label: "Размытие" },
    { id: "vignette", label: "Виньетка" },
  ] as const;
  const COMBO_OPTIONS = ["ABC Areal", "Inter", "IBM Plex Mono", "Suisse Intl", "Neue Montreal"] as const;
</script>

{#snippet sectionTitle(title: string, english: string)}
  <h2 class="flex items-baseline gap-2 px-1 text-[24px] leading-7">
    {title} <span class="text-[14px] leading-4 opacity-75">{english}</span>
  </h2>
{/snippet}

{#snippet cardTitle(title: string, icon: PanelIconName)}
  <h3 class="flex items-center gap-1.5 text-[15px] leading-5">
    <PanelIcon name={icon} /> {title}
  </h3>
{/snippet}

<div
  data-new-ui=""
  data-settings-panel=""
  data-panel-theme={theme}
  data-chrome=""
  class="min-h-screen bg-[var(--sp-stage)] p-[10px] text-[14px] leading-4 text-[color:var(--sp-on-stage)]"
>
  <div class="flex flex-col gap-5">
    <header
      class="kit-header sticky top-[10px] z-20 grid items-center gap-2 rounded-2xl bg-white p-2 text-black shadow-[0_4px_16px_rgba(0,0,0,0.12)]"
    >
      <h1 class="flex items-center gap-2 whitespace-nowrap">
        <span class="grid size-8 place-items-center rounded-lg bg-black text-white">
          <PanelIcon name="sliders-horizontal" />
        </span>
        <span class="text-[15px] tracking-[-0.015em]">Settings Panel</span>
        <span class="font-mono text-[11px] text-black/60">v{PANEL_VERSION}</span>
      </h1>

      <nav aria-label="Разделы кита" class="kit-layers">
        <div class="hidden min-[520px]:block">
          <Segment
            surface="paper"
            size="lg"
            value={activeLayer}
            options={LAYER_OPTIONS}
            onChange={(next) => activeLayer = next as KitLayer}
          />
        </div>
        <label class="relative flex h-8 items-center justify-between gap-1 rounded-lg bg-black px-2 text-white min-[520px]:hidden">
          {LAYER_OPTIONS.find(option => option.value === activeLayer)?.label}
          <PanelIcon name="chevrons-up-down" class="size-4" />
          <select
            aria-label="Раздел кита"
            bind:value={activeLayer}
            class="absolute inset-0 size-full cursor-pointer opacity-0"
          >
            {#each LAYER_OPTIONS as option}
              <option value={option.value}>{option.label}</option>
            {/each}
          </select>
        </label>
      </nav>

      <div class="kit-search flex h-8 min-w-0 items-center gap-1.5 rounded-lg bg-black/[0.07] px-2 focus-within:inset-ring focus-within:inset-ring-black">
        <PanelIcon name="search" class="size-4 text-black/65" />
        <input
          bind:this={searchInput}
          type="search"
          bind:value={searchQuery}
          placeholder="Поиск"
          aria-label="Поиск карточки"
          class="h-full min-w-0 flex-1 bg-transparent text-black outline-none placeholder:text-black/60 [&::-webkit-search-cancel-button]:hidden"
        />
        {#if searchQuery}
          <button
            type="button"
            aria-label="Очистить поиск"
            onclick={() => {
              searchQuery = "";
              searchInput.focus();
            }}
            class="-mr-1 grid size-6 shrink-0 place-items-center rounded text-black/65 fine-hover:hover:text-black"
          >
            <PanelIcon name="x" class="size-4" />
          </button>
        {/if}
      </div>

      <div class="kit-theme justify-self-end">
        <Segment
          surface="paper"
          size="lg"
          value={theme}
          options={THEME_OPTIONS}
          onChange={(next) => setTheme(next === "dark" ? "dark" : "light")}
        />
      </div>
    </header>

    {#if visibleCount === 0}
      <div class="flex w-[296px] flex-col items-center justify-center gap-2 rounded-2xl bg-white p-6 text-center text-black">
        <PanelIcon name="search" class="text-black/50" />
        <p class="text-[14px] leading-4">Карточки по запросу «{searchQuery}» не найдены</p>
        <button
          type="button"
          onclick={() => {
            searchQuery = "";
            activeLayer = "all";
          }}
          class="mt-1 rounded px-2.5 py-1 text-[14px] leading-4 text-black inset-ring inset-ring-black fine-hover:hover:bg-black fine-hover:hover:text-white"
        >
          Показать все
        </button>
      </div>
    {/if}

    <!-- Основа (foundation) -->
    {#if foundationVisible}
      <section class="flex flex-col gap-3">
        {@render sectionTitle("Основа", "Foundation")}
        <div class="grid grid-cols-1 gap-[10px] min-[960px]:grid-cols-2">
          {#if isCardVisible("foundation", "Цвета")}
            <article class="flex min-w-0 flex-col gap-3 rounded-2xl bg-white p-2 text-black">
              <h3 class="flex items-center gap-1.5 text-[15px]">
                <PanelIcon name="palette" /> Цвета
              </h3>
              <div class="grid grow grid-cols-2 gap-2 min-[480px]:grid-cols-4">
                {#each colorRoles as role, index (role.name)}
                  <div class="flex min-w-0 flex-col" title={role.token}>
                    <div class={`flex min-h-20 grow flex-col justify-between rounded-lg p-2 ${role.tone}`}>
                      <span>{role.name}</span>
                      <code class="select-all font-mono text-[12px]">{roleHex[index]}</code>
                    </div>
                    <span class="mt-1.5 px-0.5 text-[12px] text-black/65">{role.desc}</span>
                  </div>
                {/each}
              </div>
              <div class="grid grid-cols-3 gap-3 rounded-lg bg-black p-2.5 text-white">
                {#each opacitySteps as step}
                  <div title={step.label}>
                    <div class="mb-1.5 h-4 rounded-sm bg-white" style:opacity={step.value / 100}></div>
                    <div class="flex flex-col justify-between gap-1 text-[11px] leading-3 min-[480px]:flex-row">
                      <span class="text-white/75">{step.label}</span>
                      <span class="font-mono">{step.value}%</span>
                    </div>
                  </div>
                {/each}
              </div>
            </article>
          {/if}

          {#if isCardVisible("foundation", "Шрифты")}
            <article class="flex min-w-0 flex-col gap-3 rounded-2xl bg-white p-2 text-black">
              <h3 class="flex items-center gap-1.5 text-[15px]">
                <PanelIcon name="type" /> Шрифты
                <span class="ml-auto font-mono text-[11px] text-black/60">Regular · 400</span>
              </h3>
              <div class="grid grow grid-cols-2 divide-x divide-black/15">
                <div class="flex flex-col justify-between gap-2 pl-1">
                  <span class="text-[clamp(36px,5vw,64px)] leading-none tracking-[-0.045em]">Аа Бб</span>
                  <span class="max-[360px]:text-[12px]">ABC Areal</span>
                </div>
                <div class="flex flex-col justify-between gap-2 pl-3 sm:pl-5">
                  <span class="font-mono text-[clamp(32px,4.5vw,56px)] leading-none tracking-[-0.05em]">01:24</span>
                  <span class="max-[360px]:text-[12px]">ABC Areal Mono</span>
                </div>
              </div>
              <div class="flex flex-col gap-1.5 rounded-lg bg-black p-2.5 text-white">
                <div class="flex items-baseline justify-between">
                  <span>Длительность <span class="ml-1 font-mono text-[11px] text-white/50">14/16</span></span>
                  <span class="font-mono">240 <span class="text-white/50">ms</span></span>
                </div>
                <div class="flex justify-between text-[11px] leading-3 text-white/75">
                  <span>Подпись секции</span>
                  <span class="font-mono">11/12</span>
                </div>
              </div>
            </article>
          {/if}

          {#if isCardVisible("foundation", "Иконки")}
            <IconGallery />
          {/if}
        </div>
      </section>
    {/if}

    <!-- Атомы (atoms) -->
    {#if atomsVisible}
      <section class="flex flex-col gap-3">
        {@render sectionTitle("Атомы", "Atoms")}
        <div {@attach pinColumns} class="kit-examples">
          {#if isCardVisible("atoms", "Состояния ряда")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Состояния ряда", "rows-3")}
              <div class="flex flex-col gap-1">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row
                    label="Покой"
                    changed={idleValue !== 16}
                    onReset={() => {
                      idleValue = 16;
                    }}
                  >
                    <ValueField
                      value={idleValue}
                      min={0}
                      max={120}
                      unit="px"
                      ariaLabel="Покой"
                      onChange={(next) => {
                        idleValue = next;
                      }}
                    />
                  </Row>

                  <Row
                    label="Изменён"
                    changed={changedValue !== 24}
                    onReset={() => {
                      changedValue = 24;
                    }}
                  >
                    <ValueField
                      value={changedValue}
                      min={0}
                      max={120}
                      unit="px"
                      ariaLabel="Изменён"
                      onChange={(next) => {
                        changedValue = next;
                      }}
                    />
                  </Row>

                  <Row
                    label="Подсказка"
                    hint="Удерживайте курсор 0.5 с на лейбле"
                  >
                    <ValueField
                      value={hintValue}
                      min={0}
                      max={100}
                      unit="px"
                      ariaLabel="Подсказка"
                      onChange={(next) => {
                        hintValue = next;
                      }}
                    />
                  </Row>

                  <Row label="Только чтение">
                    <ValueField
                      value={0}
                      readOnly={true}
                      readOnlyLabel="Auto"
                      ariaLabel="Только чтение"
                    />
                  </Row>
                </div>

                <p class="px-1 pt-0.5 text-[11px] leading-3 text-black/50">
                  Нажмите на белую точку слева от «Изменён», чтобы сбросить значение к 24 px.
                </p>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Числа и диапазоны")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Числа и диапазоны", "sliders-horizontal")}
              <div class="flex flex-col gap-1">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row label="Отступ">
                    <ValueField
                      value={paddingPx}
                      min={0}
                      max={128}
                      step={1}
                      unit="px"
                      ariaLabel="Отступ"
                      onChange={(next) => {
                        paddingPx = next;
                      }}
                    />
                  </Row>

                  <Row label="Длительность">
                    <ValueField
                      value={durationMs}
                      min={0}
                      max={1200}
                      step={10}
                      unit="ms"
                      ariaLabel="Длительность"
                      onChange={(next) => {
                        durationMs = next;
                      }}
                    />
                  </Row>

                  <Row label="Колонки">
                    <NumberStepper
                      value={columnsCount}
                      min={1}
                      max={12}
                      step={1}
                      label="Колонки"
                      lessLabel="Меньше колонок"
                      moreLabel="Больше колонок"
                      onChange={(next) => {
                        columnsCount = next;
                      }}
                    />
                  </Row>

                  <Row layout="stack" label="Прогресс">
                    <div class="pt-1">
                      <Track
                        min={0}
                        max={100}
                        step={5}
                        value={singleTrack}
                        home={50}
                        ariaLabel="Прогресс"
                        onChange={(next) => {
                          singleTrack = next;
                        }}
                      />
                    </div>
                  </Row>

                  <Row layout="stack" label="Диапазон (tickStops)">
                    <div class="pt-1">
                      <Track
                        min={0}
                        max={100}
                        from={rangeFrom}
                        to={rangeTo}
                        home={25}
                        homeEnd={75}
                        tickStops={[
                          { value: 0 },
                          { value: 25 },
                          { value: 50 },
                          { value: 75 },
                          { value: 100 },
                        ]}
                        ariaLabel="Диапазон"
                        onRangeChange={(nextFrom, nextTo) => {
                          rangeFrom = nextFrom;
                          rangeTo = nextTo;
                        }}
                      />
                    </div>
                  </Row>
                </div>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Выбор и переключатели")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Выбор и переключатели", "settings-2")}
              <div class="flex flex-col gap-1">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row label="Привязка">
                    <Switch
                      checked={switchOn}
                      ariaLabel="Привязка"
                      onChange={(next) => {
                        switchOn = next;
                      }}
                    />
                  </Row>

                  <Row label="Вид">
                    <Segment
                      value={textMode}
                      options={[
                        { value: "auto", label: "Авто" },
                        { value: "grid", label: "Сетка" },
                        { value: "list", label: "Список" },
                      ]}
                      onChange={(next) => {
                        textMode = next;
                      }}
                    />
                  </Row>

                  <Row label="Выравнивание">
                    <Segment
                      value={alignMode}
                      options={[
                        { value: "left", icon: "align-left", ariaLabel: "Слева" },
                        { value: "center", icon: "align-center", ariaLabel: "По центру" },
                        { value: "right", icon: "align-right", ariaLabel: "Справа" },
                        { value: "justify", icon: "align-justify", ariaLabel: "По ширине" },
                      ]}
                      onChange={(next) => {
                        alignMode = next;
                      }}
                    />
                  </Row>

                  <Row layout="stack" label="Якорь 3×3">
                    <div class="pt-1">
                      <AnchorPick
                        mode="3x3"
                        value={anchor3x3}
                        onChange={(next) => {
                          anchor3x3 = next;
                        }}
                      />
                    </div>
                  </Row>

                  <Row label="Якорь 1×3">
                    <AnchorPick
                      mode="1x3"
                      value={anchor1x3}
                      onChange={(next) => {
                        anchor1x3 = next;
                      }}
                    />
                  </Row>

                  <Row label="Меню">
                    <button
                      {@attach attachMenuTrigger}
                      type="button"
                      onclick={() => {
                        floatingMenuOpen = !floatingMenuOpen;
                      }}
                      class="flex h-6 max-w-[168px] items-center gap-1 rounded px-1.5 text-[14px] leading-4 text-white inset-ring inset-ring-white fine-hover:hover:bg-white fine-hover:hover:text-black"
                    >
                      <span class="truncate">
                        {floatingMenuItems.find((i) => i.id === floatingMenuValue)?.label ?? "Выбрать"}
                      </span>
                      <PanelIcon name="chevrons-up-down" class="size-4 shrink-0" />
                    </button>
                  </Row>
                </div>

                <FloatingMenu
                  open={floatingMenuOpen}
                  anchor={menuTriggerEl}
                  onClose={() => {
                    floatingMenuOpen = false;
                  }}
                >
                  <Menu
                    items={floatingMenuItems}
                    value={floatingMenuValue}
                    onChange={(next) => {
                      floatingMenuValue = next;
                      floatingMenuOpen = false;
                    }}
                  />
                </FloatingMenu>

                <div class="flex flex-col gap-1 pt-1">
                  <span class="px-1 text-[11px] leading-3 text-black/50">Встроенное Menu</span>
                  <Menu
                    options={["linear", "easeOutQuad", "easeOutQuart", "easeOutExpo"]}
                    value={inlineMenuValue}
                    onChange={(next) => {
                      inlineMenuValue = next;
                    }}
                  />
                </div>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Текст и пары")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Текст и пары", "type")}
              <div class="flex flex-col gap-1">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <TextField
                    plain={true}
                    label="Строка"
                    rows={1}
                    value={singleLineText}
                    placeholder="Введите текст"
                    changed={singleLineText !== "Заголовок сцены"}
                    onReset={() => {
                      singleLineText = "Заголовок сцены";
                    }}
                    onChange={(next) => {
                      singleLineText = next;
                    }}
                  />

                  <TextField
                    plain={true}
                    label="Абзац"
                    rows={3}
                    value={multiLineText}
                    placeholder="Многострочный текст"
                    changed={multiLineText !==
                      "Многострочное поле с плавной прокруткой и сбросом к исходному значению."}
                    onReset={() => {
                      multiLineText =
                        "Многострочное поле с плавной прокруткой и сбросом к исходному значению.";
                    }}
                    onChange={(next) => {
                      multiLineText = next;
                    }}
                  />

                  <Row
                    label="Зазоры"
                    changed={pairGapX !== 16 || pairGapY !== 12}
                    onReset={() => {
                      pairGapX = 16;
                      pairGapY = 12;
                    }}
                  >
                    <PairField
                      fields={[
                        {
                          icon: "gapX",
                          value: pairGapX,
                          min: 0,
                          max: 64,
                          step: 2,
                          unit: "px",
                          ariaLabel: "Зазор по горизонтали",
                          onChange: (next) => {
                            pairGapX = next;
                          },
                        },
                        {
                          icon: "gapY",
                          value: pairGapY,
                          min: 0,
                          max: 64,
                          step: 2,
                          unit: "px",
                          ariaLabel: "Зазор по вертикали",
                          onChange: (next) => {
                            pairGapY = next;
                          },
                        },
                      ]}
                    />
                  </Row>

                  <Row
                    label="Поля"
                    changed={pairPadX !== 24 || pairPadY !== 20}
                    onReset={() => {
                      pairPadX = 24;
                      pairPadY = 20;
                    }}
                  >
                    <PairField
                      fields={[
                        {
                          icon: "padX",
                          value: pairPadX,
                          min: 0,
                          max: 96,
                          step: 2,
                          unit: "px",
                          ariaLabel: "Отступ по горизонтали",
                          onChange: (next) => {
                            pairPadX = next;
                          },
                        },
                        {
                          icon: "padY",
                          value: pairPadY,
                          min: 0,
                          max: 96,
                          step: 2,
                          unit: "px",
                          ariaLabel: "Отступ по вертикали",
                          onChange: (next) => {
                            pairPadY = next;
                          },
                        },
                      ]}
                    />
                  </Row>
                </div>

                <p class="px-1 pt-0.5 text-[11px] leading-3 text-black/50">
                  Однострочное поле автоматически раскрывается при переполнении.
                </p>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Чипы, ячейки и стыки")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Чипы, ячейки и стыки", "grid-3x3")}
              <div class="flex flex-col gap-1">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row
                    layout="wrap"
                    label="Зазоры"
                    changed={gapChipsValue !== "4, 8, 16, 24"}
                    onReset={() => {
                      gapChipsValue = "4, 8, 16, 24";
                    }}
                  >
                    <GapChips
                      value={gapChipsValue}
                      min={2}
                      max={32}
                      maxItems={6}
                      onChange={(next) => {
                        gapChipsValue = next;
                      }}
                    />
                  </Row>

                  <Row
                    layout="wrap"
                    label="Пропуски"
                    changed={skipCellsValue !== "1 3; 0 4; 2"}
                    onReset={() => {
                      skipCellsValue = "1 3; 0 4; 2";
                    }}
                  >
                    <SkipCells
                      value={skipCellsValue}
                      columns={5}
                      rows={3}
                      label="Пропуски сетки"
                      onChange={(next) => {
                        skipCellsValue = next;
                      }}
                    />
                  </Row>

                  <Row
                    label="Стык"
                    changed={strokeJoinValue !== "round"}
                    onReset={() => {
                      strokeJoinValue = "round";
                    }}
                  >
                    <StrokeJoin
                      value={strokeJoinValue}
                      onChange={(next) => {
                        strokeJoinValue = next;
                      }}
                    />
                  </Row>
                </div>

                <div class="flex items-center justify-between px-1 pt-0.5 text-[11px] leading-3 text-black/50">
                  <span>Колесо на чипе · даблклик удаляет</span>
                  <span class="font-mono tabular-nums">{strokeJoinValue}</span>
                </div>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Дата и месяц")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Дата и месяц", "calendar")}
              <div class="flex flex-col gap-1.5">
                <DateField
                  label="Дата"
                  value={demoDate}
                  onChange={(next) => {
                    demoDate = next;
                  }}
                />
                <MonthField
                  label="Месяц"
                  value={demoMonth}
                  onChange={(next) => {
                    demoMonth = next;
                  }}
                />
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Радио и чекбоксы")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Радио и чекбоксы", "check")}
              <div class="flex flex-col gap-1.5">
                <RadioGroup
                  label="Источник"
                  value={demoRadio}
                  options={RADIO_OPTIONS}
                  onChange={(next) => {
                    demoRadio = next;
                  }}
                />
                <CheckboxList
                  label="Эффекты"
                  value={demoChecks}
                  options={CHECK_OPTIONS}
                  onChange={(next) => {
                    demoChecks = next;
                  }}
                />
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Комбобокс")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Комбобокс", "chevrons-up-down")}
              <div class="flex flex-col gap-1.5">
                <Combobox
                  label="Шрифт"
                  placeholder="Поиск..."
                  query={demoComboQuery}
                  options={COMBO_OPTIONS}
                  onQuery={(next) => {
                    demoComboQuery = next;
                  }}
                  onPick={(option) => {
                    demoComboQuery = option;
                  }}
                />
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Код")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Код", "keyboard")}
              <div class="flex flex-col gap-1.5">
                <CodeField
                  error={demoCodeError}
                  onChange={(code) => {
                    demoCodeError = code.length === 6 && code !== "000000";
                  }}
                />
                <p class={`px-1 text-[11px] leading-3 ${demoCodeError ? dangerTextClass : "text-black/50"}`}>
                  {demoCodeError ? "Неверный код" : "Шесть цифр · 000000"}
                </p>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Скраб")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Скраб", "scrub")}
              <div class="flex flex-col gap-1">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row layout="scrub">
                    <span class="flex h-8 w-full items-center justify-between gap-2">
                      <span class="decoration-1 underline-offset-[3px] group-hover/row:underline">Сторона</span>
                      <span class="flex items-center gap-2">
                        <ValueField
                          value={scrubValue}
                          min={80}
                          max={480}
                          unit="px"
                          ariaLabel="Сторона"
                          onChange={(next) => {
                            scrubValue = next;
                          }}
                        />
                        <ScrubButton label="Линейка" open={scrubOpen} onclick={() => scrubOpen = !scrubOpen} />
                      </span>
                    </span>
                    {#if scrubOpen}
                      <div transition:reveal class="w-full py-1">
                        <Track
                          min={80}
                          max={480}
                          value={scrubValue}
                          home={220}
                          ariaLabel="Сторона"
                          onChange={(next) => {
                            scrubValue = next;
                          }}
                        />
                      </div>
                    {/if}
                  </Row>
                </div>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Диапазон")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Диапазон", "scrub-range")}
              <div class="flex flex-col gap-1">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row layout="scrub">
                    <span class="flex h-8 w-full items-center justify-between gap-2">
                      <span class="decoration-1 underline-offset-[3px] group-hover/row:underline">Толщина</span>
                      <span class="flex items-center gap-2">
                        <span class="flex items-center gap-1">
                          <span class="text-[14px] leading-4 text-white/50">от</span>
                          <ValueField
                            value={weightFrom}
                            min={100}
                            max={weightTo}
                            step={10}
                            ariaLabel="От"
                            onChange={(next) => {
                              weightFrom = Math.min(next, weightTo);
                            }}
                          />
                        </span>
                        <span class="flex items-center gap-1">
                          <span class="text-[14px] leading-4 text-white/50">до</span>
                          <ValueField
                            value={weightTo}
                            min={weightFrom}
                            max={900}
                            step={10}
                            ariaLabel="До"
                            onChange={(next) => {
                              weightTo = Math.max(next, weightFrom);
                            }}
                          />
                        </span>
                        <ScrubButton range label="Линейка" open={weightOpen} onclick={() => weightOpen = !weightOpen} />
                      </span>
                    </span>
                    {#if weightOpen}
                      <div transition:reveal class="w-full py-1">
                        <Track
                          min={100}
                          max={900}
                          step={10}
                          from={weightFrom}
                          to={weightTo}
                          home={400}
                          homeEnd={700}
                          ariaLabel="Толщина"
                          onRangeChange={(nextFrom, nextTo) => {
                            weightFrom = nextFrom;
                            weightTo = nextTo;
                          }}
                        />
                      </div>
                    {/if}
                  </Row>
                </div>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Поле")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Поле", "columns-3")}
              <div class="flex flex-col gap-1">
                <span class="grid h-8 grid-cols-4 gap-1 rounded-lg bg-black p-1">
                  {#each quad as value, index (index)}
                    <span class="flex h-6 min-w-0 items-center justify-center rounded px-1 inset-ring inset-ring-white">
                      <ValueField
                        value={value}
                        step={0.01}
                        ariaLabel={`Координата ${index + 1}`}
                        onChange={(next) => {
                          quad[index] = next;
                        }}
                      />
                    </span>
                  {/each}
                </span>
                <span class="grid h-8 grid-cols-3 gap-1 rounded-lg bg-black p-1">
                  {#each tri as value, index (index)}
                    <span class="flex h-6 min-w-0 items-center justify-center rounded px-1 inset-ring inset-ring-white">
                      <ValueField
                        value={value}
                        step={1}
                        ariaLabel={`Поле ${index + 1}`}
                        onChange={(next) => {
                          tri[index] = next;
                        }}
                      />
                    </span>
                  {/each}
                </span>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Ориентация")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Ориентация", "rectangle-vertical")}
              <div class="flex flex-col gap-1">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row label="Ориентация">
                    <Segment
                      value={orientValue}
                      options={[
                        { value: "square", icon: "square", ariaLabel: "Квадрат" },
                        { value: "portrait", icon: "rectangle-vertical", ariaLabel: "Вертикаль" },
                        { value: "landscape", icon: "rectangle-horizontal", ariaLabel: "Горизонталь" },
                      ]}
                      onChange={(next) => {
                        orientValue = next;
                      }}
                    />
                  </Row>
                </div>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Фит")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Фит", "proportions")}
              <div class="flex flex-col gap-1">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row label="Фит">
                    <Segment
                      value={fitValue}
                      options={[
                        { value: "left", icon: "align-start-vertical", ariaLabel: "Слева" },
                        { value: "center", icon: "align-center-vertical", ariaLabel: "По центру" },
                        { value: "right", icon: "align-end-vertical", ariaLabel: "Справа" },
                      ]}
                      onChange={(next) => {
                        fitValue = next;
                      }}
                    />
                  </Row>
                </div>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Порядок")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Порядок", "align-start-vertical")}
              <div class="flex flex-col gap-1">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row label="Порядок">
                    <Segment
                      value={orderValue}
                      options={[
                        { value: "start", icon: "from-start", label: "С начала" },
                        { value: "center", icon: "from-center", label: "Из центра" },
                        { value: "end", icon: "from-end", label: "С конца" },
                      ]}
                      onChange={(next) => orderValue = next}
                    />
                  </Row>
                </div>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Кнопка")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Кнопка", "square")}
              <div class="flex flex-col gap-1">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row label="Задержка">
                    <span class="flex items-center gap-1">
                      <ValueField
                        value={leadMs}
                        min={0}
                        max={400}
                        step={10}
                        unit="ms"
                        ariaLabel="Задержка"
                        onChange={(next) => {
                          leadMs = next;
                        }}
                      />
                      <button
                        type="button"
                        aria-label="Кривая"
                        aria-pressed={curveButtonOn}
                        onclick={() => {
                          curveButtonOn = !curveButtonOn;
                        }}
                        class={`flex size-6 items-center justify-center rounded ${curveButtonOn ? "bg-white text-black" : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"}`}
                      >
                        <PanelIcon name="spline" />
                      </button>
                    </span>
                  </Row>
                  <Row label="Режим">
                    <button
                      type="button"
                      onclick={() => {
                        actionOn = !actionOn;
                      }}
                      class="h-6 rounded bg-white px-2 text-[14px] leading-none text-black"
                    >
                      {actionOn ? "Сохранить" : "Изменить"}
                    </button>
                  </Row>
                </div>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Кнопки")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Кнопки", "clips")}
              <div class="flex flex-col gap-1">
                <span class="flex w-full items-center gap-1">
                  <button
                    type="button"
                    aria-label="Сбросить"
                    class="flex size-8 shrink-0 items-center justify-center rounded-lg border border-black text-black fine-hover:hover:bg-black fine-hover:hover:text-white"
                  >
                    <PanelIcon name="rotate-ccw" />
                  </button>
                  <button
                    type="button"
                    aria-label="Сохранить"
                    class="flex size-8 shrink-0 items-center justify-center rounded-lg border border-black text-black fine-hover:hover:bg-black fine-hover:hover:text-white"
                  >
                    <PanelIcon name="save" />
                  </button>
                  <button
                    type="button"
                    class="flex h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded-lg border border-black px-2 text-[14px] leading-4 text-black fine-hover:hover:bg-black fine-hover:hover:text-white"
                  >
                    <PanelIcon name="publish" />
                    Опубликовать
                  </button>
                </span>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Чипы")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Чипы", "gallery-horizontal")}
              <div class="flex flex-col gap-1">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row label="Dates">
                    <span class="flex items-center gap-1">
                      {#each ["Day", "Week", "Month"] as option (option)}
                        <button
                          type="button"
                          aria-pressed={chipValue === option}
                          onclick={() => {
                            chipValue = option;
                          }}
                          class={`flex h-6 items-center rounded border border-white px-1.5 text-[14px] leading-4 ${chipValue === option ? "bg-white text-black" : "text-white fine-hover:hover:bg-white fine-hover:hover:text-black"}`}
                        >
                          {option}
                        </button>
                      {/each}
                    </span>
                  </Row>
                </div>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Цвет")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Цвет", "pipette")}
              <div class="flex flex-col gap-1">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row label="Карточка">
                    <span class="flex items-center gap-2">
                      <ValueField
                        value={colorOpacity}
                        min={0}
                        max={100}
                        unit="%"
                        ariaLabel="Непрозрачность"
                        onChange={(next) => {
                          colorOpacity = next;
                        }}
                      />
                      <span class="flex items-center gap-1">
                        <input
                          value={colorHex}
                          aria-label="HEX"
                          spellcheck="false"
                          oninput={(event) => {
                            colorHex = event.currentTarget.value.replace("#", "").toUpperCase().slice(0, 6);
                          }}
                          class="h-4 w-[56px] appearance-none bg-transparent p-0 text-right font-mono text-[14px] leading-4 text-white uppercase outline-none decoration-1 underline-offset-[3px] focus:underline fine-hover:hover:underline"
                        />
                        <span class="text-[14px] leading-none text-white/50">HEX</span>
                      </span>
                      <span
                        aria-hidden="true"
                        class="size-6 rounded"
                        style:background={`#${colorHex.length === 6 ? colorHex : "000000"}`}
                        style:opacity={colorOpacity / 100}
                      ></span>
                    </span>
                  </Row>
                </div>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Подпись, хоткеи, тост")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Подпись, хоткеи, тост", "command")}
              <div class="flex flex-col gap-1.5">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row label="Ширина" hint="Сторона минус отступы слева и справа">
                    <span class="font-mono text-[14px] leading-none text-white/50">172 px</span>
                  </Row>
                  <Row label="Скрыть бар">
                    <span class="flex items-center gap-1">
                      <kbd class="pointer-events-none flex h-6 min-w-6 items-center justify-center rounded px-1 text-[14px] leading-none text-white opacity-50 inset-ring inset-ring-white">
                        <PanelIcon name="command" class="size-3.5" />
                      </kbd>
                      <kbd class="pointer-events-none flex h-6 min-w-6 items-center justify-center rounded px-1 text-[14px] leading-none text-white opacity-50 inset-ring inset-ring-white">\</kbd>
                    </span>
                  </Row>
                </div>
                <p class="px-1 text-[14px] leading-4 text-black/50">
                  Сторона минус отступы слева и справа
                </p>
                <div class="flex h-7 w-fit items-center gap-1.5 rounded-lg bg-black px-2.5 text-[12px] leading-none text-white">
                  <span>Отменено · Сторона</span>
                  <span class="font-mono tabular-nums text-white/50">1</span>
                </div>
              </div>
            </article>
          {/if}

          {#if isCardVisible("atoms", "Пароль")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Пароль", "lock")}
              <div class="flex flex-col gap-1.5">
                <form
                  class={`flex h-8 w-full items-center gap-1 rounded-lg bg-black px-2 text-white ${passwordError ? "inset-ring inset-ring-[color:var(--sp-danger)]" : "focus-within:inset-ring focus-within:inset-ring-white"}`}
                  onsubmit={(event) => {
                    event.preventDefault();
                    passwordError = passwordValue !== "000000";
                  }}
                >
                  <input
                    type={passwordShow ? "text" : "password"}
                    aria-label="Пароль"
                    placeholder="Пароль"
                    bind:value={passwordValue}
                    class="h-full min-w-0 flex-1 bg-transparent text-[14px] leading-4 text-white outline-none placeholder:text-white/50"
                  />
                  <button
                    type="button"
                    aria-label={passwordShow ? "Скрыть пароль" : "Показать пароль"}
                    onclick={() => {
                      passwordShow = !passwordShow;
                    }}
                    class="flex size-5 shrink-0 items-center justify-center text-white/50 hover:text-white"
                  >
                    <PanelIcon name={passwordShow ? "eye-off" : "eye"} class="size-4" />
                  </button>
                </form>
                <div class="flex h-8 w-full items-center rounded-lg bg-black px-2 inset-ring inset-ring-[color:var(--sp-danger)]">
                  <span class="text-[14px] leading-4 text-white/50">Пароль</span>
                </div>
                <p class={`px-1 text-[14px] leading-4 ${dangerTextClass}`}>Неверный пароль</p>
              </div>
            </article>
          {/if}
        </div>
      </section>
    {/if}

    <!-- Организмы (organisms) -->
    {#if organismsVisible}
      <section class="flex flex-col gap-3">
        {@render sectionTitle("Организмы", "Organisms")}
        <div {@attach pinColumns} class="kit-examples [&>article:only-child]:mt-0">
          {#if isCardVisible("organisms", "Секция")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Секция", "layout-grid")}
              <div class="flex flex-col gap-1">
                <Section
                  title="Параметры сетки"
                  icon="layout-grid"
                  bind:open={sectionOpen}
                  changed={sectionGap !== 16 || sectionCols !== 3 || !sectionSnap}
                >
                  <Row
                    label="Шаг сетки"
                    changed={sectionGap !== 16}
                    onReset={() => {
                      sectionGap = 16;
                    }}
                  >
                    <ValueField
                      value={sectionGap}
                      min={0}
                      max={64}
                      step={2}
                      unit="px"
                      ariaLabel="Шаг сетки"
                      onChange={(next) => {
                        sectionGap = next;
                      }}
                    />
                  </Row>

                  <Row
                    label="Колонки"
                    changed={sectionCols !== 3}
                    onReset={() => {
                      sectionCols = 3;
                    }}
                  >
                    <NumberStepper
                      value={sectionCols}
                      min={1}
                      max={12}
                      step={1}
                      label="Колонки сетки"
                      onChange={(next) => {
                        sectionCols = next;
                      }}
                    />
                  </Row>

                  <Row
                    label="Магнит к узлам"
                    changed={!sectionSnap}
                    onReset={() => {
                      sectionSnap = true;
                    }}
                  >
                    <Switch
                      checked={sectionSnap}
                      ariaLabel="Магнит к узлам"
                      onChange={(next) => {
                        sectionSnap = next;
                      }}
                    />
                  </Row>
                </Section>
              </div>
            </article>
          {/if}

          {#if isCardVisible("organisms", "Перестановка рядов")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Перестановка рядов", "grip-vertical")}
              <div class="flex flex-col gap-1">
                <Sortable
                  capsule={true}
                  order={sortDemoOrder}
                  onReorder={(next) => {
                    sortDemoOrder = next;
                  }}
                >
                  {#snippet item(id)}
                    {#if id === "gap"}
                      <Row
                        label="Отступ"
                        changed={sortDemoGap !== 16}
                        onReset={() => {
                          sortDemoGap = 16;
                        }}
                      >
                        <ValueField
                          value={sortDemoGap}
                          min={0}
                          max={64}
                          step={2}
                          unit="px"
                          ariaLabel="Отступ"
                          onChange={(next) => {
                            sortDemoGap = next;
                          }}
                        />
                      </Row>
                    {:else if id === "cols"}
                      <Row
                        label="Колонки"
                        changed={sortDemoCols !== 3}
                        onReset={() => {
                          sortDemoCols = 3;
                        }}
                      >
                        <NumberStepper
                          value={sortDemoCols}
                          min={1}
                          max={12}
                          step={1}
                          label="Колонки"
                          onChange={(next) => {
                            sortDemoCols = next;
                          }}
                        />
                      </Row>
                    {:else if id === "radius"}
                      <Row
                        label="Радиус"
                        changed={sortDemoRadius !== 12}
                        onReset={() => {
                          sortDemoRadius = 12;
                        }}
                      >
                        <ValueField
                          value={sortDemoRadius}
                          min={0}
                          max={48}
                          step={2}
                          unit="px"
                          ariaLabel="Радиус"
                          onChange={(next) => {
                            sortDemoRadius = next;
                          }}
                        />
                      </Row>
                    {:else if id === "snap"}
                      <Row
                        label="Магнит"
                        changed={!sortDemoSnap}
                        onReset={() => {
                          sortDemoSnap = true;
                        }}
                      >
                        <Switch
                          checked={sortDemoSnap}
                          ariaLabel="Магнит"
                          onChange={(next) => {
                            sortDemoSnap = next;
                          }}
                        />
                      </Row>
                    {/if}
                  {/snippet}
                </Sortable>

                <p class="px-1 pt-0.5 text-[11px] leading-3 text-black/50">
                  Наведите на левый край ряда (3 точки) и потяните, чтобы поменять порядок.
                </p>
              </div>
            </article>
          {/if}

          {#if isCardVisible("organisms", "Движение")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Движение", "spline")}
              <div class="flex flex-col gap-1">
                <MotionWindow
                  bare
                  mode={motionMode}
                  curve={motionCurve}
                  spring={motionSpring}
                  onModeChange={(next) => {
                    motionMode = next;
                  }}
                  onCurveChange={(next) => {
                    motionCurve = next;
                  }}
                  onSpringChange={(next) => {
                    motionSpring = next;
                  }}
                />
              </div>
            </article>
          {/if}

          {#if isCardVisible("organisms", "Палитра")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              <header class="flex flex-wrap items-center justify-between gap-1">
                {@render cardTitle("Палитра", "palette")}
                <span class="flex items-center gap-1.5">
                  <span class="font-mono text-[11px] leading-3 tabular-nums text-black/50">
                    {pickerColor} · {Math.round(pickerAlpha * 100)}%
                  </span>
                  <span
                    data-photo-edge=""
                    class="size-3.5 rounded"
                    style={`background: ${pickerColor}; opacity: ${pickerAlpha};`}
                  ></span>
                </span>
              </header>
              <div class="flex flex-col gap-1.5">
                <ColorPicker
                  value={pickerColor}
                  alpha={pickerAlpha}
                  format={pickerFormat}
                  onChange={(hex, alpha) => {
                    pickerColor = hex;
                    pickerAlpha = alpha;
                  }}
                  onFormatChange={(next) => {
                    pickerFormat = next;
                  }}
                />
              </div>
            </article>
          {/if}

          {#if isCardVisible("organisms", "Ось")}
            <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Ось", "waypoints")}
              <div class="flex flex-col gap-1">
                <AxisEditor
                  bare
                  points={axisPoints}
                  handles={axisHandles}
                  selected={axisSelected}
                  lineStyle={axisLineStyle}
                  onPointsChange={(next) => {
                    axisPoints = next;
                  }}
                  onHandlesChange={(next) => {
                    axisHandles = next;
                  }}
                  onSelect={(idx) => {
                    axisSelected = idx;
                  }}
                  onLineStyleChange={(next) => {
                    axisLineStyle = next;
                  }}
                />
              </div>
            </article>
          {/if}

          {#if isCardVisible("organisms", "Таймлайн")}
            <article class="[column-span:all] mt-[10px] flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
              {@render cardTitle("Таймлайн", "timeline")}
              <div class="flex flex-col gap-1">
                <!-- Live WAAPI stage driven by TransitionPlayer -->
                <div class="flex flex-col gap-1.5 rounded-lg bg-black p-2.5 text-white">
                  <div class="flex items-center justify-between text-[11px] leading-3 text-white/50">
                    <span>Фазы перехода</span>
                    <span class="font-mono tabular-nums">{timelineTotal} ms</span>
                  </div>

                  <div class="flex flex-col gap-1.5">
                    <div class="flex items-center gap-2">
                      <span class="w-12 shrink-0 text-[11px] leading-3 text-white/75">Вход</span>
                      <div class="relative flex h-4 flex-1 items-center rounded bg-white/10 px-1">
                        <span
                          {@attach attachTimelineDot(0)}
                          class="size-2.5 rounded-full bg-white"
                        ></span>
                      </div>
                    </div>

                    <div class="flex items-center gap-2">
                      <span class="w-12 shrink-0 text-[11px] leading-3 text-white/75">Сдвиг</span>
                      <div class="relative flex h-4 flex-1 items-center rounded bg-white/10 px-1">
                        <span
                          {@attach attachTimelineDot(1)}
                          class="size-2.5 rounded-full bg-white"
                        ></span>
                      </div>
                    </div>

                    <div class="flex items-center gap-2">
                      <span class="w-12 shrink-0 text-[11px] leading-3 text-white/75">Финиш</span>
                      <div class="relative flex h-4 flex-1 items-center rounded bg-white/10 px-1">
                        <span
                          {@attach attachTimelineDot(2)}
                          class="size-2.5 rounded-full bg-white"
                        ></span>
                      </div>
                    </div>
                  </div>
                </div>

                <div class="-mx-2 -mb-2 overflow-x-auto">
                  <SettingsTimeline
                    class="min-w-[640px]"
                    frame={true}
                    open={true}
                    {theme}
                    locale="ru"
                    label="Переход"
                    segments={timelineSegments}
                    total={timelineTotal}
                    defaults={TIMELINE_DEFAULTS.segments}
                    controller={demoTimelinePlayer}
                    min={20}
                    step={10}
                    unit="ms"
                    onChange={handleTimelineChange}
                  />
                </div>
              </div>
            </article>
          {/if}
        </div>
      </section>
    {/if}

    <!-- Сцена (scene) -->
    {#if sceneVisible}
      <section class="flex flex-col gap-3">
        {@render sectionTitle("Сцена", "Live Scene")}

        <article class="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 text-black">
          <header class="flex flex-wrap items-center justify-between gap-2">
            {@render cardTitle("Параметры сцены", "sliders-horizontal")}
            <span class="font-mono text-[11px] tabular-nums text-black/60">
              spring {sceneSpring.stiffness}/{sceneSpring.damping}/m{trimNum(sceneSpring.mass)}
            </span>
          </header>

          <!-- Live preview canvas -->
          <div
            class={`relative isolate flex min-h-[clamp(560px,calc(100dvh-240px),900px)] w-full overflow-hidden rounded-lg bg-[var(--sp-stage)] p-4 ${anchorAlignmentClass(sceneSettings.anchor)}`}
          >
            <button
              type="button"
              aria-label="Нажмите, чтобы проверить переход карточки"
              onclick={() => {
                scenePulse = !scenePulse;
              }}
              class="relative flex flex-col items-start justify-between text-left text-white select-none"
              style={`width: ${sceneSettings.size}px; min-height: ${sceneSettings.size}px; padding: ${sceneSettings.padY}px ${sceneSettings.padX}px; border-radius: ${sceneSettings.radius}px; background: ${sceneSettings.color}; opacity: ${sceneAlpha}; transform: ${scenePulse ? "scale(1.06) rotate(2deg)" : "scale(1) rotate(0deg)"}; box-shadow: ${sceneSettings.elevated ? "0 18px 40px -12px rgba(0,0,0,0.45)" : "none"}; transition: width ${sceneSettings.duration}ms ${sceneBezierCss}, min-height ${sceneSettings.duration}ms ${sceneBezierCss}, padding ${sceneSettings.duration}ms ${sceneBezierCss}, border-radius ${sceneSettings.duration}ms ${sceneBezierCss}, background-color ${sceneSettings.duration}ms ${sceneBezierCss}, opacity ${sceneSettings.duration}ms ${sceneBezierCss}, transform ${sceneSettings.duration}ms ${sceneBezierCss};`}
            >
              <div class="flex w-full flex-col gap-1">
                <span class="truncate text-[14px] leading-4 text-white">
                  {sceneSettings.title || "Без заголовка"}
                </span>
                <span class="line-clamp-3 text-[11px] leading-3 text-white/75">
                  {sceneSettings.note}
                </span>
              </div>

              <svg viewBox="0 0 120 36" class="my-2 h-8 w-full opacity-80" aria-hidden="true">
                <path
                  d={sceneAxisSparklineD}
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>

              <!-- 3 WAAPI phase bars driven by scenePlayer -->
              <div class="flex w-full flex-col gap-1 pb-1.5">
                <span
                  {@attach attachScenePhase(0)}
                  class="block h-1 w-full origin-left rounded-full bg-white/85"
                ></span>
                <span
                  {@attach attachScenePhase(1)}
                  class="block h-1 w-full origin-left rounded-full bg-white/65"
                ></span>
                <span
                  {@attach attachScenePhase(2)}
                  class="block h-1 w-full origin-left rounded-full bg-white/45"
                ></span>
              </div>

              <div
                class="flex flex-wrap items-center"
                style={`column-gap: ${sceneSettings.gapX}px; row-gap: ${sceneSettings.gapY}px;`}
              >
                <span class="rounded bg-black/25 px-1.5 py-0.5 font-mono text-[11px] leading-3 tabular-nums text-white">
                  {trimNum(sceneSettings.size)}px
                </span>
                <span class="rounded bg-black/25 px-1.5 py-0.5 font-mono text-[11px] leading-3 tabular-nums text-white">
                  r{trimNum(sceneSettings.radius)}
                </span>
                <span class="rounded bg-black/25 px-1.5 py-0.5 font-mono text-[11px] leading-3 tabular-nums text-white">
                  {sceneSettings.duration}ms
                </span>
              </div>
            </button>

            <!-- Real schema-driven <SettingsPanel> -->
            <SettingsPanel
              contained={true}
              panelId={SCENE_PANEL_ID}
              storageLabel="svelte-kit-scene"
              settings={sceneSettings}
              defaultSettings={SCENE_DEFAULTS}
              onSettingsChange={(patch) => {
                sceneSettings = { ...sceneSettings, ...patch };
              }}
              onReset={resetScene}
              groups={sceneGroups}
              defaultOpenSections={["geometry", "style", "motion", "content"]}
              easingTargets={sceneEasingTargets}
              springTargets={sceneSpringTargets}
              players={scenePlayers}
              curveSectionTitle={{ ru: "Ось", en: "Axis" }}
              curveSectionIcon="waypoints"
              defaultDockCorner="bottom-center"
            >
              {#snippet curveSection()}
                <AxisEditor
                  bare={true}
                  points={sceneAxisPoints}
                  handles={sceneAxisHandles}
                  selected={sceneAxisSelected}
                  lineStyle={sceneAxisLineStyle}
                  onPointsChange={(next) => {
                    sceneAxisPoints = next;
                  }}
                  onHandlesChange={(next) => {
                    sceneAxisHandles = next;
                  }}
                  onSelect={(idx) => {
                    sceneAxisSelected = idx;
                  }}
                  onLineStyleChange={(next) => {
                    sceneAxisLineStyle = next;
                  }}
                />
              {/snippet}
            </SettingsPanel>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 text-[12px] leading-4 text-black/65">
            <span class="min-w-0 font-mono tabular-nums [overflow-wrap:anywhere]">
              {sceneSettings.color} ({sceneSettings.opacity}%) · {sceneBezierCss} · {sceneSettings.anchor}
            </span>
            <span>Нажмите на карточку, чтобы увидеть переход</span>
          </div>
        </article>
      </section>
    {/if}

    <!-- Админка (admin) -->
    {#if adminVisible}
      <section class="flex flex-col gap-3">
        {@render sectionTitle("Админка", "Admin")}

        <article class="min-w-0 rounded-2xl bg-white p-2 text-black">
          <AdminDemo
            {theme}
            onThemeChange={(next) => {
              setTheme(next);
            }}
          />
        </article>
      </section>
    {/if}
  </div>
</div>

<style>
  .kit-examples {
    column-width: 304px;
    column-gap: 10px;
    margin-bottom: -10px;
  }
  .kit-examples > article {
    break-inside: avoid;
    margin-bottom: 10px;
  }

  .kit-header {
    grid-template-areas: "title layers search theme";
    grid-template-columns: 1fr auto minmax(0, 1fr) auto;
  }
  .kit-header h1 { grid-area: title; }
  .kit-layers { grid-area: layers; }
  .kit-search {
    grid-area: search;
    justify-self: end;
    width: min(100%, 176px);
  }
  .kit-theme { grid-area: theme; }

  .kit-header :global([data-segment]) {
    box-shadow: none;
    background: var(--sp-row-hover);
  }
  .kit-header :global([data-segment] > [aria-hidden]) {
    border-radius: 8px;
  }
  .kit-layers :global([data-segment-option]) {
    padding-inline: 12px;
  }
  .kit-layers :global([data-segment-option][aria-pressed="false"]:not(:hover)) {
    color: color-mix(in srgb, var(--color-black) 70%, transparent);
  }
  .kit-header :global(button:focus-visible),
  .kit-layers label:has(select:focus-visible) {
    outline: 2px solid currentColor;
    outline-offset: -3px;
  }
  @media (width < 1080px) {
    .kit-header {
      grid-template-areas: "title search theme" "layers layers layers";
      grid-template-columns: auto 1fr auto;
    }
    .kit-layers :global([data-segment-option]) {
      flex: 1 0 auto;
      padding-inline: 6px;
    }
  }
  @media (width < 520px) {
    .kit-header {
      grid-template-areas: "title title theme" "layers search search";
      grid-template-columns: 128px minmax(0, 1fr) auto;
    }
    .kit-search { width: 100%; }
  }
</style>
