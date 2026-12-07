# Settings Panel

[English](README.md)

Панель настроек сцены для Next.js. Кнопка **слайдеров** в Dock Bar — тайминги, цвета и раскладка. **Spline** — редактор Безье, **waypoints** — plot оси: отдельные окна, можно открыть вместе с панелью сцены. **Шестерёнка** — язык, тема, шрифт панели и сброс положения самой панели. `shortcut={true}` включает ⌘M на панель сцены. ⌘\ по умолчанию прячет весь док; `hideShortcut={false}` отдаёт ⌘\ сцене.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Что умеет

- Dock Bar — горизонтальный стеклянный бар с кнопками (шестерёнка открывает настройки панели отдельным окном; панель сцены и таймлайн закрывают друг друга; пружина, Безье и ось; поиск, Reset, Copy), по умолчанию сверху по центру; перетаскивается в любой угол или вниз по центру. Наведение на кнопку показывает короткое имя, как в Dock macOS.
- Ряды из схемы: числа, тоглы, цвета, enum, пары, диапазоны, плеер, easing-кривые. Ряд подсвечивается при наведении и перетаскивается внутри подсекции — само поле едет за курсором.
- Окно пружины (`springTargets`): жёсткость, затухание и масса со слайдерами как у числовых рядов, графиком отклика и временем до покоя; окно можно утащить за верхний край; `springLinearEasing` превращает пружину в CSS-кривую `linear()`
- Клик по бейджу изменений оставляет только изменённые ряды; ⌘Z / ⇧⌘Z отменяют и возвращают правки
- Перенос настроек: ссылка (`?settings=`) или файл `.json` вместе с пресетами
- Нижний таймлайн анимации (`SettingsTimeline`): одна чёрная плашка с линейкой и клипами, скорость 100% / 50% / 25%, ряды, длительность полем, пунктир сдвинутого клипа, несколько анимаций в одном окне, своя кнопка таймлайна в баре, `hideBelow` / `enabled`, Moment HUD, фазы в ms или `vh`
- Общие кастом-виджеты: чипы, матрица пропусков, shuffle, join обводки, редактор оси (`AxisCurveEditor` — ряд **Точки** stepper 2–12 под графиком). Поля кита, не ряды сцены: радио, флажки, комбобокс, дата и месяц (`RadioGroup`, `CheckboxList`, `Combobox`, `DateField`, `MonthField`)
- Русский и English
- Тёмная и светлая тема
- Пресеты, сброс ряда и копирование новых дефолтов
- Иконки Lucide из Tools **Panel / Icon** (16×16 в слоте 20×20)
- Свои настройки на каждую сцену в `localStorage`
- Шаблон админки (`@veevtamm/settings-panel/admin`): вход, список проектов, страницы и редактор. Каталог и проверка кода остаются в проекте

## Установка

Пакет на GitHub, не в npm.

```bash
npm install github:Veevtamm/settings-panel
```

Зафиксировать версию — через тег: `github:Veevtamm/settings-panel#v0.4.8`. Что поменялось между версиями — в [`CHANGELOG.md`](CHANGELOG.md).

Пиры: `react` 19, `react-dom` 19, `clsx`, `tailwind-merge`. Панель — ABC Areal, цифры и код — ABC Areal Mono. Файлы лежат в `playground/fonts`.

## Подключение

Next.js:

```ts
const nextConfig = {
  transpilePackages: ["@veevtamm/settings-panel"],
};

export default nextConfig;
```

CSS (Tailwind 4). `@source` смотрит на `src` пакета относительно этого файла:

```css
@import "@veevtamm/settings-panel/styles.css";
@source "../node_modules/@veevtamm/settings-panel/src";
@custom-variant fine-hover (@media (hover: hover) and (pointer: fine));
```

Полный пример компонента — в [английском README](README.md#quick-start). Схемы страниц (`settings.ts`) пишутся в каждом проекте. Чтобы значения переживали перезагрузку, `createParamStore(P, { storageKey })` из реестра `defineParams` отдаёт готовое чтение и запись для `useLocalSettingsStore` и проверяет каждое сохранённое значение.

## Для ИИ-агентов

Вход для агента — [`AGENTS.md`](AGENTS.md). Карта контролов, схема, подключение и ловушки лежат рядом в [`agent/`](agent/) и едут вместе с пакетом на GitHub.

После установки скопируй `.cursor/rules/settings-panel.mdc` из пакета в `.cursor/rules/` приложения и укажи в `AGENTS.md` приложения путь `node_modules/@veevtamm/settings-panel/AGENTS.md`.

Пока правишь панель рядом с сайтом: `"file:../settings-panel"` и `turbopack.root` = родитель обеих папок. Не править копию в `node_modules`.

`npm run playground` открывает `https://settings-panel.localhost` (через Portless). `/` — плейграунд: сцена, где смотрят поведение. `/admin` — шаблон админки на условном сайте. `/kit` — кит: все поля и состояния, их настраивают, и роли цвета и шрифта — сырое значение и работа, которая на него ссылается. `npm run check` — типы и тесты.

## Лицензия

[MIT](LICENSE)
