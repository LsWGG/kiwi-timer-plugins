<h1 align="center">Kiwi Plugins</h1>

<p align="center">
  A maintained collection of plugins and themes for Kiwi.<br />
  Component plugins for the editor plus full-interface theme plugins.<br />
  <a href="README.zh-CN.md">简体中文</a> · <strong>English</strong>
</p>

<p align="center">
  <img src="docs/assets/screenshots/floating-timers.png" alt="Pomodoro and countdown pinned as global floating windows in Kiwi" width="920" />
</p>

<p align="center">
  <img alt="Kiwi component plugin" src="https://img.shields.io/badge/Kiwi-component%20plugin-6f72dc" />
  <img alt="Version" src="https://img.shields.io/badge/version-1.10.0-0ea5e9" />
  <img alt="Pinnable" src="https://img.shields.io/badge/pinnable-global%20floating%20window-f59e0b" />
  <img alt="License" src="https://img.shields.io/badge/license-all%20rights%20reserved-64748b" />
</p>

---

Kiwi component plugins add interactive blocks to Kiwi's editor, while theme plugins
reskin the whole interface with declarative JSON + CSS. A component plugin is a zip
containing a manifest and a single-file browser ESM; Kiwi loads it only after the user
imports and enables it. Theme plugins never execute JavaScript. This repository is the
long-term home for component plugins and theme plugins maintained outside the main Kiwi
repository, with shared validation,
packaging, versioning, release notes, and documentation.

It currently ships **Pomodoro**, **Countdown**, **Timeline**, and **Calculator**, plus
the **Grand Line**, **Neon Hush**, and **Ink Tail** themes. The two timer blocks and the calculator
declare `pinnable: true`, so they can be placed in a global floating window from the
plugin card, the preview dialog, the editor toolbar, or the `Ctrl / ⌘ + K` command
palette — **without creating or inserting a note first**. Timers keep running across
routes and page reloads while the window stays open; the calculator keeps its own
expression and history in the floating window. Timeline is an embedded block that stays
in the note.

More plugins will be added under `plugins/` using the same contract. Pinning is
per-block, not per-repository: embedded blocks such as column cards can stay
insert-only.

## Plugins

| Plugin | Key | Block | What it does | Global pinning |
|---|---|---|---|---|
| Pomodoro 番茄钟 | `pomodoro` | `pomodoro` | 25 min focus / 5 min break cycle, pause, skip, reset, completed-round count, adjustable durations | Yes |
| Countdown 倒计时 | `countdown` | `countdown` | Duration mode with presets (1 / 5 / 10 / 25 / 60 min) or a target date-time to the second; end sound, completion count | Yes |
| Timeline 时间轴 | `timeline` | `timeline` | Vertical timeline; each point expands into rich-text notes (including task checkboxes) with a collapsed summary, key-point highlighting, add / delete | No |
| Calculator 计算器 | `calculator` | `calculator` | Arithmetic, parentheses, power, percent and common functions (`sqrt` / `abs` / `round` / `ln` / `log` / trig); live result preview; click history to fill the expression or result | Yes |

Both timers persist their running state with an absolute `endsAt` timestamp, so closing
the note or refreshing the page does not restart them. They only write props on state
changes (start / pause / reset / finish), not every second, so Kiwi's autosave is not
flooded. Timeline keeps its points in `props.points` and only writes on edits,
expand / collapse is local UI state. Point content is stored as Markdown and uses the
host-provided `host.components.NoteEditor` rich-text editor. The calculator evaluates
expressions with a small recursive-descent parser (no `eval`), keeps up to 40 history
records in `props.history`, and writes the current expression after 500ms of inactivity
or on blur rather than on every keystroke.

## Themes

Theme plugins are declarative JSON + CSS packages that reskin the whole Kiwi interface:
colors, background image / video, surface opacity and blur, typography, and scoped
decorations. They never execute JavaScript. Install one from **Settings → Themes →
Import theme**.

| Theme | Key | Mode | What it does | Version |
|---|---|---|---|---|
| 伟大航路 Grand Line | `grand-line` | Light | One Piece "WANTED" newspaper: looping background video, bundled Bangers / Pirata One fonts, Straw Hat Jolly Roger, compass-rose watermarks, full component coverage | 1.0.6 |
| 霓虹禁语 Neon Hush | `neon-hush` | Dark | Cyberpunk terminal: 2560×1440 looping background video, magenta / cyan neon, deep-glass panels | 1.1.2 |
| 雪落墨尾 Ink Tail | `ink-tail` | Light | Luo Xiaohei winter haute couture: 1440p snowfield video, ink cat / Heixiu / paw motifs, mint-ear accents, frosted glass and a snow-ledger table note UI | 1.0.0 |

Theme sources live under `themes/<key>/` (`plugin.json` + `theme.css` + `assets/`); the
same packaging script validates and builds `dist/<key>-<version>.zip`. The complete
specification is [Kiwi's `docs/THEME_SPEC.md`](https://github.com/LsWGG/Kiwi/blob/main/docs/THEME_SPEC.md).

## Interface

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/pomodoro-block.png" alt="Pomodoro component preview" /><br /><sub>Pomodoro: focus / break cycle with adjustable durations</sub></td>
    <td width="50%"><img src="docs/assets/screenshots/countdown-block.png" alt="Countdown component preview" /><br /><sub>Countdown: duration presets, ±1 minute tuning, and end sound</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/assets/screenshots/countdown-target.png" alt="Countdown target time with the self-drawn calendar" width="920" />
</p>

<p align="center"><sub>Target time: a self-drawn calendar and second-level steppers that follow the theme — no native browser date popup.</sub></p>

## Requirements

- Kiwi `1.0.0` or newer with **component plugin** support (`kind: "component"`).
- A Kiwi build that understands the manifest `pinnable` field. Older builds simply
  ignore the field and keep the block insert-only.
- Rich-text timeline content requires a Kiwi build with `host.components.NoteEditor`;
  older builds automatically fall back to a plain textarea.
- `zip` and Node.js 18+ only if you want to rebuild the packages locally.

## Install

1. Download or build `dist/pomodoro-1.2.0.zip` / `dist/countdown-1.4.1.zip` /
   `dist/timeline-1.2.0.zip` / `dist/calculator-1.0.0.zip`.
2. Open **Kiwi → Settings → Plugins & Blocks → Import plugin** and select the zip.
3. Enable the plugin.
4. Insert with `/番茄钟`, `/倒计时`, `/时间轴`, or `/计算器`; the timers and calculator can
   also be pinned directly from the plugin card / preview dialog / `Ctrl / ⌘ + K`
   command palette.

Importing the same key again with the same or a newer version updates the plugin in
place and preserves its enabled state.

Themes use a separate entry: **Kiwi → Settings → Themes → Import theme**, then enable
the theme card. For example, `dist/grand-line-1.0.6.zip`, `dist/neon-hush-1.1.2.zip`,
or `dist/ink-tail-1.0.0.zip`.

## Project layout

```
kiwi-timer-plugins/
├── plugins/
│   ├── pomodoro/          # plugin.json, index.js, style.css, README.md
│   ├── countdown/
│   ├── timeline/
│   └── calculator/
├── themes/
│   ├── grand-line/        # plugin.json, theme.css, assets/, README.md
│   ├── neon-hush/
│   └── ink-tail/
├── docs/
│   ├── assets/screenshots/
│   ├── DEVELOPMENT.md     # runtime contract and implementation notes
│   └── RELEASING.md       # versioning, packaging, release checklist
├── scripts/package.mjs    # validate manifests + build installable zips
├── CHANGELOG.md
└── package.json
```

## Development

There is no bundler step: `index.js` is a single-file browser ESM that exports
`setup(host)`. Edit the source, validate, package, then import the zip into Kiwi.

```bash
npm run validate   # check manifest fields and file limits
npm run package    # build dist/<key>-<version>.zip for every plugin and theme
```

The packaging script discovers every directory under `plugins/` and `themes/`, so a new
plugin is just a new `plugin.json` + `index.js` (plus optional `style.css` / `README.md`),
and a new theme is a `plugin.json` + `theme.css` + `assets/`. Package rules enforced by
the script and by Kiwi:

- `plugin.json`, `index.js`, `style.css`, and `README.md` sit at the zip root.
- Entry script ≤ 2 MB, style ≤ 512 KB, whole package ≤ 5 MB.
- `key` matches `^[a-z0-9][a-z0-9-]{1,63}$` and stays stable after installation.
- The timer blocks and calculator keep `pinnable: true`, and the validation script
  enforces it for `pomodoro` / `countdown` / `calculator`; new plugins opt in per block.

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for the host contract, prop persistence,
theme variables, and pinning behavior. The upstream specification is
[Kiwi's `docs/PLUGIN_SPEC.md`](https://github.com/LsWGG/Kiwi/blob/main/docs/PLUGIN_SPEC.md).

## Versioning

Each plugin keeps its own manifest version; the root `package.json`, Git tag, and
GitHub release track the repository release. Semantic versioning (see
[CHANGELOG.md](CHANGELOG.md)):

- **Major** — a change that breaks saved `default_props` or the block contract.
- **Minor** — new user-visible capability (for example, adding `pinnable`).
- **Patch** — backwards-compatible fixes.

Release archives are named `<key>-<version>.zip` under `dist/` and are meant to be
attached to the matching Git tag / GitHub release.

## Security

A Kiwi component plugin is third-party code that runs in the browser after a user
imports and enables it. It can read data available to the current page. Install only
plugins from sources you trust. Kiwi does not execute plugin scripts on the server, and
public share pages do not load plugin runtimes. Theme plugins contain only JSON, CSS,
images and fonts; they never execute JavaScript.

## License

Copyright © 2026 LsWGG. All rights reserved. See [LICENSE](LICENSE).
