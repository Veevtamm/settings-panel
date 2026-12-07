# AGENTS — settings-panel

Вход для агентов: стек и контракт. Карта, схема, подключение, админка, кит и ловушки — в `agent/`, по одной задаче. Для людей — `README.md` (EN) и `README.ru.md` (RU).

## Чужой проект (и этот тоже)

`AGENTS.md` и папка `agent/` едут вместе с пакетом. Сначала этот файл. Затем один файл из таблицы, который называет задача.

- Этот репозиторий / клон: `AGENTS.md` и `agent/` в корне
- После `npm i github:Veevtamm/settings-panel`: `node_modules/@veevtamm/settings-panel/AGENTS.md` и `node_modules/@veevtamm/settings-panel/agent/`
- GitHub: https://github.com/Veevtamm/settings-panel/blob/main/AGENTS.md

В `AGENTS.md` приложения одна строка: панель — `@veevtamm/settings-panel`; вход — `AGENTS.md` пакета. Скопируй `.cursor/rules/settings-panel.mdc` из пакета в `.cursor/rules/` приложения.

## Куда смотреть

| Задача | Файл |
|---|---|
| выбрать или добавить ряд | `agent/controls.md` |
| схема, реестр, лейблы, слои | `agent/schema.md` |
| подключить на страницу: док, таймлайн, пресеты, storage | `agent/wiring.md` |
| перенос в новый проект | `agent/transfer.md` |
| админка сайта | `agent/admin.md` |
| цвет кита | `agent/kit.md` |
| кадры `/kit` и плейграунд | `agent/playground.md` |
| какой хром сейчас канон | `agent/chrome.md` |
| баг панели, жест, хоткей, размер | `agent/traps.md` |

## Stack

| Слой | Решение |
|------|---------|
| Kind | React 19 library (client components), TypeScript 7 |
| Styling | Tailwind CSS 4 utility classes + `--sp-*` tokens in `src/styles.css` |
| Fonts | ABC Areal Variable for text, ABC Areal Mono for digits and code. Files: `playground/fonts`. `--sp-font-sans` / `--sp-font-mono` point at them. No font row. A consumer that bakes another family into Tailwind `.font-sans` still gets Areal inside the panel |
| Package | `@veevtamm/settings-panel`, source exports (no `dist` build) |
| Manager | npm |
| Checks | `npm run check` = `tsc` + Vitest 4 (`test/*.test.ts`); GitHub Action `.github/workflows/check.yml` |
| Playground | `playground/` — Vite 8 + `@vitejs/plugin-react` + `@tailwindcss/vite`, `npm run playground` (devDependencies only, не в `files`) |

**Constraint:** new npm packages → update this Stack section. `"use client"` stays on UI modules. Pure modules (`lib/param-store`, `lib/spring`, `lib/settings-transfer`, `settings-panel/params`, `settings-panel/types`) — без `"use client"`, их можно звать из серверного кода.

## Infrastructure

- **Install:** `"@veevtamm/settings-panel": "github:Veevtamm/settings-panel"` (public GitHub); фиксированная версия — `#v0.5.2` (теги = `version` в `package.json`, что изменилось — `CHANGELOG.md`). Новая версия: bump `version` + `PANEL_VERSION` в `src/version.ts` (тест сверяет) + запись в `CHANGELOG.md` в той же задаче; тег ставится только вместе с коммитом по запросу.
- **Install (local, while editing the panel):** `"file:../settings-panel"` — same folder on disk; do not edit `node_modules`
- **New chrome:** `@veevtamm/settings-panel/kit`. `/` and `/kit` are built from these elements, and a project composes the same ones. `SettingsTimeline` stays the timeline window.
- **Admin:** `@veevtamm/settings-panel/admin` (`AdminShell`) — стенд `/admin` в памяти, в сайт не копировать. Живая админка — `agent/admin.md`.
- **Next.js consumer:** `transpilePackages: ["@veevtamm/settings-panel"]`. Local `file:` install: `turbopack.root` = parent of the app and this package (`path.join(__dirname, "..")`).
- **CSS:** `@import "@veevtamm/settings-panel/styles.css"` and Tailwind `@source` on this package `src`
- **Env vars:** none
- **Portless / deploy:** none — this is a library
- **License:** MIT

## Non-goals

- Scene `settings.ts` schemas — they stay in the consuming app
- Plot editors: `AxisCurveEditor` lives in this package (`curveSection`). `vertical-zone-editor` — optional, still in experimental until needed
- Scene-only chrome (Grid Kind Switch on `/7-grids`)
- shadcn, Next runtime APIs inside the panel
- Public npm registry

## Specifics

- Canonical implementation lives **here**. experimental and folio install `github:Veevtamm/settings-panel`. vn-manage still has a local copy — do not edit the copy; new kernel work stays here.
- Figma: Tools file `ttYXL5aqa6feFcY8oNkpwm`, page Panel System. Контракт агента — этот файл, справочники — `agent/`. В Connected Library карту не копировать.
- Storage keys stay per-scene in the app: `<project>-<scene>-settings`.
- Указка (`places` / `where` / `?place=`) удалена 28.09: в схемах `where` не писать, не возвращать без запроса.
- `PANEL_THEME_EVENT` is still `"experimental:panel-theme"` so existing localStorage listeners keep working.
- **Modules.** `settings-panel/shell.tsx` — тонкая оболочка над `new-scene.tsx` (окно сцены на ките). `dock.tsx` остаётся у `SettingsTimeline`. `change-model.ts` — чистая модель изменений (счётчик, Copy hand-off, Reset), панель её сейчас не вызывает. `use-history.ts` — undo, хук экспортируется, сцена его не монтирует. Старые `sections.tsx`, `section-rows.tsx`, `chrome-window.tsx`, `use-panel-window.ts`, `use-snapshots.ts`, `use-transfer.ts`, `transfer-menu.tsx`, `spring-editor.tsx` сняты: их никто не импортировал. Чистые: `lib/settings-transfer.ts`, `lib/spring.ts`, `lib/param-store.ts`. Новую логику — в модуль по смыслу, не обратно в `shell.tsx`. Новый кит: `kit-chrome.tsx` — док, окна, ряды и меню; админка импортирует его. `kit-ui.tsx` — палитра, движение и ось поверх этого. `row-order-drag.tsx` — один жест перестановки списка.
- Кадры `/kit` и плейграунд — `agent/playground.md`.

## Guide

Панель настроек сцены: тайминги, easing, цвета, сетка, шрифт, раскладка. Раньше — «motion panel» / «⌘M». Канон — этот репозиторий (`@veevtamm/settings-panel` с GitHub, не npm). experimental и folio ставят пакет; локально пока правишь ядро — `file:../settings-panel`. Правки ядра не делать в копиях приложений.

**Dock Bar** — горизонтальный glass-бар, по умолчанию сверху по центру (`defaultDockCorner`, 6 мест). Порядок кнопок: шестерёнка `settings` = **Panel Settings** (язык / тема / положение) | `sliders-horizontal` = **панель сцены** + таймер 34 (если есть `players`) | `activity` пружина · `spline` Безье · `waypoints` ось | `dockExtra` | Reset · Copy | лупа. Шестерёнка не открывает тайминги сцены. **Panel Settings** — своё окно с крестиком 20 `x`, как пружина / Безье / ось (`chromeFloat.settings`). Панель сцены и таймлайн закрывают друг друга; шестерёнка с ними не связана. `shortcut={true}` включает ⌘M на панель сцены. Схема-driven, без React Context: страница владеет `settings`, панель шлёт `Partial<TSettings>` через `onSettingsChange`.

Figma: файл [Tools](https://www.figma.com/design/ttYXL5aqa6feFcY8oNkpwm/Tools?node-id=0-1), страница `Panel System` (канон; `08  Session` — фильтр изменённых, undo, перенос, пружина) + `Proposals` (только то, чего нет в коде; сейчас **E4 триггеры** · **G6** сброс секции · **G9** драг за лейбл числового ряда · **G10** вариация `dices` · **G11** грип инспектора таймлайна (hover толкает шеврон)) + `_old`. G2 (сравнить с дефолтом) и G4 (действие и Страница) отклонены — не возвращать без запроса. Не плодить страницы. При расхождении канон = пакет.

## Поведение агента (всегда)

- **Эффект без ряда не сдавать.** Новый эффект, жест, шейдер или макет, в котором есть число, кривая, угол, сила, отступ, шаг или порог, готов только вместе с рядами панели в той же задаче. Сцена читает эти ряды. Дефолт ряда = значение, с которым эффект только что появился. Фраза «можно вынести в панель» после уже зашитого числа — промах, не предложение. Не оставлять тюнимое «на потом» и не хардкодить молча.
- **До кода спросить, только если набор или контрол не очевиден** (AskQuestion): какие величины вынести и какой вид ряда. Если пользователь сказал «сделай» и величину не вычеркнул — вынести те, что меняют картинку, дефолт = текущее поведение. Scrub — только для того, что крутят часто. Не выносить всё подряд молча.
- **Новый параметр** → подобрать контрол по карте в `agent/controls.md`; не изобретать новый тип ряда, если есть подходящий. Виджет только этой сцены — `custom`, не новый `Setting*`. Запись в реестр `defineParams` (label ru/en, info, default, `layer`), не три места; вторая секция — `refs`, не второй ряд; формула — `derived`, не число.
- **Контрол неоднозначен** → спросить пользователя (AskQuestion): если параметр можно отобразить больше чем одним видом (segment vs dropdown, число vs stepper, scrub или нет) или это особый вид (свой виджет, plot, timeline) — предложить варианты с коротким trade-off, не выбирать молча.
- Дефолт нового параметра = текущее поведение сцены (добавление параметра ничего не меняет визуально).
- В схему попадает только параметр, который **эта** страница читает. Чужой экран в ту же схему не тащить. Ряд, глаз, `derived` и окно (пружина, Безье, ось), чьё значение не меняет картинку или анимацию, не добавлять. Playground собирает возможности панели на одной сцене, и каждый ряд там тоже что-то меняет на карточке.
- **Одна версия.** Канон текущего хрома — `agent/chrome.md`. Старый хром и черновик таймлайна не возвращать без запроса.
- Новый контрол новой версии ставится на `/kit` своим кадром, тем же хромом, что на сцене.
- После изменения схемы панели — обновить описание страницы в `<repo>/AGENTS.md` (дефолты, storage key, что в scrub). Смотреть `console.warn` `settings-panel[<panelId>]` (линт схемы). Агент может вызвать `lintSettingsSchema({ groups, defaultSettings, defaultOpenSections, easingTargets, params: P })` — ненулевой массив = не оставлять.
- Добавил в саму панель новый тип ряда, контрол или фичу (`src/`) — обнови файл из таблицы «Куда смотреть» в той же задаче (ряд — `agent/controls.md`, ловушка — `agent/traps.md`). Правки ядра не делать в experimental / folio / vn-manage.
- Тайминги/дефолты сцены не «улучшать» без запроса — см. `motion.md` (Connected Library / раздатка курса), если файл есть в проекте.
- **Драг** — только пока зажата кнопка (`pointerHeld` / `bindPointerDrag`). Ховер без press ничего не двигает.

