# Settings Panel

[English](README.md)

Панель настроек сцены и дизайн-кит на Svelte 5. Кнопка **слайдеров** в Dock Bar — тайминги, раскладка и движение. **Spline** — окно **Движение** (Безье и пружина). **Waypoints** — plot оси. Ряд цвета открывает палитру. **Шестерёнка** — язык, тема и сброс положения самой панели. `shortcut={true}` включает ⌘M на панель сцены. ⌘\ по умолчанию прячет весь док; `hideShortcut={false}` отдаёт ⌘\ сцене.

Пакет без React. Страница на Svelte ставит `SettingsPanel` напрямую. Другой хост вызывает `mountSettingsPanel`.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Что умеет

- Dock Bar — белый бар с кнопками (шестерёнка открывает настройки панели отдельным окном; панель сцены и таймлайн закрывают друг друга; Движение, ось, поиск, Reset, Copy), по умолчанию сверху по центру; перетаскивается в любой угол или вниз по центру.
- Ряды из схемы: числа, тоглы, цвета, enum, пары, диапазоны, easing-кривые, пружины. Ряд перетаскивается внутри секции. Число тянется в сторону: весь диапазон примерно на 180px, Shift ускоряет в десять раз. Середина степпера — 4px на шаг. Клик без сдвига по-прежнему открывает ввод.
- Окно **Движение**: Безье и пружина в одном окне. У пружины жёсткость, затухание и масса, график отклика и время до покоя. `springLinearEasing` превращает пружину в CSS-кривую `linear()`.
- Клик по бейджу изменений оставляет только изменённые ряды.
- Перенос настроек ссылкой (`?settings=`) или копирование изменённых значений как новых дефолтов.
- Таймлайн анимации (`SettingsTimeline`): одна чёрная дорожка с линейкой и клипами, скорость 100% / 50% / 25%, ряды, длительность полем, пунктир сдвинутого клипа, несколько анимаций в одном окне, своя кнопка таймлайна в баре, `hideBelow` / `enabled`, фазы в ms или `vh`.
- Дизайн-кит (`@veevtamm/settings-panel/kit`): `ScreenDock`, `FloatWindow`, `Section`, `Row`, поля, меню, календарь, пикер цвета. Виджеты сцены: чипы, матрица пропусков, join обводки, редактор оси (`AxisEditor`).
- Русский и English
- Тёмная и светлая тема: чернила и бумага меняются местами (`--color-black` ↔ `--color-white`)
- Сброс ряда и копирование новых дефолтов
- Собственные иконки панели и дополнительные иконки Lucide. `/kit#icons` открывает галерею: имя, 16, 20 и 40 px.
- Свои настройки на каждую сцену в `localStorage`
- Каркас админки (`@veevtamm/settings-panel/admin`): вход по коду или паролю (`signInKind`), список проектов, секции публичных страниц с рядами панели (`pages`), настраиваемые ряды редактора (`projectFields`) с данными сайта в `project.fields`, сброс черновика (`discardAdminDraft`) и async-колбэки сохранения/публикации. Карандаш редактора появляется в доке только с окном. **Предпросмотр** стоит справа. Каталог и проверка секрета остаются в проекте.

## Установка

Пакет на GitHub, не в npm.

```bash
npm install github:Veevtamm/settings-panel
```

Зафиксировать версию — через тег: `github:Veevtamm/settings-panel#v1.3.1`. Что поменялось между версиями — в [`CHANGELOG.md`](CHANGELOG.md).

Пиры: `svelte` 5, `clsx`, `tailwind-merge`. Панель — ABC Areal, цифры и код — ABC Areal Mono. Файлы лежат в `playground/fonts`.

## Подключение

CSS (Tailwind 4). `@source` смотрит на `src` пакета относительно этого файла:

```css
@import "@veevtamm/settings-panel/styles.css";
@source "../node_modules/@veevtamm/settings-panel/src";
@custom-variant fine-hover (@media (hover: hover) and (pointer: fine));
```

Next.js может держать панель через `mountSettingsPanel`. Пакет нужно добавить в `transpilePackages`:

```ts
const nextConfig = {
  transpilePackages: ["@veevtamm/settings-panel"],
};

export default nextConfig;
```

Полный пример компонента — в [английском README](README.md#quick-start). Схемы страниц (`settings.ts`) пишутся в каждом проекте. Хост без Svelte монтирует ту же панель через `mountSettingsPanel` из `@veevtamm/settings-panel/mount`.

## Для ИИ-агентов

Вход для агента — [`AGENTS.md`](AGENTS.md). Карта контролов, схема, подключение и ловушки лежат рядом в [`agent/`](agent/) и едут вместе с пакетом на GitHub.

После установки скопируй `.cursor/rules/settings-panel.mdc` из пакета в `.cursor/rules/` приложения и укажи в `AGENTS.md` приложения путь `node_modules/@veevtamm/settings-panel/AGENTS.md`.

Ключ хранения: `<project>-<scene>-settings`. `createParamStore` из реестра `defineParams` отдаёт чтение и запись и проверяет каждое сохранённое значение.

Пока правишь панель рядом с сайтом: `"file:../settings-panel"`. Если сайт на Next.js — ещё `turbopack.root` = родитель обеих папок. Не править копию в `node_modules`.

`npm run playground` открывает `https://settings-panel.localhost` (через Portless). `/` — стенд: Основа, Атомы, Организмы, живая сцена и админка в памяти. `/kit#icons` открывает галерею иконок. `npm run check` — типы и тесты.

## Лицензия

[MIT](LICENSE)
