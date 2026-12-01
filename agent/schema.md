## Структура схемы

Справочник пакета `@veevtamm/settings-panel`. Читать по строке из `AGENTS.md`. Термины ниже не заменять.

```ts
const groups: SettingsGroup<TSettings>[] = [
  { id: "timings", title: "Timings", icon: "timer", sections: [
    { title: "Педаль", settings: [...] },
  ]},
  { id: "elements", title: "Elements", icon: "layout-grid", sections: [
    { title: "Кадр", settings: [...], toggles: [...], custom: [
      { id: "skipCells", after: "rowSkip",
        render: ({ settings, onSettingsChange, rowReset }) => (
          <SettingCells value={settings.skipCells} onChange={(skipCells) => onSettingsChange({ skipCells })} {...rowReset("skipCells")} />
        ),
        keys: [{ key: "skipCells", label: "Пропуски" }] },
    ]},
    { title: "Цвет", colors: [...] },   // /2 Соты submenu; /2 **Цвета** и /5 **Цвет** = свои группы
  ]},
];
```

### Реестр параметров

Один параметр — одна запись: key, `label`, контрол, диапазон, `default`, `info`, `layer`. Из неё: `DEFAULTS` = `defaultsOf(P)`, тип `SettingsOf<typeof P>`, ряды `P.driftSpeed` или `...rowsOf(P, […])`. Параметры из нескольких ключей — тоже одна запись: `param.range({ from: { key, default }, to: { key, default }, … })`, `param.pair({ fields: [{ key, default, … }, …] })`, `param.player({ total: { key, default }, phases: [{ key, default, start?: { key, default }, stagger?: { step: { key, default }, count } }] })` — ключи попадают в `SettingsOf` / `defaultsOf`; имя записи (`P.wght`) — не ключ settings. Плеер в сцене: `{ ...P.reel, controller }`.

Store из реестра: `const store = createParamStore(P, { storageKey, legacyKeys?, migrate? })` → `useLocalSettingsStore(store)`. Load проверяет тип каждого ключа (число — конечное и в `min`–`max`, цвет — `normalizeHex`, enum / якорь / ориентация — из списка, range упорядочен), лишние ключи выкидывает, битый JSON = дефолты; save пишет только `storageKey`. Руками `getSnapshot` / `save` в новых сценах не писать.

```ts
const P = defineParams({
  driftSpeed: param.number({
    label: L("Скорость", "Speed"), default: 100,
    min: 20, max: 250, step: 5, unit: "%",
    layer: "motion",
  }),
  fontWghtMin: param.value({ default: 200, layer: "type" }),
  rubberInvert: param.toggle({
    label: L("Инверсия", "Invert"), default: false, layer: "motion",
  }),
});
type TSettings = SettingsOf<typeof P>;
const DEFAULTS = defaultsOf(P);
// sections: [{ title: L("Лента", "Tape"), settings: [P.driftSpeed] }]
```

**Новые сцены — только через реестр; старые inline-схемы работают, миграция по мере правок.** `SettingsPanel` линтит схему в консоль; полный проход с `params: P` — `lintSettingsSchema`.

- **Слои групп.** Проба на playground: секция — объект сцены (Сцена, Карточка, Заголовок, Плашки), шесть имён там не заголовки. Подходящего глифа нет — иконку секции не ставить (`icon` у группы можно опустить). Остальные проекты не переносить, пока проба не принята. Старый словарь, если сцена ещё на нём: заголовки групп — только из словаря слоёв: **Тайминги** (`timings`, `timer`) · **Раскладка** (`layout`, `layout-grid`) · **Шрифт** (`type`, `type`) · **Цвет** (`color`, `palette`) · **Движение** (`motion`, `activity`) · **Сетка** (`grid`, `columns-3`). `SettingsLayer` в коде = те же id. Группа = слой (что за закон), подсекция = свободно (чаще элемент сцены: Заголовок / Модуль / Лента). «Elements» больше не заводить — его содержимое расходится по слоям (фон → Цвет, размеры → Раскладка, анимации → Движение). Сценные группы вне словаря: /2 **Соты** (`honeycomb`) — с пометкой в AGENTS сцены. experimental и dilusa мигрированы целиком; folio / vn-manage — по мере правок.
- **Словарь величин (канон).** Одно слово — одно понятие на всех сценах; лейблы рядов — русские (`L("рус","English")`), английские слова в RU-панели не оставлять (Type → Шрифт (слой; «Тип» по-русски = вид, не набор), Gutter → Жёлоб, Stretch → Растянуть, Hover → Наведение, Load → Загрузка, Difference → Разница). Единица всегда в поле (`unit`), шаг = различимое глазом. Имена продуктов (Guide, About, Decrypt) — как есть.

| Величина | ru | en | unit | step |
|---|---|---|---|---|
| длительность фазы / перехода | Длительность | Duration | ms | 10 |
| появление (reveal) | Появление | Appear | ms **или** vh — один ключ = одна единица | 10 / 1 |
| Lenis lerp | Сглаживание | Smoothing | — | 0.005 |
| Lenis duration | Длительность Lenis | Lenis duration | s | 0.1 |
| размер шрифта | **Кегль** (не Размер) | Size | px | 1 |
| трекинг | Трекинг | Tracking | em | 0.01 |
| кернинг | Кернинг | Kerning | % | 0.5 |
| межстрочное | **Интерлиньяж** (не Между строками) | Leading | % | 1 |
| wght шрифта | Толщина | Weight | wght | 10 |
| толщина обводки | Толщина обводки | Stroke width | px | 0.5 |
| тип стыка обводки | Тип стыка | Join | — | — |
| тип колонок сетки | Тип сетки | Grid type | — | — |
| сторона модуля / картинки | Сторона / Модуль | Side / Module | px | 1 |
| скругление | Скругление | Corner radius | px | 1 |
| внутренние отступы (pad) | Отступы (pair) | Padding | px | 1 |
| поля сетки (margin) | Поля сетки | Margins | px | 1 |
| зазор между рядами / колонками | Между строками / Между колонками | Row gap / Column gap | px | 1 |
| колонки | Колонки / Модулей в строке | Columns / Modules per row | — | stepper |
| цвет | Фон / Текст / Обводка / Цвет | Background / Text / Stroke / Color | hex | — |
| прозрачность затемнения | Прозрачность оверлея | Overlay opacity | % | 1 |
| paint сетки | Линии / Заливки (не Overlay) | Lines / Fills | hex + % | — |
| скорость движения сцены | Скорость | Speed | % | 5 |
| скорость ленты | Скорость ленты | Marquee speed | px/s | 1 |
| узлы оси | **Точки** | Points | — | stepper 2–12 |
| докат / резинка / инерция | Докат / Резинка / Инерция | Coast / Rubber / Inertia | % | 5 |
| дистанция скролла (эффект за N px) | Дистанция | Distance | px | 10 |

Разводить смыслы, а не делить одно слово: **Cover** → «Обложка» (страница) / имя фазы «Фон (клип)» (ms); **Фон** — только цвет; **Толщина** — только шрифт; **Тип** — всегда с уточнением; **Скорость** — только % сцены. Полный аудит лейблов по сценам — в истории задачи, канон — эта таблица; нет величины в таблице → добавить сюда в той же задаче.
- Группы: словарь слоёв — **Тайминги** (`timings`, `timer`) · **Раскладка** (`layout`, `layout-grid`) · **Шрифт** (`type`, `type`) · **Цвет** (`color`, `palette`) · **Движение** (`motion`, `activity`) · **Сетка** (`grid`, `columns-3`); заголовки групп — `L(ru, en)` из словаря. Исключение сцены: /2 **Соты** (`honeycomb`). Служебные id: `panel` (вид окна), `bezier-view` / `axis-view` (виды Безье и оси, не слои сцены). Подсекции свободные (ряды сцены — в AGENTS приложения). Глаз на группе: /2 Соты `honeycombShowGrid` + dock `LayoutGridToggle`; /5 /6 /7-grids Сетка `showLayoutGrid`. Одна группа в окне сцены — шапка без шеврона, крестик `x` в поле 28 закрывает окно (как **Назад**). `headerAction` = любой контрол справа в шапке секции или группы (experimental /6 Replay на группе Тайминги). `headerLeading` = контрол слева от заголовка (назад в папке). Оверлей сетки: два цвета с `opacityKey` (chrome 28+1+102+1+56); `visibilityKey` = глаз 16 у шеврона секции **или группы**; folio Grid — на группе, ряды `untitled`. Быстрый показ — кнопка 34 в Dock Bar (`dockExtra` / `LayoutGridToggle` с `aria-pressed`; вкл = заливка `--sp-fill` + `--sp-fg`, выкл = muted); лейблы контролов RU («Фон», «Якорь»).
- `defaultOpenSections` — id слоёв, которые есть на сцене (`timings` · `layout` · `type` · `color` · `motion` · `grid`) плюс служебные, если секция есть: `"honeycomb"` (/2 Соты), `"panel"` / `"bezier"` / `"curves"` (старые id; Безье и ось — отдельные окна по кнопкам дока, в списке слоёв сцены их нет; id в `defaultOpenSections` на эти окна не влияет).
- Схема может зависеть от settings (`groups(settings.someToggle)`) — скрытые ряды не рендерятся, значения в storage остаются.

