## Перенос в новый проект

Справочник пакета `@veevtamm/settings-panel`. Читать по строке из `AGENTS.md`. Термины ниже не заменять.

Ставить пакет с публичного GitHub, не копировать файлы из experimental и не брать с npm.

- package.json: `"@veevtamm/settings-panel": "github:Veevtamm/settings-panel"`. На этой машине, пока правишь панель — `"file:../settings-panel"`
- Next: `transpilePackages: ["@veevtamm/settings-panel"]`. Для `file:../settings-panel` в `next.config` ещё `turbopack.root: path.join(__dirname, "..")` — иначе Turbopack не видит исходники за симлинком (`Can't resolve` / пустые `export *`).
- CSS: `@import "@veevtamm/settings-panel/styles.css"` и Tailwind `@source` на `src` пакета; `@custom-variant fine-hover` в globals сайта, если его ещё нет
- peers: `geist` в layout сайта, `clsx` + `tailwind-merge` (обычно уже есть)
- Не копировать сцену: `settings.ts`. Чипы / пропуски / shuffle / join — из пакета (`SettingChips`, `SettingCells`, `SettingSkipReplay`, `SettingStrokeJoin`). Grid Kind Switch остаётся в приложении.
- В прод можно не отдавать: `next/dynamic` только в development (паттерн vn-manage)
- Агенту приложения: скопировать `.cursor/rules/settings-panel.mdc` из пакета в `.cursor/rules/` приложения; в `AGENTS.md` приложения указать этот файл как канон панели

Не копировать: файлы `settings.ts` страниц — это схемы-потребители, пишутся заново под сцену.

