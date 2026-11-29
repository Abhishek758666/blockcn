# Contributing

blockcn is a pnpm workspace (`packageManager` in the root `package.json`). The editor is copied into apps through the shadcn registry. It is not published to npm.

## Setup

```bash
pnpm install
```

Node 22. The example server and CI use that version.

| Package | What it is |
| --- | --- |
| `editor/` | The editor, the demo, and `registry.json`. |
| `server/` | Example API for uploads, collaboration, and Ask AI. |
| `docs/` | The documentation site. |
| `landing/` | The marketing page. |

```bash
pnpm --dir editor dev          # demo
pnpm --dir server dev          # example server
pnpm --dir docs dev
```

## Gates

From `editor/`, before a change is done:

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm e2e
node scripts/check-main-chunk.mjs
node ../scripts/check-editor-imports.mjs
```

`pnpm e2e` is Playwright. Point it at the installed browsers if the sandbox cache is empty: `PLAYWRIGHT_BROWSERS_PATH="$HOME/.cache/ms-playwright"`.

Screenshot baselines live next to `editor/e2e/visual.spec.ts` and are Linux Chromium only. CI runs that job on `ubuntu-latest`. Update them on Linux, then commit the PNGs:

```bash
cd editor
PLAYWRIGHT_BROWSERS_PATH="$HOME/.cache/ms-playwright" pnpm exec playwright test e2e/visual.spec.ts --update-snapshots
```

The spec waits for fonts, turns animations off, hides the caret, and fixes `Date.now` to 15 January 2026. The callout emoji is masked because the system emoji font is not part of the repo.

Performance ratios live in `editor/src/editor-core/perf-baseline.json`. `pnpm test` compares a fresh run with that file and fails when a ratio is more than 75% above the baseline. Keystrokes at 3k and 10k blocks also fail above 2× StarterKit. Refresh the baseline on Linux, then commit the JSON:

```bash
cd editor
UPDATE_PERF_BASELINE=1 pnpm exec vitest run src/editor-core/keystrokeBench.test.ts
```

The same run writes `editor/src/editor-core/perf-latest.json` (gitignored) with the milliseconds behind each ratio.

From `server/`, when that package changed: `pnpm test`.

These are CI jobs, not part of `pnpm test`:

- `node scripts/check-registry-install.mjs` installs every registry item into fresh Vite and Next apps.
- `BLOCKCN_INSTALL_STACK=react18|next-pages|react-router node scripts/check-registry-install.mjs` covers the other stacks.
- `node scripts/check-registry-versions.mjs` fails when an item's files change without a `meta.version` bump and a changelog line. `SKIP_REGISTRY_VERSION=1` skips it.

## Conventions

- Tests sit next to the code (Vitest). A user-visible change also gets a Playwright test in `editor/e2e`.
- User-facing strings go in `editor/src/editor-core/i18n/messages.ts` and are read with `useMessages()` or `getMessages()`.
- CSS is logical (`ps` / `pe` / `ms` / `me` / `start` / `end`) so RTL keeps working.
- New chrome is reachable from the keyboard, has a `:focus-visible` ring, and passes `src/a11y.test.tsx`.
- Registry files import each other with relative paths. The only alias is `@/lib/utils`. `scripts/check-editor-imports.mjs` enforces that.
- Keep a source file at or under 500 lines.
- Heavy dependencies load with `import()`. The demo main chunk stays at or under 390 KB gzip (`scripts/check-main-chunk.mjs`). The keystroke bench stays at or under 1.5× the StarterKit baseline.
- A public API change is exported from `editor/src/index.ts`, documented under `docs/content`, and listed in `CHANGELOG.md` (Unreleased). A behavior change gets a Breaking entry that links to [Upgrading](docs/content/docs/upgrading.mdx).
- A registry item's files and its `meta.version` move together. `shadcn build` stamps the version into the built JSON. Do not stamp source files by hand.

## Add an add-on

1. Build it as a `defineAddon`: extensions, slash category, chrome, and `serializers` on the add-on. Do not call `registerSerializer`.
2. Add an item to `editor/registry.json` with `meta.version`, the files it owns, exact dependency versions this repo tests, and `registryDependencies` for the items it imports.
3. Keep those files on relative imports. Add any new file the item imports to that item's `files` list.
4. Put new strings in `messages.ts`.
5. Add a changelog line `item-name version: …` and bump `meta.version` when the files change.
6. Run the editor gate. The registry install job is what proves `shadcn add` still works.
