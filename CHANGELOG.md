# Changelog

Install a fixed version with a git tag: `"@veevtamm/settings-panel": "github:Veevtamm/settings-panel#v1.3.1"`. Without `#tag` npm takes `main`.

## 1.3.1

### Changed

- Danger red is `#ff2a2a`, denser than the previous coral.
- README describes the Svelte 5 panel, kit, and install path.

### Fixed

- Kit color chips use `--sp-on-stage` and `--sp-on-danger`.
- The color-role check scans `.svelte` and `.ts` classes.
- Agent docs name the current color roles.

## 1.3.0

### Added

- `AdminShell` and `AdminEditor` accept a `projectFields` snippet for combining built-in rows and custom fields. The catalog preserves optional `project.fields` across drafts, saves and publication.

### Changed

- The kit uses a compact header, responsive example columns and full-width previews for the timeline, scene and admin.
- Panel icons default to 16 px. Use `class="size-5"` for a 20 px glyph. Header buttons keep their hit areas and show a subtle hover background.
- Scrub and range tracks expand and collapse smoothly. Windows, dropdowns, combobox results and admin actions respect reduced motion.

### Fixed

- Radio and checkbox groups align with adjacent rows. The six code inputs share the full available width.
- Expanding an example in the kit keeps it in its column.

## 1.2.0

### Added

- The kit includes 89 custom panel icons. The `/core` entry exports `PANEL_GLYPHS`, `PANEL_GLYPH_NAMES`, and `isPanelGlyph`. Existing Lucide names and saved SF Symbol aliases still resolve.
- The playground gallery at `/kit#icons` previews each icon at 16 and 20 px on light and dark surfaces and in the danger color, alongside a 40 px sample.

### Changed

- The dock, timeline, fields and admin share the same icons. Timeline clips, single and range sliders, replay, reset, deletion and publishing now have distinct symbols. Smaller sizes use heavier relative strokes.
- Scrub buttons keep their icon when open and indicate the active state with a contrasting background.

### Fixed

- Segmented enum controls now display the `from-start`, `from-center` and `from-end` marks specified in the schema.

## 1.1.0

### Added

- Page fields in the admin **Страницы** window publish with the same bar as the home order. The site passes `pagesDirty`, `onResetPages`, and `onPublishPages`. Publish and reset touch only what changed.

### Changed

- Admin windows sit in a row on the dock, like the scene panel. One window opens centered. The next one shifts the row. Drag pulls a window out of the row. **Сбросить** puts it back.
- Collapse / expand all uses `list-chevrons-down-up` and `list-chevrons-up-down`.
- The copy toast sits above the dock when the dock is on the bottom, so it stays inside the frame.
- The kit hex field lines up with the number beside it, and its underline shows on hover and focus.

## 1.0.0

### Changed

- **Universal Svelte 5 rewrite (React-free):** rewrote `SettingsPanel`, `SettingsTimeline`, `AdminShell`, and the entire kit (`src/svelte/kit/*`) using Svelte 5 runes (`$state`, `$derived`, `$effect`, `$props`, snippets, `{@attach}`). Pure framework-agnostic core lives in `src/core/*` and `src/lib/*` (zero UI framework imports, enforced by `test/core-purity.test.ts`).
- **Imperative mounts:** added `mountSettingsPanel` and `mountAdminShell` with `.update()` and `.destroy()` for non-Svelte hosts.
- **Unified `/kit` playground:** single Vite 8 + Svelte 5 stand (`playground/svelte-kit/KitApp.svelte`) covering Foundation, all Atoms, Organisms, Live Scene, and in-memory Admin (`AdminDemo.svelte`).
- **Unified theme inversion:** light ↔ dark swaps `--color-black` ↔ `--color-white` across all windows, dock, timeline, and `/kit`.
- **Window sizing & layout:** windows hug their content height (`height: fit-content`, bottom edge sets `max-height`), resize from bottom corners up to 2× min width (3× for project editor: `300–900px`), and clamp inside viewport/container bounds (`DOCK_INSET = 12`). Window and section headers share a uniform `8px` horizontal inset; section reset dot matches row reset dot (`4px`, `scale-150` hover).
- **Dock & controls polish:** smooth 200ms ease-out expand/collapse for scene action cluster and dock search input; compact `72×24` inline `AnchorPick` (`mode="1x3"`); square `24×24` hotkey caps (`⌘` `\`, `⌘` `M`); progressive edge fade on calendar year scroller (`DateField` / `MonthField`); pinned window footers; in-window delete confirmation overlay; Russian admin preview label updated to «Предпросмотр».

### Removed

- Removed all React components, hooks, dependencies (`react`, `react-dom`, `lucide-react`), and `⌘Z` undo history.

## 0.5.6

### Changed

- `ColorPicker` / `ColorFormat`: removed `HSL` format, leaving `HEX` and `RGB`.

## 0.5.5

### Added

- `SECTION_ROW_BAGS` single registry for section row bags, shared by rendering, `lintSettingsSchema`, and playground/kit coverage tests (`playground/kit-catalog.ts`).
- `AdminShell`: password sign-in (`signInKind="password"`), async sign-in/save/publish/discard callbacks, `discardAdminDraft` («Удалить черновик»), and `pages` slots for public page sections with panel rows.
- `/kit`: sticky layer filter bar, search across cards, and a dedicated **Состояния** card.

### Changed

- `SettingsPanel` runs the full contract on the kit chrome: `players`, `changeModel`, `formatDefaultsHandoff`, `useSettingsHistory` (`⌘Z` / `⇧⌘Z`), `⌘M`, `?settings=`, `refs`, `PairGlyph`, `easingId`, `trailing`, `visibilityKey`, `valueReset`, `defaultDockCorner`. Dead legacy chrome props removed.
- `SettingsTimeline` renders inside `KitTheme` tokens (`--sp-paper` / `--sp-ink`).
- `Track` uses a thin bar handle for both scrub and range sliders (`handle="square"` removed); `NumberStepper` buttons use outline at rest and white fill on hover; active white buttons no longer draw a black inner ring on hover; section titles, `TimelinePick`, `TargetPick`, and dropdown rows highlight with underline; clicking a changed row label resets it along with the dot.
- `adminSlug` transliterates Cyrillic; `resetAdminHome` resets only `home` without clearing catalog hidden/removed marks.
- Playground `/` renders the real `<SettingsPanel>` and `<SettingsTimeline>` instead of a manual copy; `SettingStrokeJoin`, `SettingChips`, `SettingCells`, and `SettingSkipReplay` use the kit chrome.

## 0.5.4

### Changed

- Admin dock **Просмотр** / Preview sits on the right, behind its own divider. On shows the draft behind the dock, off shows the published site. The eye opens and closes with the mode and on hover. The label follows the panel language.
- The project editor pencil appears in the dock only while that window is open. The other buttons ease apart. Hover turns the pencil into a close mark.

## 0.5.3

### Changed

- The date and month calendars open as a floating menu. The field stays one row.

## 0.5.2

### Changed

- Kit fields, not scene rows: radio, checkboxes, combobox, date and month.

## 0.5.1

### Changed

- The timeline window zooms with the wheel and pans with Shift+wheel. Double-click the ruler to show the whole duration. A clip dragged past the right edge lengthens the scene. Cropped edges fade.
- Overlapping clips stack on extra rows. A moved clip leaves a rounded dashed shape underneath. The playhead is dragged only by its time badge. Trim edges use a horizontal resize cursor. Ruler labels use tenths of a second on short timelines.

## 0.5.0

### Changed

- A clip eases into a new position and length. The plate grows and shrinks with the rows. Dragging still follows the pointer.
- The timeline window is no longer named Fork.

## 0.4.9

### Changed

- The timeline window is one black plate: a ruler, clips, speed at 100% / 50% / 25%, and a rows toggle. Clip duration is a field. The old inspector dock is gone. The same window is a frame on `/kit`.

## 0.4.8

### Changed

- Agent notes live in `agent/` beside `AGENTS.md`. The package ships that folder.
- Panel settings has a title. The version sits on the right of that title at 11px.
- Hide dock works: ⌘\ on an Apple keyboard, Ctrl+\ otherwise. Hiding closes the open windows. Pressing it again brings the dock back.
- A dragged row lifts with its grip. Grip dots are 4px. A project row lifted out of a stack is rounded on all four corners.
- Admin lists, info rows, and people reorder. Dragging a row does not move the window. Home opens with the same section animation. A published project reads “online” in English.
- The kit shows a wrong password: a red stroke on the field and the line «Неверный пароль».
- The curve window samples 24 frames over 400 ms and can draw how fast the easing moves.
- Admin catalog behavior lives in one module, with tests.

## 0.4.7

### Changed

- The playground rebuilds its clips only when a clip input changes: durations, columns, lead, and the two easings. A type size or a color no longer recreates the animations.
- Unreachable classic-chrome files are gone, including the section list, the old windows, snapshots, the transfer menu, the spring editor, and the glyph picker. `SettingsTimeline` stays.

## 0.4.6

### Fixed

- A detached window clears the page bar only where the bar crosses it. Beside the bar, and in a project without one, the window sits 12 px from the bottom edge.
- Every kit window keeps the 296 px floor. A corner drag cannot leave the card narrower.
- A docked window stops 8 px above the page bar and scrolls inside.

## 0.4.5

### Changed

- A new-chrome switch slides its knob over 200 ms. Reduced motion snaps.
- A section chevron rotates 180° in 150 ms instead of swapping glyphs.
- A window enters from the dock: 6 px toward the bar, origin on that edge. A top dock shifts up; a bottom dock shifts down.
- The scene cluster on the dock changes width at once. The bar recenters once the size settles, not on every frame.
- Press scale `0.97` over 160 ms ships in the package stylesheet. Buttons with `data-no-press` stay still.

## 0.4.4

### Changed

- The panel paints ABC Areal and ABC Areal Mono. A stored font no longer changes the face.
- Kit foundations show the primitives (ink, paper, danger) and the row roles: black, white, white at 75 / 50 / 25, and danger. Moon swaps black and white through those roles.
- New chrome type is 14/16 for the row, the number, the unit, and the code, and 11/12 for the caption, the second line, and the badge.
- The segment thumb sits inside the track stroke.

## 0.4.3

### Changed

- The classic panel is gone. `SettingsPanel` is the new kit chrome. `SettingsTimeline` stays. `/` is the new-style playground.
- Dock and windows track the pointer, rubber-band at the edge, and settle with a spring. A flick picks the dock slot. Row reorder springs into place. Curve handles stay under the finger while the plot rescales.
- The page bar sits at the bottom center.
- Project rows: a draft blurs its cover and shows `file-text`. Hidden and removed still blur. Menu icons are 16. Photo numbers are the row order and update while dragging.
- Delete asks with outlined buttons: `x` on Cancel, `trash-2` on Delete. Publish shows `send` to the left of the word. Reset in that row is the eraser.
- A wrong code paints a red stroke on each digit. Masked password dots are larger and sit closer together. The trash glyph sits one pixel higher in its slot.

## 0.4.2

### Changed

- New-kit numbers use tabular figures: fields, the scrub, the stepper, the dock badge, and «2 из 8».
- An open dock glyph crossfades to `x` over 200ms, opacity and scale.
- A photo has a 1px hairline at 10% of the opposite ink. On paper the stroke is ink; on an ink row it is paper.
- Multiline text wraps with `text-wrap: pretty`.
- The segment thumb, the anchor thumb, and the dock snap move with `transform`.
- A gap chip flashes on a wheel step. Hover no longer flashes it.

## 0.4.1

### Added

- Kit colors are roles: `--sp-menu`, `--sp-on-menu`, `--sp-danger`, `--sp-on-danger`, `--sp-stage`, `--sp-on-stage`. `npm run check` fails when a class uses a raw hex or a Tailwind palette color.
- An open dock button swaps its glyph for `x` on hover, so the click reads as closing that window.

### Changed

- The admin gate follows the language switch: Sign in, Enter the code, Wrong code.
- The add-media progress bar is half of the button width minus 16. The button stays the same width.
- The text block has no scrollbar. Text that does not fit fades at the edge, the same way the menu does.

## 0.4.0

### Changed

- Admin section counts on **Участники** and **Загруженные фото** are 11.
- The shared text field and the masked password typecheck, so `npm run check` passes on this tag.

## 0.3.9

### Added

- `ProjectMenu` — the 220 project menu (`#161616`, white border). A custom item can bring its own glyph.

### Changed

- A text value that still fits one row underlines when the pointer is on that text and while it is being edited.
- Admin stand matches the site checklist: a white reset dot on a field that differs from the published copy, pages use `sliders-horizontal`, projects use `folder`, the editor header is a pencil, «Добавить участника» is only a plus. The row menu adds **Редактировать** and **Снять с сайта** / **Опубликовать**; the editor menu omits edit. The menu closes when the pointer leaves it and the button.
- The credit delete control is the 24 field button. The credit block’s inset is 4, the same as a row.

## 0.3.8

### Added

- `@veevtamm/settings-panel/admin` — admin template (`AdminShell`): six-digit gate, project list, pages, project editor. No studio-specific fields. Info **Показ** is `Коротко` | `Полностью`. The app owns the catalog and the password check. Playground `/admin`.
- Kit frame **Иконки**: every glyph in the set, 20px slot, name underneath.

### Changed

- A closed classic window drops its backdrop blur until it opens again. The open and close motion stays.
- Spring settle time is the same millisecond, found without a 1 ms scan of the whole duration.
- List drag (kit rows, project list, photo row, admin) is one gesture. Admin reads dock and windows from `kit-chrome` and does not load the palette, spring, or axis editors.

## 0.3.7

### Added

- `TextField` on the kit. Multiline copy sits in the black section block with no title above. A single line stays on a normal row.
- Kit project header has no back chevron.

## 0.3.6

### Added

- `@veevtamm/settings-panel/kit` — the chrome `/new` is built from (`ScreenDock`, `ParametersPanel`, `Section`, `Row`, `ValueField`, `MotionWindow`, `AxisWindow`). A project composes these. `SettingsTimeline` stays the timeline window.
- `style: "new"` on a connected panel draws that same frame. Classic stays the default.
- `ProjectRow` — the kit project list row (284×44, thumb 36). `image` or `tone`, `status` `draft` / `hidden`, `cue={false}` hides the hover chevron.
- `CodeField` — six-digit code on the kit and the admin gate.

## 0.3.5

### Playground

- The empty «Добавить медиа» hint uses the same 11/16 and the same line as «2 из 8», at 50% opacity.

## 0.3.2

### Changed

- Glyphs are `PanelIcon` (`@veevtamm/settings-panel/panel-icon`). `SfSymbol` stays as an alias.
- Axis `sharp` 1 samples a straight polyline from point to point. In the new style, **Угловая** draws those lines for the whole axis; the row is **Линия**.
- A new-style menu picks up or down before it animates. Both sides use the same 4px move off the anchor and scale from 0.98.

### Playground

- Kit: project header matches the list row type and gaps. Password and code underline once a value is in. Code digits use ABC Areal Mono.

## 0.3.1

### Changed

- **Style switch** shows the `/new` interface: its dock, sections and rows. It does not recolor the old panel. Presets, the font row and the old dock stay on **Старый**.

## 0.3.0

### Added

- **Style switch.** Panel Settings **Стиль**: Старый | Новый (`style` in `${panelId}:panel-settings`, omit = old). New shows the `/new` interface — its dock, sections and rows. Features absent there (presets, font, the old dock) stay absent. Scene Reset does not clear it.
- `besidePanelId` — while that window is open, this docked scene window sits one panel width aside. Its float is stored on `panelId`, so dragging it does not move the other window.
- Lucide `lock` (Tools `651:7145`), `log-in` (`467:4635`), `log-out` (`467:4638`), `folder-tree` (`468:5636`), `app-window-mac` (`468:4738`) in the panel glyph set.
- `hideDock` — scene window without a Dock Bar (second panel on a shared site bar).
- `togglePanel(panelId)` — open or close the scene window.
- `DockBarDivider` exported for `dockExtra`.
- `sceneIcon` — Dock Bar scene trigger (default `sliders-horizontal`).
- `sceneLabel` — Dock Bar hover chip for that trigger (default «Панель сцены»).
- `panelFontRow` / `chromeLayoutRow` — hide Panel Settings **Шрифт** and **Положение** (default on).
- `versionRow={false}` — hide Panel Settings **Версия** (default on).
- A scene window with a single group uses a close `x` instead of a section chevron. The `x` closes the window.
- `dockSearch={false}` — no лупа and no trailing Dock Bar divider when Reset/Copy are also off.
- Panel Settings has a **Хоткеи** subsection (closed by default): Hide dock, Undo, Redo. Apple shows ⌘ · ⇧; Windows / Linux show Ctrl · Shift. Bindings use physical `KeyboardEvent.code` (Z / M / Backslash), not the layout letter. Hidden when `hideShortcut` / `undoShortcut` are off. ⌘M is not listed.
- Dock Bar hover: a short name chip (`--sp-tooltip`, caret) on each button, like the macOS Dock. Top bar → below the icon; bottom bar → above. Not the native `title`.
- `TextSetting.rows` — default stays a 3-line textarea. `rows: 1` is a single-line field, 28px.
- `valueReset={false}` — hide per-row reset dots and the dock change badge. Default on.
- `headerLeading` — control before the group title. `headerAction` stays on the right. Sole-group close is the same 28px field button.

### Fixed

- Dock search (and other in-flow chrome) no longer inherits the scene’s `font-weight` / `text-transform` / stretch. The bar stays in the scene tree; windows already portal to `body`. On experimental `/9` the 700 Areal wrapper made «Поиск» look like small caps.
- Panel Settings **Шрифт** now changes the panel in apps that use Tailwind `@theme inline` (experimental on Vercel). Those builds pin `.font-sans` to Geist, so swapping the `--font-sans` variable did nothing.
- Bezier (and other) `PanelSelectList` overlays no longer grow past the bottom of the screen: if 192px does not fit below the trigger, the list opens upward and shrinks to the remaining viewport.

### Changed

- Playground is the place to see the panel's controls: scene objects plus the widgets, eye, spring, Bezier, axis and timeline. Each one changes the card or its animation. A group id no longer has to be one of the six layers, and a section icon can be omitted.
- Timeline inspector header: the 328 column shows **Таймлайн** with the `timer` glyph (dropdown only when there is more than one player).
- Timeline transport speed (×1 / ×3 / ×5 / ×10) uses Lucide `circle-gauge` (Tools `468:6042`), not `timer`.
- Field 28 (`FieldButton`) On uses `--sp-dock-fill`, like a pick cell — Light `--sp-fill` (`line`) matches frosted glass. Hover is a CSS fill, not an inline background that blocked it.
- Light segment / pick On uses `--sp-dock-fill` (`dim`), not `line` — `line` matches frosted glass on a dark page, so Ru|Eng and sun|moon disappeared into the panel. Dark is unchanged (`dock-fill` = `line`).
- Panel Settings **Шрифт** is a dropdown **176**: Geist (default), SF Pro, Helvetica Neue, Georgia. Geist uses Geist Mono for numbers; the OS fonts use SF Mono. No extra font files. Scene Reset does not clear it.
- Panel Settings is its own window (header `x`, like spring / Bezier / axis). Scene panel and the timeline close each other; the gear does not.
- Spring, Bezier and axis windows get a 20 `x` close on the header, in the same slot as a section chevron. Dock buttons still toggle.
- Dock Bar: a divider sits between the scene+timeline group and the spring / Bezier / axis group.
- Spring stiffness, damping and mass rows use the same expandable scrub slider as scene number fields (28 `settings-2` toggle). Settle duration (and other `readOnly` numbers) is plain muted mono text, not a Field.
- Dock Bar: Copy’s count badge no longer widens the Reset·Copy slot, so the gap before Fold matches the other 4px button gaps.
- Spring, Bezier and axis windows drag from the 8px top edge like the scene panel (`chromeFloat` in panel-settings). They magnet only to their own dock slot, not the Dock Bar. The dragged window stacks above the others. «Положение» docks them again. Dragging a window no longer selects field text.
- Named subsection titles line up with row labels at rest; the grip no longer leaves a 4px gap.
- Preset row has 3 numbered slots in their own 86 track. Transfer (`link`) is a separate Field 28 to the left of that track; collapse/expand-all is a 20px glyph to the right, like a section chevron.
- Light Dock Bar: the open button uses `dim` (`#a9a9a9`), not `line` — `line` matches frosted glass on a dark page and the On state disappeared.
- Dock search keeps the 34 `search` button; the 240 field opens to its right instead of replacing the glyph.
- Timeline stagger lines («строка 1») use the same `text/main` as phase names, not dim. The stagger chevron sits to the right of the name, before the curve 28 — not next to the hover grip.
- Axis editor: a **Точки** stepper (2–12) under the plot; Corner/Smooth still applies to the selected knot.
- Dark Bezier / axis plot fill uses `raised` (`#242424`), like Light, so the graph reads against the `surface` field. The axis canvas paints that fill on the full inner square, not only the letterboxed screen.

## 0.2.0

### Breaking

- The pointer is gone: `places`, `where` and `?place=` are removed from the schema and the panel.

### Added

- **Changed-only filter.** Click the changes badge on the dock to leave only changed rows in the scene panel; click again to show all.
- **Undo / redo.** ⌘Z / ⇧⌘Z over panel edits (session only, not persisted), with a toast on the dock. Scrub drags merge into one step; Reset, presets, links and files are one step each. `undoShortcut={false}` turns the keys off.
- **Settings transfer.** A `link` cell in the Presets row opens a menu:
  - «Ссылка с настройками» copies a URL with `?settings=` holding only the changed keys;
  - «Сохранить в файл» saves `<panelId>-settings.json` with all page keys and the preset slots;
  - «Открыть файл» loads such a file.
  Only this page's keys with a matching type are applied. The `?settings=` param is removed from the URL after it is applied.
- **Spring window.** Prop `springTargets` plus a `springs: Record<id, {stiffness, damping, mass}>` field. The dock gets an `activity` button after the timer. Helpers: `springValue`, `springSettleMs`, `springLinearEasing` (a CSS `linear()` curve).
- **Registry for multi-key params.** `param.range`, `param.pair` and `param.player` keep defaults of every key in one registry entry.
- **`createParamStore(P, { storageKey })`.** Load / save for `useLocalSettingsStore` straight from the registry: it validates types, clamps numbers, drops unknown keys and falls back to defaults on broken JSON. Also exported as `@veevtamm/settings-panel/param-store`.
- **Playground.** `npm run playground` opens `https://settings-panel.localhost` with every control, the timeline, Bezier, axis and spring.
- **Version in Panel Settings.** The gear view shows a read-only «Версия» row; `PANEL_VERSION` is exported.
- **Checks.** `npm run check` (types + vitest) and a GitHub Action on push / PR.

### Changed

- `shell.tsx` is split: dock, sections, chrome windows, change model, history, snapshots and transfer now live in their own modules.

## 0.1.0

- First package release: scene panel, Dock Bar, timeline dock, Bezier and axis windows, presets, `defineParams` registry.
