# Round 6 prompts

One prompt per item in the Round 6 section of `FIX_PROGRESS.md`. Run them in order (A → U → P → Q) unless an item says otherwise. Phase A is done; Phase U is launch fixes only; Phase D and most original U items are deferred until after launch. Each prompt starts with "Follow the Round 6 rules", which means the rules below.

## Round 6 rules

Paste this block above any prompt if the agent hasn't seen it in the session:

```
Round 6 rules (blockcn):
- Branch: work on `fix/round-6` (create it from `fix/round-5` if it doesn't exist). Don't push or open PRs unless I ask.
- Read FIX_PROGRESS.md (Round 5 and Round 6) and CHANGELOG.md first so you follow the existing conventions.
- Every change is test-backed. Add or update Vitest tests next to the code; add Playwright e2e in editor/e2e when the change is user-visible.
- New user-facing strings go in editor-core/i18n/messages.ts and are read via useMessages()/getMessages(). Use logical CSS (ps/pe/ms/me/start/end) so RTL keeps working. New chrome needs keyboard access, focus-visible rings and must pass src/a11y.test.tsx.
- Registry files use relative imports (only `@/lib/utils` aliased); scripts/check-editor-imports.mjs must pass. Keep files ≤ 500 lines (fileSplit.test.ts). Heavy dependencies load lazily; the main chunk must stay under scripts/check-main-chunk.mjs's limit (390 KB gzip). Keystroke bench (keystrokeBench.test.ts) must stay ≤ 1.5×.
- Public API changes: export from src/index.ts, document in docs/content, add a CHANGELOG.md "Unreleased" entry (a "Breaking" entry with a migration when behavior changes).
- Gate before marking done: in editor/ run `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm e2e`; in server/ run its tests if you touched it.
- Update the item's line in FIX_PROGRESS.md Round 6: `[x]` with a one-paragraph summary (what changed, tests, numbers), `[~]` skipped with the reason, or `[!]` blocked with the error output. Note deviations from this prompt and why.
- Commit with a conventional message (`feat(editor): …`, `fix(editor): …`, `refactor(editor): …`) once the gate passes.
```

---



## Phase A: API flexibility



### A1: Optional core blocks

```
Follow the Round 6 rules. Item A1.
Make every core block optional and configurable. coreExtensions() in editor/src/editor-core/schema/extensions.ts currently always installs callout, toggle, codeBlock, color, highlight, textAlign, subscript, superscript and task lists, with heading levels hard-coded to [1,2,3,4].
Add a `core` option to createEditorExtensions and createBlockcnEditor: each key accepts `false` (remove), an options object (configure), or is omitted (default). Cover at least: heading ({ levels }), callout, toggle, codeBlock, taskList, blockquote, horizontalRule, color, highlight, textAlign, subscript, superscript, bulletList, orderedList.
When a block is disabled, its slash items, Turn-into entries, side-menu items, toolbar buttons, markdown paste rules and serializers must disappear too. Find every place that assumes those nodes exist (slash/items.ts, sideMenuItems.ts, FormattingToolbar.tsx, markdownPaste.ts, lib/export/serialize.ts, contentSchema migrations) and gate it on the schema.
Content that uses a disabled node must load as an Unsupported block (existing UnknownBlock path), not throw.
Tests: one test per key proving it is absent from the schema, slash menu and toolbar; heading levels 1–6; a document with a disabled callout round-trips via getJSON().
```



### A2: StarterKit passthrough

```
Follow the Round 6 rules. Item A2.
Add `starterKit?: Partial<StarterKitOptions>` to createEditorExtensions/createBlockcnEditor, deep-merged over the current StarterKit.configure(...) defaults in editor-core/schema/extensions.ts. The `core` option from A1 wins when both set the same thing; document that precedence.
Keep `document: false` and `codeBlock: false` enforced (we supply our own); warn once in dev if the user tries to override them.
Tests: link openOnClick override, dropcursor color override, disabling strike, and the enforced keys.
```



### A3: Add-on options

```
Follow the Round 6 rules. Item A3.
Give every add-on factory in editor/src/components/editor/preset.tsx an options object:
- mentions({ fetchMentions, renderItem?, trigger? }) — fetchMentions REQUIRED. Move DEMO_MENTIONS / defaultFetchMentions out of addons/mentions.tsx into src/demo/. Calling mentions() without fetchMentions is a type error and a dev-time console.error.
- columns({ min = 2, max = 4, resizable = true })
- math({ katexOptions })
- toc({ levels })
- ai({ endpoint?, transport?, actions?, systemPrompt? }) — transport wins over endpoint.
- excalidraw({ theme?: "light" | "dark" | "system" })
- table({ resizable?, cellBackgrounds? })
Thread each option to the underlying extension. Keep current defaults unchanged except mentions.
Docs: update docs/content for each add-on. CHANGELOG Breaking entry for mentions.
Tests per option.
```



### A4: Per-editor serializer registry

```
Follow the Round 6 rules. Item A4.
editor/src/lib/export/registry.ts keeps serializers in a module-level Map, and defineAddon (editor-core/addon.ts) registers them as a side effect when called. Two editors on one page with different add-ons clash, and tests leak global state.
Change this:
- defineAddon becomes pure: it stores `serializers: Record<nodeName, NodeSerializer>` on the returned add-on instead of calling a function.
- createBlockcnEditor collects serializers from installed add-ons into a per-editor registry, stored in editor.storage (e.g. a BlockcnExport extension) and returned on BlockcnEditor.
- serializeHtmlDocument/serializeMarkdown/renderDocument take the registry (or the editor) explicitly; renderDocument(json, { addons }) builds one from the add-ons.
- Keep registerSerializer as a deprecated shim that writes to a fallback global for one minor version, with a dev warning.
Migrate columns, media, math, toc and Excalidraw.
Tests: two editors with different serializers for the same node name export different HTML on the same page; defineAddon has no side effects; serialize.test.ts and renderDocument tests pass.
```



### A5: Per-editor drawing collector

```
Follow the Round 6 rules. Item A5. Depends on A4.
registerDrawingCollector in editor/src/lib/export/registry.ts overwrites one module variable. Move the drawing collector into the per-editor export registry from A4 (the Excalidraw add-on supplies it). Remove the global, keeping a deprecated shim if A4 kept one.
Tests: an editor without Excalidraw exports no drawings even when another editor on the page has it.
```



### A6: Composable formatting toolbar

```
Follow the Round 6 rules. Item A6.
FormattingToolbar (editor/src/components/editor/FormattingToolbar.tsx) is all-or-nothing: `children` replaces every control. Make it composable:
- Export each control as a compound component: FormattingToolbar.Bold, .Italic, .Underline, .Strike, .Code, .Link, .Color, .Highlight, .Align, .TurnInto, .AskAI, .Separator, etc.
- Add `items?: ToolbarItemId[]` (order + subset) and `filter?: (id) => boolean` for "defaults minus X".
- Add a `FormattingToolbar.Button` primitive (icon, label, isActive, onClick, disabled) for custom buttons, so they look and behave like built-ins.
- Roving tabindex (useRovingToolbar), Alt+F10 and Escape must keep working with custom children and reordered items.
Keep the file under 500 lines; split controls into their own files if needed.
Tests: reorder, filter, custom button participates in roving focus, a11y suite with a custom toolbar. Docs recipe: "Add a toolbar button".
```



### A7: Customizable side menu, slash menu and table toolbar

```
Follow the Round 6 rules. Item A7.
Apply the A6 pattern to SideMenu.tsx, SlashMenu.tsx and TableToolbar.tsx:
- Side menu: `items`/`filterItems` props over SideMenuItem, plus `renderItem`.
- Slash menu: `filterItems(items, query, editor)`, `renderItem`, `emptyState`; let apps add a category at runtime without rebuilding extensions (an editor command or storage setter).
- Table toolbar: compound buttons + `items`/`filter`, same roving focus.
Tests for each, plus the a11y suite.
```



### A8: Configurable keyboard shortcuts

```
Follow the Round 6 rules. Item A8.
Shortcuts are hard-coded in addKeyboardShortcuts() in editor-core/commands/editorCommands.ts and editor-core/selection/multiBlock.ts (and any node extension that defines its own).
Add `shortcuts?: Partial<Record<BlockcnCommandId, string | string[] | false>>` to createEditorExtensions/createBlockcnEditor. List every command id in one typed map with its default key(s). `false` disables. Toolbar tooltips and any shortcut hints in the UI must show the configured key (Mod rendered as ⌘ or Ctrl).
Export the default shortcut map so apps can render a help dialog.
Tests: rebind duplicate, disable Alt+F10, tooltip text reflects the binding.
```



### A9: Remove demo code from library modules

```
Follow the Round 6 rules. Item A9.
editor/src/components/editor/preset.tsx reads import.meta.env (VITE_UPLOAD_URL, VITE_UPLOAD_TOKEN) through a cast and exports demoAddons(). Move demoAddons and every env read into editor/src/demo/. Search all registry-shipped files (registry.json closure) for import.meta.env, demo data and demo URLs, and move those too.
Add a check (extend scripts/check-editor-imports.mjs or registry.test.ts) that fails if a registry file references import.meta.env or src/demo.
Tests: the new check fails when an env read is reintroduced (mutation-check it once, then revert).
```



### A10: Configurable text alignment

```
Follow the Round 6 rules. Item A10. Do it after A1.
TextAlign only applies to heading and paragraph (editor-core/schema/extensions.ts). Make the types configurable through `core.textAlign: { types, alignments }` and default to heading, paragraph, blockquote, callout, listItem and taskItem where the schema allows it. Update HTML/Markdown export (explicit text-align, `start` when unaligned) and the toolbar's enabled state.
Tests: align a quote and a list item, export them, RTL export.
```



### A11: Theming surface

```
Follow the Round 6 rules. Item A11.
Inventory every CSS variable and hard-coded colour in editor/src/components/editor/editor.css and the editor components. Introduce `--blockcn-*` variables (falling back to the shadcn tokens) for surfaces, borders, selection, drop cursor, block handle, collab carets, callout colours, code theme.
Add `className`/`classNames` props on Editor.Root, Editor.Frame and Editor.Content, plus a `data-blockcn-*` attribute on each major part for styling hooks.
Docs: a "Theming" page that lists every variable with its default, and a dark-mode example.
Tests: integration CSS test that every --blockcn-* variable used is documented (parse the docs table), and no raw hex colours remain in editor.css except inside variable defaults.
```



### A12: Lifecycle hooks

```
Follow the Round 6 rules. Item A12.
Add editor-level hooks to createBlockcnEditor: onBlockInsert(block), onBlockDelete(block), onBlockMove, onPaste({ slice, text, html }) returning false to cancel, transformPastedContent(slice) returning a slice, onDrop, onSlashSelect(item) returning false to cancel. Compute block-level events from transactions using BlockId/top-level diff, skipping remote (y-sync) and NOT_AN_EDIT_META transactions unless `includeRemote` is set.
Keep the overhead off the keystroke path (keystrokeBench must stay ≤ 1.5×).
Tests per hook, including cancel, undo (no duplicate events) and a remote change being skipped.
```



### A13: Typed block API

```
Follow the Round 6 rules. Item A13. Do it after A12.
Add a high-level block API so app developers never touch ProseMirror positions: editor.blocks.document (typed Block[]), getBlock(id), insertBlocks(blocks, ref, "before" | "after" | "nested"), updateBlock(id, partial), removeBlocks(ids), moveBlock(id, ref, placement), replaceBlocks, and a `Block` type generated from the schema (union of block types with typed props). Assign block ids lazily via BlockId when the API needs one, without changing getJSON() for untouched blocks.
Every mutation is one transaction and one undo step.
Docs: "Block API" page with examples. Tests: each method, nested blocks (toggle, columns), undo, collaborative editor.
```

---



## Phase U: Launch fixes

No new features before the first launch. Phase U only fixes gaps in features that already ship, where users would hit something broken or unfinished. Every other feature from the original list (comments, version history, suggestions, find and replace, word count, DOCX/PDF, import UI, link previews, footnotes, page links, table/code/callout/media/slash upgrades, presence, offline) is deferred until after launch; their prompts are in FUTURE_FEATURES.md. Don't add anything beyond what each prompt asks.

### U1: Emoji set that doesn't look like a stub

```
Follow the Round 6 rules. Item U8. Keep the scope small: this is a launch fix, not a new picker.
editor/src/lib/emoji.ts has 16 emoji, used by the `:` suggestion (addons/mentions.tsx) and the callout icon grid (blocks/CalloutView.tsx). Users will read 16 as broken.
Replace the list with a full Unicode emoji dataset loaded lazily (dynamic import on the first `:` trigger or the first time the callout grid opens) so the main chunk doesn't grow. Search by name and shortcode with the existing normalizeSearchText. Keep the callout grid usable with the larger set: a search input and scrolling, same keyboard and a11y behaviour as now. Keep the current 16 as the instant fallback while the data loads.
Out of scope: skin tones, recently used, categories, custom sets.
Tests: lazy load (not in main chunk; check-main-chunk passes), search finds an emoji outside the old 16, fallback before load, callout grid a11y.
```



### U2: Reorder blocks on touch

```
Follow the Round 6 rules. Item U12. Keep the scope small.
On (pointer: coarse) the TouchHandle in SideMenu.tsx opens a menu but HTML5 drag doesn't work on touch, and the side menu (sideMenuItems.ts) has no Move up / Move down, so phone users can't reorder blocks at all. Alt+Shift+Arrow exists but there's no keyboard on a phone.
Add "Move up" and "Move down" items to the default side menu (all pointers, not only touch), using the existing move commands so they also move a multi-block selection in one transaction. Disable them at the start/end of the document, and inside containers move within the container. Add i18n messages, show the configured shortcut from DEFAULT_SHORTCUTS, and keep the menu open state/focus behaviour consistent with Duplicate.
Out of scope: long-press pointer dragging.
Tests: move up/down, disabled at edges, multi-block, inside a toggle/column, undo; e2e with a mobile device profile (hasTouch) moving a block via the touch handle menu.
```



### U3: Drag and drop correctness audit

```
Follow the Round 6 rules. Item U13. This is a bug-fix pass on existing drag and drop, not new capability.
Audit dragging blocks between columns, into and out of toggles and callouts, into list items, and in and out of table cells. Write down for each case whether it is allowed today and what happens. Fix anything that corrupts the document, loses content, breaks schema rules (columns inside columns, etc.), produces more than one undo step, or leaves the drop indicator at the wrong place. If a case is unclear, refuse the drop cleanly rather than adding new nesting behaviour, and list it in FIX_PROGRESS for the owner.
Tests: one per case (allowed and refused), undo, and an e2e for column → toggle.
```



### U4: Markdown shortcut audit for existing blocks

```
Follow the Round 6 rules. Item U19. Only for blocks that already exist; no new blocks.
Users of a Notion-style editor expect typing shortcuts to work. List every core and add-on block and check its input rule: `# `..`#### ` headings (and up to the configured core.heading levels), `- `/`* `, `1. `, `> ` quote, `[] `/`[x] ` task, `--- ` divider, ``` code with language, the toggle and callout shortcuts if they exist, `$$ ` math block and `$x$` inline math when math is installed. Add the missing ones only where the block already exists, respect `core` toggles (no rule for a disabled block), and make one undo return to the typed text.
Write the final list into the docs (keyboard shortcuts page or the relevant block pages).
Tests: one per rule, disabled-block case, undo.
```

---



## Phase P: Product readiness



### P1: Automated registry install check and installed-bundle size

```
Follow the Round 6 rules. Item P1.
blockcn is distributed only through the shadcn registry (editor/registry.json), not npm. Round 3 F4 verified `shadcn add` by hand once; automate it and fix the size gap it found.
- Add scripts/check-registry-install.mjs: run `shadcn build`, serve public/r locally, rewrite registryDependencies from the production URL to the local server (as F4 did), create fresh projects in a temp dir (Vite radix-nova and base-nova via `shadcn init -t vite`, plus a Next app router project), `shadcn add` every registry item, write an App that uses every add-on, then `tsc -b` + build + render in Chromium with zero console errors. Run it as a CI job (not on every `pnpm test`).
- F4 measured 499 kB / 525 kB gzip main chunks in installed projects vs 351 kB in the demo, because installs don't get the lazy-KaTeX Vite alias and other demo-only splitting. Make the lazy loading work without build config (dynamic import inside the component code instead of a resolveId plugin), so installed projects get the same split. Record installed main-chunk sizes before and after in FIX_PROGRESS, and add the installed size to the CI check with a limit.
- Check each item's `dependencies` lists exact or caret versions that match what the editor is tested with, and that no item pulls files it doesn't need (extend registry.test.ts closure checks to every item, not only editor-shell).
- Verify installing a single add-on (e.g. only `math`) into a project that already has editor-shell works without re-adding everything.
```



### P2: Registry versioning and updates

```
Follow the Round 6 rules. Item P2.
Users copy blockcn's source, so they need a way to see what changed and pull updates. Do not publish or tag anything.
- Add a version to each registry item's `meta` (start at 0.1.0) and a per-item changelog section in CHANGELOG.md ("editor-core 0.2.0: …"). A CI check fails when files under an item change without a version bump and changelog line (opt-out label allowed).
- Stamp installed files with a header comment naming the item and version (e.g. `// blockcn editor-core@0.1.0`), generated at `shadcn build` time, so users can tell what they have.
- Document the update workflow in docs/content/updating.mdx: `shadcn diff`, re-running `shadcn add --overwrite` for an item, and how to keep local edits (put customizations in their own files; which files are safe to edit).
- Serve versioned registry URLs (e.g. /r/v0.1.0/editor-core.json) next to latest so users can pin, if the docs site's hosting allows it; otherwise note it as a follow-up.
```



### P3: Upgrade notes for breaking changes

```
Follow the Round 6 rules. Item P3.
Since users own the copied code, a deprecation shim only helps people who re-pull updates. Write docs/content/upgrading.mdx with a section per breaking change in Round 5 and Round 6 (Editor.Export removal, text-align defaults, upload tokens, serializer registry, mentions fetch, toolbar API): what changed, which registry items, and a before/after code diff. Add a dev-only warning (warn once) only where old usage would still compile but silently do the wrong thing (e.g. mentions() without fetchMentions in JS projects). Add a test that every "Breaking" CHANGELOG entry links to an upgrading.mdx section.
```



### P4: Repo hygiene

```
Follow the Round 6 rules. Item P4.
- Check .gitignore covers editor/dist, editor/test-results, playwright-report, *.tsbuildinfo, .next, coverage; remove any of those that are tracked (git rm --cached), and confirm with `git ls-files` before committing.
- Propose (don't create) GitHub issues/milestones for the remaining Round 6 items: write them to docs/internal/issues.md with title, body and labels so the owner can create them.
- Add CONTRIBUTING.md: setup, scripts, test gates, conventions from the Round 6 rules, how to add an add-on.
```



### P5: Supported stack matrix

```
Follow the Round 6 rules. Item P5.
Document supported versions (React 18.3 and 19, Next app router and pages router, Vite, Remix/React Router 7, Tiptap 3.x range, Node for the server). Add CI matrix jobs that build and render the editor in a minimal app per stack (reuse P1's registry install script: `shadcn add` into a fresh app per stack). Fix anything that fails on React 18 (e.g. React 19-only APIs) or document why 18 is unsupported.
```



### P6: SSR guide

```
Follow the Round 6 rules. Item P6.
Write docs/content/ssr.mdx: client-only editor in Next (dynamic import, ssr: false), server rendering saved documents with renderDocument(json, { addons }), hydration of read-only content, streaming, and caching. Include working examples under docs/ or examples/ that build in CI. Add a node-environment test that renders every add-on's blocks with renderDocument without DOM globals.
```



### P7: Public demo

```
Follow the Round 6 rules. Item P7.
Make the demo show everything: a top bar to toggle add-ons, RTL, locale (with a sample translation), read-only, theme; a "collaborate" button that opens a shareable room (?room=) against the example server; persisted demo content per room. Keep the demo out of registry files (A9 check). Do not deploy; add deploy instructions for the owner (Vercel/Netlify static + server) to docs.
e2e: every toggle renders without console errors.
```



### P8: Docs recipes

```
Follow the Round 6 rules. Item P8.
Add recipe pages to docs/content, each with a runnable code sample checked by a docs typecheck in CI: custom block (defineBlockcnNode), custom toolbar button (A6), removing core blocks (A1), saving to Postgres/Supabase/S3 with useAutosave, auth tokens for collab and uploads, custom AI provider transport, custom mention source, custom export serializer (A4), theming (A11), Block API (A13).
```



### P9: Generated API reference

```
Follow the Round 6 rules. Item P9.
Generate an API reference from TSDoc with TypeDoc (or the docs site's equivalent) for everything exported from editor/src/index.ts, grouped by registry item. Add missing TSDoc to public exports. CI fails if a public export has no TSDoc summary. Link it from the docs navigation.
```



### P10: Comparison page

```
Follow the Round 6 rules. Item P10.
Write docs/content/comparison.mdx comparing blockcn with BlockNote, Novel, Plate, Lexical and Tiptap's own templates: distribution model (registry vs package), styling ownership, collaboration, AI, a11y, RTL, i18n, bundle size (measure ours, cite sources and dates for others), license. Be factual and dated; mark anything unverified. Look up current competitor facts on the web before writing.
```

---



## Phase Q: Quality



### Q1: Broader e2e coverage

```
Follow the Round 6 rules. Item Q1.
editor/e2e has one spec file. Split it by area and add coverage: drag and drop (desktop) and Move up/down from the touch handle menu (U12), paste from Google Docs/Word/Notion fixtures (Q3), uploads against the example server (success, failure, retry), two-browser-context collaboration (typing, carets, uploads), mobile viewport (360px, no horizontal scroll), RTL, keyboard-only navigation through toolbar, slash menu and side menu. Keep the suite under a stated time budget and record it.
```



### Q2: Visual regression

```
Follow the Round 6 rules. Item Q2.
Add Playwright screenshot tests for: the demo document, each block type, toolbars and menus open, light/dark, LTR/RTL, mobile width. Stabilize (fonts loaded, animations off, fixed dates). Store baselines in the repo, run in CI on Linux only, document how to update baselines.
```



### Q3: Real-world paste fixtures

```
Follow the Round 6 rules. Item Q3.
Collect clipboard HTML fixtures from Google Docs, Microsoft Word (desktop and web), Notion, Confluence, GitHub (rendered markdown and code), Slack, Apple Notes and a web page with tables. Store them under editor/src/test/fixtures/paste/. For each, assert the resulting block structure (headings, nested lists, tables, links, code, images as placeholders) and that nothing throws. Fix the parse rules that fail; record which sources still lose formatting.
```



### Q4: Property-based / fuzz tests

```
Follow the Round 6 rules. Item Q4.
Add fast-check property tests: random sequences of edits (typing, split, join, multi-block delete/move/duplicate, Turn into, columns insert, undo/redo) on random documents. Properties: the doc always passes the schema check, undo all → original document, redo all → final document, getJSON → setContent round-trip is stable, collaborative replay across two Y.Docs converges. Keep a seed in failures; add any found bug as a regular test and fix it.
```



### Q5: Performance tracking

```
Follow the Round 6 rules. Item Q5.
Extend keystrokeBench.test.ts into a perf suite: keystroke latency at 1k/3k/10k blocks, paste of a 2k-block document, initial load time, multi-block select-all + delete. Write results to a JSON file, compare against a committed baseline with a tolerance, and fail CI on regression. Document how to refresh the baseline.
```



### Q6: Large-document rendering

```
Follow the Round 6 rules. Item Q6.
Heavy node views (Excalidraw, embeds, video, PDF preview, math) mount even when off-screen. Mount them lazily with IntersectionObserver and render a sized placeholder until visible; keep them mounted after first view unless memory pressure is detected (document the choice). Measure initial render of a 200-image / 50-drawing document before and after.
Tests: placeholder until intersecting, export still works for unmounted views.
```



### Q7: Duplicate KaTeX

```
Follow the Round 6 rules. Item Q7.
KaTeX appears in two lazy chunks (ours via lib/lazyKatex.ts and Mermaid's inside Excalidraw). Try to dedupe it into one shared chunk via Vite manualChunks or by resolving both to the same module. If that's not possible without forking, document why in FIX_PROGRESS with the measured cost. Record chunk sizes before and after.
```



### Q8: Screen-reader pass

```
Follow the Round 6 rules. Item Q8.
axe in jsdom doesn't cover screen-reader behaviour. Write a manual test script (docs/internal/screen-reader.md) for NVDA+Firefox, VoiceOver+Safari and TalkBack+Chrome covering typing, slash menu, toolbar, side menu, block move, columns, tables. Fix what can be verified from code: live-region announcements for block moved/deleted/turned into, menus' accessible names, toggle expanded state, task checkbox labels, upload progress announcements. Add tests for the announcements.
Leave the actual device runs as a `[~]` follow-up for the owner if you can't run them.
```



### Q9: Security pass

```
Follow the Round 6 rules. Item Q9.
Review: embed iframes (sandbox and allow attributes, referrerpolicy), PDF preview, link hrefs (rel=noopener noreferrer, target), pasted HTML sanitization, Excalidraw scene import, uploads (content-type sniffing, SVG handling). Add docs/content/security.mdx with recommended CSP for apps embedding the editor. Fix issues found with tests; list anything deferred.
```



### Q10: Error boundaries per node view

```
Follow the Round 6 rules. Item Q10.
Wrap every React node view (ReactNodeViewRenderer usages: media, Excalidraw, columns, toc, callout, toggle, code block, math, mentions, embeds) in an error boundary that renders a compact "This block failed to render" state with Retry and a copy-JSON button, and calls an `onBlockError(error, node)` option. The rest of the editor keeps working and the node's data is untouched.
Tests: a throwing node view doesn't break typing elsewhere and getJSON() still contains the node.
```

---



## Phase D: Deferred

All Phase D items (AI writing features, framework-agnostic core, community add-on template, database block) are new features and are deferred until after the first launch. Their prompts are in `FUTURE_FEATURES.md`.