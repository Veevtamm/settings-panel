<script lang="ts">
  import {
    LUCIDE_ICON_NAMES,
    TransitionPlayer,
    readPanelTheme,
    subscribePanelTheme,
    writePanelTheme,
    type AxisHandle,
    type CubicBezier,
    type PanelTheme,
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
    dangerFillClass,
    dangerTextClass,
    swatchButtonClass,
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

  const COLOR_ROLES = [
    { name: "ink / black", token: "bg-black", desc: "Капсулы, текст на бумаге", swatchStyle: "background: var(--color-black);" },
    { name: "paper / white", token: "bg-white", desc: "Окна, текст на чернилах", swatchStyle: "background: var(--color-white);" },
    { name: "stage", token: "bg-[var(--sp-stage)]", desc: "Серый фон стенда", swatchStyle: "background: var(--sp-stage);" },
    { name: "danger", token: "dangerFillClass", desc: "Удаление и сброс", swatchStyle: "background: var(--sp-danger);" },
  ] as const;

  const WHITE_OPACITY_ROLES = [
    { label: "white / 75", desc: "Вторая строка", style: "background: color-mix(in srgb, var(--color-white) 75%, transparent);" },
    { label: "white / 50", desc: "Единицы, подписи", style: "background: color-mix(in srgb, var(--color-white) 50%, transparent);" },
    { label: "white / 25", desc: "Превью, ховер", style: "background: color-mix(in srgb, var(--color-white) 25%, transparent);" },
  ] as const;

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
  let activeLayer = $state<KitLayer>("all");
  let searchQuery = $state("");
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
    { id: "reset", label: "Сбросить всё", icon: "trash-2" as const, tone: "danger" as const },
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
  let demoCode = $state("");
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

<div
  data-new-ui=""
  data-settings-panel=""
  data-panel-theme={theme}
  data-chrome=""
  class="min-h-screen bg-[var(--sp-stage)] px-8 pt-6 pb-28 text-[14px] leading-4 text-[color:var(--sp-on-stage)]"
>
  <div class="flex flex-col gap-10">
    <!-- Top Filter Bar -->
    <header
      class="sticky top-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-2 text-black shadow-[0_4px_16px_rgba(0,0,0,0.12)]"
    >
      <div class="flex flex-wrap items-center gap-3">
        <div class="flex items-center gap-1.5 pl-1">
          <PanelIcon name="sliders-horizontal" class="size-5" />
          <span class="text-[14px] leading-4">Settings Panel · Svelte 5 Kit</span>
        </div>

        <Segment
          surface="paper"
          value={activeLayer}
          options={LAYER_OPTIONS}
          onChange={(next) => {
            activeLayer = next as KitLayer;
          }}
        />
      </div>

      <div class="flex items-center gap-2">
        <label class="relative flex h-6 items-center gap-1 rounded px-1.5 inset-ring inset-ring-black">
          <PanelIcon name="search" class="size-4 text-black/50" />
          <input
            type="search"
            bind:value={searchQuery}
            placeholder="Поиск карточки..."
            aria-label="Поиск карточки"
            class="h-6 w-40 bg-transparent text-[14px] leading-4 text-black outline-none placeholder:text-black/50 [&::-webkit-search-cancel-button]:hidden"
          />
          {#if searchQuery}
            <button
              type="button"
              aria-label="Очистить поиск"
              onclick={() => {
                searchQuery = "";
              }}
              class="flex size-4 items-center justify-center rounded text-black/50 fine-hover:hover:text-black"
            >
              <PanelIcon name="x" class="size-4" />
            </button>
          {/if}
        </label>

        <Segment
          surface="paper"
          value={theme}
          options={THEME_OPTIONS}
          onChange={(next) => {
            setTheme(next === "dark" ? "dark" : "light");
          }}
        />
      </div>
    </header>

    {#if visibleCount === 0}
      <div class="flex w-[296px] flex-col items-center justify-center gap-2 rounded-2xl bg-white p-6 text-center text-black">
        <PanelIcon name="search" class="size-5 text-black/50" />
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
      <section class="flex flex-col gap-6">
        <h2 class="px-1 text-[20px] leading-6 text-[color:var(--sp-on-stage)]">
          Основа · Foundation
        </h2>
        <div class="flex flex-wrap items-start gap-8">
          {#if isCardVisible("foundation", "Цвета")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Цвета</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
                <div class="flex flex-col gap-1">
                  {#each COLOR_ROLES as role (role.name)}
                    <div class="flex items-center gap-2 rounded-lg px-2 py-1.5 inset-ring inset-ring-black/15">
                      <span
                        data-photo-edge=""
                        class="size-6 shrink-0 rounded"
                        style={role.swatchStyle}
                      ></span>
                      <div class="min-w-0">
                        <div class="truncate text-[14px] leading-4">{role.name}</div>
                        <div class="truncate text-[11px] leading-3 text-black/50">{role.desc}</div>
                      </div>
                    </div>
                  {/each}
                </div>

                <div class="flex flex-col gap-2 rounded-lg bg-black p-2 text-white">
                  <div class="flex items-center justify-between text-[11px] leading-3 text-white/50">
                    <span>Прозрачность white на ink</span>
                    <span>swatch</span>
                  </div>
                  <div class="grid grid-cols-3 gap-1.5">
                    {#each WHITE_OPACITY_ROLES as item (item.label)}
                      <div class="flex flex-col gap-1">
                        <span class="h-5 w-full rounded" style={item.style}></span>
                        <span class="font-mono text-[11px] leading-3 text-white">{item.label}</span>
                        <span class="text-[11px] leading-3 text-white/50">{item.desc}</span>
                      </div>
                    {/each}
                  </div>
                  <div class="flex items-center justify-between pt-0.5">
                    <span class={`text-[14px] leading-4 ${dangerTextClass}`}>Удалить параметр</span>
                    <div class="flex items-center gap-1.5">
                      <span class={`rounded px-1.5 py-0.5 text-[11px] leading-3 ${dangerFillClass}`}>
                        Danger
                      </span>
                      <button
                        type="button"
                        aria-label="Образец цвета"
                        class={swatchButtonClass}
                        style={`background: ${pickerColor};`}
                      ></button>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          {/if}

          {#if isCardVisible("foundation", "Шрифты")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Шрифты</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
                <div class="flex flex-col gap-2 px-1 py-1">
                  <div class="flex items-baseline justify-between gap-2 border-b border-black/10 pb-2">
                    <span class="text-[14px] leading-4">Чернила и бумага</span>
                    <span class="font-mono text-[11px] leading-3 tabular-nums text-black/50">
                      14/16
                    </span>
                  </div>

                  <div class="flex items-baseline justify-between gap-2 border-b border-black/10 pb-2">
                    <span class="text-[11px] leading-3 text-black/50">
                      Подпись секции, единицы
                    </span>
                    <span class="font-mono text-[11px] leading-3 tabular-nums text-black/50">
                      11/12
                    </span>
                  </div>

                  <div class="flex items-baseline justify-between gap-2 pb-1">
                    <span class="font-mono text-[14px] leading-4 tabular-nums">
                      0123456789 · 240 px
                    </span>
                    <span class="font-mono text-[11px] leading-3 tabular-nums text-black/50">
                      Mono
                    </span>
                  </div>
                </div>

                <div class="rounded-lg bg-black p-2 text-white">
                  <div class="flex items-center justify-between">
                    <span class="text-[14px] leading-4">cubic-bezier</span>
                    <span class="font-mono text-[14px] leading-4 tabular-nums text-white/75">
                      0.23, 1, 0.32, 1
                    </span>
                  </div>
                </div>
              </article>
            </div>
          {/if}

          {#if isCardVisible("foundation", "Иконки")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">
                Иконки · {LUCIDE_ICON_NAMES.length} шт.
              </h3>
              <article class="flex w-[560px] max-w-full flex-col gap-1 rounded-2xl bg-white p-2 text-black">
                <div class="grid max-h-[260px] grid-cols-5 gap-1 overflow-y-auto pr-0.5 [scrollbar-width:thin] sm:grid-cols-6">
                  {#each LUCIDE_ICON_NAMES as iconName (iconName)}
                    <div
                      class="flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-center inset-ring inset-ring-black/10"
                      title={iconName}
                    >
                      <PanelIcon name={iconName} class="size-5" />
                      <span class="w-full truncate text-[11px] leading-3 text-black/50">
                        {iconName}
                      </span>
                    </div>
                  {/each}
                </div>
              </article>
            </div>
          {/if}
        </div>
      </section>
    {/if}

    <!-- Атомы (atoms) -->
    {#if atomsVisible}
      <section class="flex flex-col gap-6">
        <h2 class="px-1 text-[20px] leading-6 text-[color:var(--sp-on-stage)]">
          Атомы · Atoms
        </h2>
        <div class="flex flex-wrap items-start gap-8">
          {#if isCardVisible("atoms", "Состояния ряда")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Состояния ряда</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Числа и диапазоны")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Числа и диапазоны</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Выбор и переключатели")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Выбор и переключатели</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Текст и пары")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Текст и пары</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Чипы, ячейки и стыки")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">
                Чипы, ячейки и стыки
              </h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Дата и месяц")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Дата и месяц</h3>
              <article class="flex w-[296px] flex-col gap-1.5 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Радио и чекбоксы")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Радио и чекбоксы</h3>
              <article class="flex w-[296px] flex-col gap-1.5 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Комбобокс")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Комбобокс</h3>
              <article class="flex w-[296px] flex-col gap-1.5 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Код")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Код</h3>
              <article class="flex w-[296px] flex-col gap-1.5 rounded-2xl bg-white p-2 text-black">
                <CodeField
                  error={demoCodeError}
                  onChange={(code) => {
                    demoCode = code;
                    demoCodeError = code.length === 6 && code !== "000000";
                  }}
                />
                <div class={`flex items-center justify-between px-1 text-[11px] leading-3 ${demoCodeError ? dangerTextClass : "text-black/50"}`}>
                  <span>{demoCodeError ? "Неверный код" : "Шесть цифр · 000000"}</span>
                  <span class="font-mono tabular-nums">{demoCode || "—"}</span>
                </div>
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Скраб")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Скраб</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row layout="scrub">
                    <span class="flex h-8 w-full items-center justify-between gap-2">
                      <span class="decoration-1 underline-offset-[3px] group-hover/row:underline">Сторона</span>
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
                    </span>
                    <div class="w-full pt-1 pb-1">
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
                  </Row>
                </div>
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Диапазон")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Диапазон</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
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
                        <button
                          type="button"
                          aria-pressed={weightOpen}
                          aria-label="Линейка"
                          onclick={() => {
                            weightOpen = !weightOpen;
                          }}
                          class={`flex size-6 items-center justify-center rounded ${weightOpen ? "bg-white text-black" : "text-white fine-hover:hover:inset-ring fine-hover:hover:inset-ring-white"}`}
                        >
                          <PanelIcon name="settings-2" class="size-5" />
                        </button>
                      </span>
                    </span>
                    {#if weightOpen}
                      <div class="w-full pt-1 pb-1">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Поле")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Поле</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Ориентация")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Ориентация</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Фит")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Фит</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Порядок")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Порядок</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row label="Порядок">
                    <span class="relative flex h-6 shrink-0 overflow-hidden rounded inset-ring inset-ring-white">
                      {#each [
                        {
                          id: "start",
                          label: "С начала",
                          x: 3.4,
                          y: 2.4,
                          d: "M 0 10.6 L 0 0.6 C 0 0.27 0.27 0 0.6 0 C 0.93 0 1.2 0.27 1.2 0.6 L 1.2 10.6 C 1.2 10.93 0.93 11.2 0.6 11.2 C 0.27 11.2 0 10.93 0 10.6 Z M 5.6 8 C 5.93 8 6.2 8.27 6.2 8.6 C 6.2 8.93 5.93 9.2 5.6 9.2 L 2.6 9.2 C 2.27 9.2 2 8.93 2 8.6 C 2 8.27 2.27 8 2.6 8 L 5.6 8 Z M 7.6 5 C 7.93 5 8.2 5.27 8.2 5.6 C 8.2 5.93 7.93 6.2 7.6 6.2 L 2.6 6.2 C 2.27 6.2 2 5.93 2 5.6 C 2 5.27 2.27 5 2.6 5 L 7.6 5 Z M 10.6 2 C 10.93 2 11.2 2.27 11.2 2.6 C 11.2 2.93 10.93 3.2 10.6 3.2 L 2.6 3.2 C 2.27 3.2 2 2.93 2 2.6 C 2 2.27 2.27 2 2.6 2 L 10.6 2 Z",
                        },
                        {
                          id: "center",
                          label: "Из центра",
                          x: 2.4,
                          y: 4.4,
                          d: "M 7.6 6 C 7.93 6 8.2 6.27 8.2 6.6 C 8.2 6.93 7.93 7.2 7.6 7.2 L 3.6 7.2 C 3.27 7.2 3 6.93 3 6.6 C 3 6.27 3.27 6 3.6 6 L 7.6 6 Z M 9.1 3 C 9.43 3 9.7 3.27 9.7 3.6 C 9.7 3.93 9.43 4.2 9.1 4.2 L 2.1 4.2 C 1.77 4.2 1.5 3.93 1.5 3.6 C 1.5 3.27 1.77 3 2.1 3 L 9.1 3 Z M 10.6 0 C 10.93 0 11.2 0.27 11.2 0.6 C 11.2 0.93 10.93 1.2 10.6 1.2 L 0.6 1.2 C 0.27 1.2 0 0.93 0 0.6 C 0 0.27 0.27 0 0.6 0 L 10.6 0 Z",
                        },
                        {
                          id: "end",
                          label: "С конца",
                          x: 3.4,
                          y: 2.4,
                          d: "M 8 10.6 L 8 0.6 C 8 0.27 8.27 0 8.6 0 C 8.93 0 9.2 0.27 9.2 0.6 L 9.2 10.6 C 9.2 10.93 8.93 11.2 8.6 11.2 C 8.27 11.2 8 10.93 8 10.6 Z M 6.6 8 C 6.93 8 7.2 8.27 7.2 8.6 C 7.2 8.93 6.93 9.2 6.6 9.2 L 5.6 9.2 C 5.27 9.2 5 8.93 5 8.6 C 5 8.27 5.27 8 5.6 8 L 6.6 8 Z M 6.6 5 C 6.93 5 7.2 5.27 7.2 5.6 C 7.2 5.93 6.93 6.2 6.6 6.2 L 3.6 6.2 C 3.27 6.2 3 5.93 3 5.6 C 3 5.27 3.27 5 3.6 5 L 6.6 5 Z M 6.6 2 C 6.93 2 7.2 2.27 7.2 2.6 C 7.2 2.93 6.93 3.2 6.6 3.2 L 0.6 3.2 C 0.27 3.2 0 2.93 0 2.6 C 0 2.27 0.27 2 0.6 2 L 6.6 2 Z",
                        },
                      ] as item (item.id)}
                        <button
                          type="button"
                          aria-pressed={orderValue === item.id}
                          aria-label={item.label}
                          onclick={() => {
                            orderValue = item.id;
                          }}
                          class={`flex size-6 items-center justify-center transition-colors duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${orderValue === item.id ? "bg-white text-black" : "text-white/50 fine-hover:hover:text-white"}`}
                        >
                          <svg class="size-4" viewBox="0 0 16 16" aria-hidden="true">
                            <path d={item.d} fill="currentColor" transform={`translate(${item.x} ${item.y})`} />
                          </svg>
                        </button>
                      {/each}
                    </span>
                  </Row>
                </div>
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Кнопка")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Кнопка</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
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
                        <PanelIcon name="spline" class="size-5" />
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Кнопки")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Кнопки</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
                <span class="flex w-full items-center gap-1">
                  <button
                    type="button"
                    aria-label="Сбросить"
                    class="flex size-8 shrink-0 items-center justify-center rounded-lg border border-black text-black fine-hover:hover:bg-black fine-hover:hover:text-white"
                  >
                    <PanelIcon name="eraser" class="size-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Сохранить"
                    class="flex size-8 shrink-0 items-center justify-center rounded-lg border border-black text-black fine-hover:hover:bg-black fine-hover:hover:text-white"
                  >
                    <PanelIcon name="save" class="size-5" />
                  </button>
                  <button
                    type="button"
                    class="flex h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded-lg border border-black px-2 text-[14px] leading-4 text-black fine-hover:hover:bg-black fine-hover:hover:text-white"
                  >
                    <PanelIcon name="send" class="size-5" />
                    Опубликовать
                  </button>
                </span>
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Чипы")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Чипы</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Цвет")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Цвет</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Подпись, хоткеи, тост")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Подпись, хоткеи, тост</h3>
              <article class="flex w-[296px] flex-col gap-1.5 rounded-2xl bg-white p-2 text-black">
                <div data-capsule="" class="flex flex-col rounded-lg bg-black">
                  <Row label="Ширина" hint="Сторона минус отступы слева и справа">
                    <span class="font-mono text-[14px] leading-none text-white/50">172 px</span>
                  </Row>
                  <Row label="Скрыть бар">
                    <span class="flex items-center gap-1">
                      <kbd class="pointer-events-none flex h-6 min-w-6 items-center justify-center rounded px-1 text-[14px] leading-none text-white opacity-50 inset-ring inset-ring-white">
                        <svg viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3" />
                        </svg>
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("atoms", "Пароль")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Пароль</h3>
              <article class="flex w-[296px] flex-col gap-1.5 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}
        </div>
      </section>
    {/if}

    <!-- Организмы (organisms) -->
    {#if organismsVisible}
      <section class="flex flex-col gap-6">
        <h2 class="px-1 text-[20px] leading-6 text-[color:var(--sp-on-stage)]">
          Организмы · Organisms
        </h2>
        <div class="flex flex-wrap items-start gap-8">
          {#if isCardVisible("organisms", "Секция")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Секция</h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("organisms", "Перестановка рядов")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">
                Перестановка рядов
              </h3>
              <article class="flex w-[296px] flex-col gap-1 rounded-2xl bg-white p-2 text-black">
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("organisms", "Палитра")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Палитра</h3>
              <article class="flex w-[296px] flex-col gap-1.5 rounded-2xl bg-white p-2 text-black">
                <header class="flex h-4 items-center justify-between px-1">
                  <span class="flex items-center gap-1">
                    <PanelIcon name="palette" class="size-5" />
                    <span class="text-[14px] leading-4">Палитра</span>
                  </span>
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
              </article>
            </div>
          {/if}

          {#if isCardVisible("organisms", "Движение")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Движение</h3>
              <MotionWindow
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
          {/if}

          {#if isCardVisible("organisms", "Ось")}
            <div class="flex w-max max-w-full flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Ось</h3>
              <AxisEditor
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
          {/if}

          {#if isCardVisible("organisms", "Таймлайн")}
            <div class="flex w-[min(992px,100%)] flex-col gap-2">
              <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Таймлайн</h3>
              <article class="flex w-full flex-col gap-2 rounded-2xl bg-white p-2 text-black">
                <!-- Live WAAPI stage driven by TransitionPlayer -->
                <div class="flex flex-col gap-1.5 rounded-lg bg-black p-2.5 text-white">
                  <div class="flex items-center justify-between text-[11px] leading-3 text-white/50">
                    <span>WAAPI-фазы · скраб, Play/Pause, 100%/50%/25%</span>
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

                <div class="-mx-2 -mb-2">
                  <SettingsTimeline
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
              </article>
            </div>
          {/if}
        </div>
      </section>
    {/if}

    <!-- Сцена (scene) -->
    {#if sceneVisible}
      <section class="flex flex-col gap-6">
        <h2 class="px-1 text-[20px] leading-6 text-[color:var(--sp-on-stage)]">
          Сцена · Live Scene
        </h2>

        <div class="flex w-full flex-col gap-2">
          <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Сцена</h3>
          <article class="flex w-full flex-col gap-2 rounded-2xl bg-white p-2 text-black">
            <div class="flex flex-wrap items-center justify-between gap-2 px-1 pt-0.5">
              <p class="text-[11px] leading-3 text-black/50">
                Живая сцена на реальном <code>&lt;SettingsPanel&gt;</code>: откройте окно сцены,
                таймлайн, палитру, движение или ось в доке внизу.
              </p>
              <span class="font-mono text-[11px] leading-3 tabular-nums text-black/50">
                spring {sceneSpring.stiffness}/{sceneSpring.damping}/m{trimNum(sceneSpring.mass)}
              </span>
            </div>

            <!-- Live preview canvas -->
            <div
              class={`relative isolate flex min-h-[760px] w-full overflow-hidden rounded-2xl bg-[var(--sp-stage)] p-6 ${anchorAlignmentClass(sceneSettings.anchor)}`}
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

            <div class="flex flex-wrap items-center justify-between gap-2 px-1 pb-0.5 text-[11px] leading-3 text-black/50">
              <span class="font-mono tabular-nums">
                {sceneSettings.color} ({sceneSettings.opacity}%) · {sceneBezierCss} · {sceneSettings.anchor}
              </span>
              <span>Нажмите на карточку для проверки перехода</span>
            </div>
          </article>
        </div>
      </section>
    {/if}

    <!-- Админка (admin) -->
    {#if adminVisible}
      <section class="flex flex-col gap-6">
        <h2 class="px-1 text-[20px] leading-6 text-[color:var(--sp-on-stage)]">
          Админка · Admin
        </h2>

        <div class="flex w-full flex-col gap-2">
          <h3 class="px-1 text-[11px] leading-3 text-[color:var(--sp-on-stage)]">Админка</h3>
          <article class="flex w-full flex-col gap-2 rounded-2xl bg-white p-2 text-black">
            <AdminDemo
              {theme}
              onThemeChange={(next) => {
                setTheme(next);
              }}
            />
          </article>
        </div>
      </section>
    {/if}
  </div>
</div>
