# Settings Panel

[Русский](README.ru.md)

Scene settings panel for Next.js. The **sliders** button in the Dock Bar opens scene timings, colors, and layout. **Spline** opens the Bezier editor, **waypoints** the axis plot — separate windows that can stay open with the scene panel. The **gear** opens the panel’s own language, theme, and a reset for dock position. Pass `shortcut={true}` if you want ⌘M for the scene panel. ⌘\ hides and shows the whole dock by default; `hideShortcut={false}` leaves ⌘\ to the scene.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Features

- Dock Bar — a horizontal glass bar of buttons (gear opens Panel Settings as its own window; scene panel and timeline close each other; spring, Bezier and axis; search, Reset, Copy), top center by default; drag it to any corner or to bottom center. Hover a button for a short name, like the macOS Dock.
- Schema-driven rows: numbers, toggles, colors, enums, pairs, ranges, player, easing curves. A row highlights on hover and can be dragged to reorder it inside its subsection; the row follows the pointer. Drag a number sideways and its whole range fits in about 180px (Shift is ten times faster). The middle of a stepper stays one step per 4px. A click without movement still edits.
- Spring window (`springTargets`): stiffness, damping and mass with expandable scrub sliders, a response graph and the settle time; drag the window from the top edge; `springLinearEasing` turns a spring into a CSS `linear()` curve
- Click the changes badge to see only changed rows; ⌘Z / ⇧⌘Z undo and redo panel edits
- Share settings as a link (`?settings=`) or save / open them as a `.json` file with presets
- Bottom animation timeline (`SettingsTimeline`): one black plate with a ruler and clips, speed at 100% / 50% / 25%, a rows toggle, duration as a field, a dashed ghost of a moved clip, several players on one window, its own timeline button in the bar, `hideBelow` / `enabled`, Moment HUD, phases in ms or `vh`
- Shared custom widgets: chips, skip cells, shuffle replay, stroke join, axis curve editor (`AxisCurveEditor` — **Точки** stepper 2–12 under the plot). Kit fields, not scene rows: radio, checkboxes, combobox, date and month (`RadioGroup`, `CheckboxList`, `Combobox`, `DateField`, `MonthField`)
- Russian and English UI
- Dark and light themes
- Presets, per-row reset, and copy-as-defaults
- Custom 20×20 panel icons and additional Lucide icons. Select a glyph at `/kit#icons` in the playground to see its name and compare it at 16, 20 and 40 px.
- Per-scene `localStorage`
- Admin template (`@veevtamm/settings-panel/admin`): code or password sign-in (`signInKind`), project list, public page sections with panel rows (`pages`), configurable project rows (`projectFields`) with site data in `project.fields`, draft discard (`discardAdminDraft`), and async publish/save callbacks. The editor’s pencil joins the dock only while that window is open: the other buttons ease apart, and the pencil closes it. Dock **Предпросмотр** / Preview sits on the right, behind its own divider. The eye is open while the page behind shows the draft, and closed on the published site; hover swaps the glyph. The label follows the panel language. The app keeps the catalog and checks the secret

## Installation

The package lives on GitHub, not npm.

```bash
npm install github:Veevtamm/settings-panel
```

To pin a version, add a tag: `github:Veevtamm/settings-panel#v1.3.0`. What changed between versions is in [`CHANGELOG.md`](CHANGELOG.md).

Peer dependencies: `react` 19, `react-dom` 19, `clsx`, `tailwind-merge`. The panel is ABC Areal; digits and code are ABC Areal Mono. The playground ships the files in `playground/fonts`.

## Setup

Next.js:

```ts
const nextConfig = {
  transpilePackages: ["@veevtamm/settings-panel"],
};

export default nextConfig;
```

CSS (Tailwind 4). Point `@source` at the package `src` from this file:

```css
@import "@veevtamm/settings-panel/styles.css";
@source "../node_modules/@veevtamm/settings-panel/src";
@custom-variant fine-hover (@media (hover: hover) and (pointer: fine));
```

## Quick Start

```tsx
"use client";

import { useState } from "react";
import {
  L,
  SettingsPanel,
  type SettingsGroup,
} from "@veevtamm/settings-panel";

type Settings = {
  durationMs: number;
  invert: boolean;
};

const DEFAULTS: Settings = { durationMs: 400, invert: false };

const groups: SettingsGroup<Settings>[] = [
  {
    id: "motion",
    title: L("Движение", "Motion"),
    icon: "timer",
    sections: [
      {
        title: L("Переход", "Transition"),
        settings: [
          {
            key: "durationMs",
            label: L("Длительность", "Duration"),
            min: 0,
            max: 2000,
            step: 10,
            unit: "ms",
          },
        ],
        toggles: [
          { key: "invert", label: L("Инверсия", "Invert") },
        ],
      },
    ],
  },
];

export function Scene() {
  const [settings, setSettings] = useState(DEFAULTS);

  return (
    <SettingsPanel
      panelId="demo-ui"
      storageLabel="demo"
      settings={settings}
      groups={groups}
      defaultSettings={DEFAULTS}
      onSettingsChange={(patch) =>
        setSettings((prev) => ({ ...prev, ...patch }))
      }
      onReset={() => setSettings(DEFAULTS)}
    />
  );
}
```

Open the scene and click the sliders button in the Dock Bar (the gear is language, theme, and dock position). Keep page schemas (`settings.ts`) in the app. This package is the panel, not the scene.

Phases and a playhead: pass `players={[player]}` to `SettingsPanel`, then mount `SettingsTimeline` with `showDockButton={false}` and `targets={[…]}` plus `SettingsMomentHud`. Canonical wiring is in [`agent/wiring.md`](agent/wiring.md).

## For AI agents

The agent entry is [`AGENTS.md`](AGENTS.md). The control map, schema, wiring, and pitfalls sit beside it in [`agent/`](agent/) and ship with the GitHub package.

After install, copy `.cursor/rules/settings-panel.mdc` from this package into your app’s `.cursor/rules/`, and point your app `AGENTS.md` at `node_modules/@veevtamm/settings-panel/AGENTS.md`.

## Persist

Use `useLocalSettingsStore` when values should survive a reload. Storage key: `<project>-<scene>-settings`. With a `defineParams` registry, `createParamStore` builds the load / save side for you and checks every stored value against its control:

```tsx
import {
  createParamStore,
  useLocalSettingsStore,
} from "@veevtamm/settings-panel";

const store = createParamStore(P, { storageKey: "my-site-hero-settings" });
const [settings, setSettings] = useLocalSettingsStore(store);
```

## Local development

`npm run playground` opens `https://settings-panel.localhost` (via Portless). `/` is the playground: the scene where behavior is tested together. `/admin` is the admin template on a stand-in site. `/kit` is the kit: every field and its states, configured on their own, and the color and type roles — a raw value, and the job that points at it. `npm run check` runs types and tests.

While you edit this repo next to an app:

```json
"@veevtamm/settings-panel": "file:../settings-panel"
```

Set `turbopack.root` to the parent of the app and this package:

```js
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const nextConfig = {
  transpilePackages: ["@veevtamm/settings-panel"],
  turbopack: { root: path.join(__dirname, "..") },
};
```

Do not edit the copy inside `node_modules`.

## License

[MIT](LICENSE)
