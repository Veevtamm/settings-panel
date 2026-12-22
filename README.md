# Settings Panel

[Русский](README.ru.md)

Svelte 5 scene settings panel and design kit. The **sliders** button in the Dock Bar opens scene timings, layout, and motion. **Spline** opens the Motion window (Bezier and spring). **Waypoints** opens the axis plot. A color row opens the palette. The **gear** opens language, theme, and a reset for dock position. Pass `shortcut={true}` if you want ⌘M for the scene panel. ⌘\ hides and shows the whole dock by default; `hideShortcut={false}` leaves ⌘\ to the scene.

The package is React-free. A Svelte page mounts `SettingsPanel` directly. Any other host uses `mountSettingsPanel`.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Features

- Dock Bar — a white bar of buttons (gear opens Panel Settings as its own window; scene panel and timeline close each other; Motion, axis, search, Reset, Copy), top center by default; drag it to any corner or to bottom center.
- Schema-driven rows: numbers, toggles, colors, enums, pairs, ranges, easing curves, springs. A row can be dragged to reorder it inside its section. Drag a number sideways and its whole range fits in about 180px (Shift is ten times faster). The middle of a stepper stays one step per 4px. A click without movement still edits.
- Motion window: Bezier curve and spring live in one window. Spring rows are stiffness, damping, and mass, with a response graph and settle time. `springLinearEasing` turns a spring into a CSS `linear()` curve.
- Click the changes badge to see only changed rows.
- Share settings as a link (`?settings=`) or copy the changed values as new defaults.
- Animation timeline (`SettingsTimeline`): one black track with a ruler and clips, speed at 100% / 50% / 25%, a rows toggle, duration as a field, a dashed ghost of a moved clip, several players on one window, its own timeline button in the bar, `hideBelow` / `enabled`, phases in ms or `vh`.
- Design kit (`@veevtamm/settings-panel/kit`): `ScreenDock`, `FloatWindow`, `Section`, `Row`, fields, menus, calendar, color picker. Scene widgets: chips, skip cells, stroke join, axis curve editor (`AxisEditor`).
- Russian and English UI
- Dark and light themes: ink and paper swap (`--color-black` ↔ `--color-white`)
- Per-row reset and copy-as-defaults
- Custom panel icons and additional Lucide icons. `/kit#icons` opens the gallery: name, 16, 20 and 40 px.
- Per-scene `localStorage`
- Admin shell (`@veevtamm/settings-panel/admin`): code or password sign-in (`signInKind`), project list, public page sections with panel rows (`pages`), configurable project rows (`projectFields`) with site data in `project.fields`, draft discard (`discardAdminDraft`), and async publish/save callbacks. The editor’s pencil joins the dock only while that window is open. Dock **Предпросмотр** / Preview sits on the right. The app keeps the catalog and checks the secret.

## Installation

The package lives on GitHub, not npm.

```bash
npm install github:Veevtamm/settings-panel
```

To pin a version, add a tag: `github:Veevtamm/settings-panel#v1.3.1`. What changed between versions is in [`CHANGELOG.md`](CHANGELOG.md).

Peer dependencies: `svelte` 5, `clsx`, `tailwind-merge`. The panel is ABC Areal; digits and code are ABC Areal Mono. The playground ships the files in `playground/fonts`.

## Setup

CSS (Tailwind 4). Point `@source` at the package `src` from this file:

```css
@import "@veevtamm/settings-panel/styles.css";
@source "../node_modules/@veevtamm/settings-panel/src";
@custom-variant fine-hover (@media (hover: hover) and (pointer: fine));
```

Next.js can host the panel through `mountSettingsPanel`. Add the package to `transpilePackages`:

```ts
const nextConfig = {
  transpilePackages: ["@veevtamm/settings-panel"],
};

export default nextConfig;
```

## Quick Start

```svelte
<script lang="ts">
  import {
    L,
    SettingsPanel,
    type SvelteSettingsGroup,
  } from "@veevtamm/settings-panel";

  type Settings = {
    durationMs: number;
    invert: boolean;
  };

  const DEFAULTS: Settings = { durationMs: 400, invert: false };
  let settings = $state(DEFAULTS);

  const groups: SvelteSettingsGroup<Settings>[] = [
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
          toggles: [{ key: "invert", label: L("Инверсия", "Invert") }],
        },
      ],
    },
  ];
</script>

<SettingsPanel
  panelId="demo-ui"
  storageLabel="demo"
  {settings}
  {groups}
  defaultSettings={DEFAULTS}
  onSettingsChange={(patch) => {
    settings = { ...settings, ...patch };
  }}
  onReset={() => {
    settings = DEFAULTS;
  }}
/>
```

Open the scene and click the sliders button in the Dock Bar (the gear is language, theme, and dock position). Keep page schemas (`settings.ts`) in the app. This package is the panel, not the scene.

Phases and a playhead: pass `players={[player]}` to `SettingsPanel`, then mount `SettingsTimeline` with `showDockButton={false}` and `targets={[…]}`. Canonical wiring is in [`agent/wiring.md`](agent/wiring.md).

A non-Svelte host mounts the same panel:

```ts
import { mountSettingsPanel } from "@veevtamm/settings-panel/mount";

const panel = mountSettingsPanel(document.getElementById("panel")!, {
  panelId: "demo-ui",
  storageLabel: "demo",
  settings,
  groups,
  defaultSettings: DEFAULTS,
  onSettingsChange: (patch) => {
    settings = { ...settings, ...patch };
    panel.update({ settings });
  },
});
```

## For AI agents

The agent entry is [`AGENTS.md`](AGENTS.md). The control map, schema, wiring, and pitfalls sit beside it in [`agent/`](agent/) and ship with the GitHub package.

After install, copy `.cursor/rules/settings-panel.mdc` from this package into your app’s `.cursor/rules/`, and point your app `AGENTS.md` at `node_modules/@veevtamm/settings-panel/AGENTS.md`.

## Persist

Storage key: `<project>-<scene>-settings`. `createParamStore` builds load / save from a `defineParams` registry and checks every stored value against its control:

```ts
import {
  createParamStore,
  defineParams,
  L,
  param,
} from "@veevtamm/settings-panel";

const P = defineParams({
  durationMs: param.number({
    label: L("Длительность", "Duration"),
    default: 400,
    min: 0,
    max: 2000,
  }),
});

const store = createParamStore(P, { storageKey: "my-site-hero-settings" });
let settings = $state(store.load());

function save(next: typeof settings) {
  settings = next;
  store.save(next);
}
```

## Local development

`npm run playground` opens `https://settings-panel.localhost` (via Portless). `/` is the stand: Foundation, Atoms, Organisms, a live scene, and the admin shell in memory. `/kit#icons` opens the icon gallery. `npm run check` runs types and tests.

While you edit this repo next to an app:

```json
"@veevtamm/settings-panel": "file:../settings-panel"
```

If that app is Next.js, set `turbopack.root` to the parent of the app and this package:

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
