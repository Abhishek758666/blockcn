# Round 6 prompts

One prompt per item in the Round 6 section of `FIX_PROGRESS.md`. Run them in order (A → U → P → Q → D) unless an item says otherwise. Each prompt starts with "Follow the Round 6 rules", which means the rules below.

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

## Phase U: User features

### U1: Comments and threads
```
Follow the Round 6 rules. Item U1.
Add a `comments` add-on: comments({ getCurrentUser, storage?, onCreate?, onResolve?, mentions? }).
- A `comment` mark with a threadId anchored to text; it survives edits around it, splitting and merging, and copy-paste inside the doc (decide whether a pasted copy keeps or drops the thread and document it).
- Thread model: id, anchor, status (open/resolved), comments [{ id, author, body, createdAt, editedAt }]. Storage adapters: Yjs (a Y.Map next to the document when collaboration is installed) and an in-memory/callback adapter for non-collab apps.
- UI: highlight anchored text, an "Add comment" toolbar button (A6 compound), a floating composer, a thread popover, and an optional sidebar (Editor.Comments). Reply, edit, delete own comment, resolve and reopen, @mentions in comments via the mentions add-on when installed.
- Read-only users can view but not comment unless allowed (`canComment`).
- Export: HTML/Markdown drop comment marks by default; option to include them as footnotes.
Tests: anchor survives edits, two collaborators see the same threads (integration/collab.multiclient.test.ts), resolve hides highlight, undo of text deletion restores anchor, a11y of composer and sidebar. e2e: select → comment → reply → resolve.
```

### U2: Version history
```
Follow the Round 6 rules. Item U2.
Add a `versions` add-on: versions({ storage, intervalMs = 5 min, maxVersions?, getCurrentUser }).
- Collaborative: Yjs snapshots (Y.snapshot / encodeSnapshot) with gc disabled on the doc when the add-on is installed (document the trade-off); non-collaborative: JSON snapshots.
- Storage interface: list, get, save, delete; add a server implementation in server/src (file-backed alongside collab storage, auth with the room token, read permission to list, write permission to restore).
- UI: Editor.History panel listing versions (time, author(s), optional name), preview a version read-only, a diff view highlighting insertions and deletions between two versions, "Restore" as one undoable transaction, "Name this version".
Tests: snapshot/restore round-trip, diff of a known change, restore in a two-client collab test, server auth tests. e2e: edit → wait → open history → restore.
```

### U3: Suggestion mode (tracked changes)
```
Follow the Round 6 rules. Item U3. Do it after U1 (reuse its UI pieces).
Add a `suggestions` add-on with a mode toggle (editing / suggesting / viewing).
- In suggesting mode, insertions become a `suggestionInsert` mark and deletions become a `suggestionDelete` mark instead of removing text; both carry author, timestamp and suggestion id. Block-level changes (insert/delete block, Turn into) are tracked as node attrs.
- Accept / reject single suggestion, accept all / reject all, per-author colour, show in the comments sidebar as cards.
- Works with collaboration and undo.
Be explicit about scope in FIX_PROGRESS (e.g. mark changes and table structure may be out of scope) rather than shipping partial behaviour silently.
Tests: insert, delete, replace, accept, reject, mixed authors, undo, collab. e2e for the main flow.
```

### U4: Find and replace
```
Follow the Round 6 rules. Item U4.
Add find and replace to core (opt-out via core.findReplace = false).
- Mod-F opens a panel (Mod-Alt-F or Mod-H for replace, configurable via A8). Options: match case, whole word, regex. Highlights via decorations, current match distinct, count "3 of 12", Enter/Shift+Enter navigate, Escape closes and restores focus.
- Searches inside code blocks, callouts, table cells, columns, and collapsed toggles (expanding the toggle that holds the current match without a document transaction, consistent with ToggleView's local open state).
- Replace and Replace all; Replace all is one undo step. Read-only editors: find only.
- Large documents: debounce and cap work so the keystroke bench stays within limits.
Tests: each option, regex errors shown inline, collapsed toggle, replace-all undo, RTL panel. e2e: Mod-F flow.
```

### U5: Word and character count
```
Follow the Round 6 rules. Item U5.
Add document statistics: wire @tiptap/extension-character-count (or an equivalent on the changed range), expose useDocumentStats(editor) → { words, characters, charactersNoSpaces, blocks, readingTimeMinutes } and selection stats when there is a selection. Add `limit` support (characters or words) that blocks input beyond the limit and exposes `remaining`.
Optional UI: Editor.Stats footer component.
Count CJK text sensibly (per character) and exclude atom nodes' internals.
Tests: words across blocks, CJK, limit enforcement on paste, selection stats.
```

### U6: DOCX and PDF export, DOCX import
```
Follow the Round 6 rules. Item U6. Do it after A4.
Add DOCX export (lazy-load the `docx` library) through the per-editor serializer registry: each node gets an optional `docx` serializer; core blocks, tables, lists (nested numbering), code, callouts, images (embedded), math (as image or OMML if feasible; document the choice), and headings map to Word styles.
Add PDF export via the browser print path with a print stylesheet (document-quality page breaks, no chrome), and document why not a PDF library (or pick one and justify bundle cost — it must load lazily).
Add DOCX import (lazy mammoth or similar) → HTML → schema, keeping unknown pieces as Unsupported blocks.
Wire into ExportMenu. Tests: generate a DOCX in Vitest and unzip/inspect document.xml for headings, lists, table and image; import fixture DOCX files; main chunk unchanged.
```

### U7: Import UI
```
Follow the Round 6 rules. Item U7. Do it after U6.
Add "Import…" to ExportMenu (or a separate ImportMenu): Markdown, HTML and DOCX files, plus paste-from-clipboard. Show a report before applying: blocks created, unknown blocks kept, images that need re-upload. Options: replace document or insert at cursor. One undo step. Images in imported files go through the media add-on's upload path when installed.
Tests: each format, the report counts, insert-at-cursor, undo.
```

### U8: Full emoji picker
```
Follow the Round 6 rules. Item U8.
editor/src/lib/emoji.ts has 16 emoji. Replace it with a full dataset loaded lazily (e.g. emojibase-data or @emoji-mart/data) on first `:` trigger or picker open, keeping the main chunk unchanged.
Add search with shortcodes and keywords (localized when data exists), skin tones (remembered per user via localStorage wrapped in try/catch), recently used, categories, keyboard navigation, and use the same picker for callout icons.
Expose emoji({ data?, recent? }) options so apps can supply their own set.
Tests: lazy load, search, skin tone, recent, a11y.
```

### U9: Link previews and unfurling
```
Follow the Round 6 rules. Item U9.
When a lone URL is pasted, show a small menu: "Link", "Mention" (inline chip with favicon + title), "Bookmark" (card block with title, description, image), "Embed" (when the host is allowlisted by media({ embedAllowlist })).
Add linkPreview({ fetchMetadata }) — the app provides metadata fetching. Add a reference server endpoint GET /api/unfurl in server/src with SSRF protection: only http(s), resolve DNS and reject private/loopback/link-local/metadata IPs (including after redirects), size and time limits, content-type check, auth via token, caching.
Tests: server SSRF cases (127.0.0.1, ::1, 169.254.169.254, DNS rebinding via redirect, file:), metadata parsing (OG + Twitter + title fallback), editor paste menu, export of bookmark blocks.
```

### U10: Footnotes
```
Follow the Round 6 rules. Item U10.
Add a footnotes add-on: an inline footnote reference node (auto-numbered in document order) and a footnotes list rendered at the end of the document. Insert via slash and Mod-Alt-F (configurable, avoid clashing with U4). Clicking a reference jumps to the note and back. Numbering updates on move/delete/undo. Export to HTML (anchors), Markdown ([^1]) and DOCX (real footnotes, if U6 is done).
Tests: numbering after reorder, delete reference removes note, undo, exports, collab.
```

### U11: Page links and sub-documents
```
Follow the Round 6 rules. Item U11.
Add a pages add-on: pages({ fetchPages(query), createPage?(title), onNavigate(pageId) }). A `pageLink` block and inline `pageMention`, inserted via slash or `[[`. Show title and icon from fetchPages; keep a cached title in attrs so static rendering works offline; refresh on load. The app owns the page tree and routing — document that clearly.
Tests: insert via [[, create new page flow, navigation callback, renderDocument output, missing page state.
```

### U12: Touch drag reorder
```
Follow the Round 6 rules. Item U12.
On (pointer: coarse) the TouchHandle in SideMenu.tsx is menu-only because HTML5 drag doesn't work on touch. Add pointer-event dragging: long-press (≈350 ms) on the handle starts a drag, a drop indicator follows, auto-scroll near edges, drop moves the block (or the multi-block selection) in one transaction. Cancel on scroll gesture before long-press. Respect RTL and read-only/locked state.
Tests: unit test the drag controller with synthetic pointer events; Playwright with a mobile device profile (hasTouch) moving a block.
```

### U13: Drag and drop across containers
```
Follow the Round 6 rules. Item U13.
Audit and fix drag and drop between columns, into and out of toggles and callouts, into list items, and in and out of table cells (decide which are allowed; document it). The drop indicator must show nesting level. Respect schema rules (no columns inside columns, etc.).
Tests: one per allowed case and one per refused case; e2e for column → toggle.
```

### U14: Table upgrades
```
Follow the Round 6 rules. Item U14.
Add to the table add-on: column resizing (prosemirror-tables columnResizing, logical in RTL), row and column drag handles to reorder, sort by column (asc/desc, text and numbers, one undo step, header row excluded), sticky header row while scrolling, and add row/column via "+" affordances on hover. Keep keyboard equivalents in the table toolbar (roving focus).
Tests per feature, collab test for concurrent column resize, export of widths.
```

### U15: Code block upgrades
```
Follow the Round 6 rules. Item U15.
CodeBlockView already has a copy button. Add: optional line numbers, a filename/caption field, line wrapping toggle, highlight specific lines (attr like "2,4-6"), and Tab/Shift-Tab indent inside code (with Escape-then-Tab leaving the block for a11y). Persist as attrs; export filename and highlighted lines in HTML and Markdown (```ts title="x.ts").
Tests per attr, export, indent, a11y.
```

### U16: Callout upgrades
```
Follow the Round 6 rules. Item U16.
Add callout types (info, warning, success, danger, note, custom) with colours from the --blockcn-* tokens (A11), an icon picker (U8's emoji picker plus lucide icons), and a "Turn into callout type" control. Export maps types to GitHub-style admonitions in Markdown (> [!NOTE]) and classes in HTML; Markdown paste parses those admonitions back.
Tests: types, picker, export/paste round-trip.
```

### U17: Media upgrades
```
Follow the Round 6 rules. Item U17.
Add to the media add-on: image caption (editable inline, exported as figcaption), crop/rotate (non-destructive attrs, applied via CSS and on export), image gallery block (grid of images, reorder, lightbox), and an option `pasteImagesAs: "upload" | "dataUrl" | "objectUrl"` with size limits for data URLs.
Tests: caption round-trip, crop attrs in export, gallery reorder and undo, pasteImagesAs modes, collab placeholder rules still pass.
```

### U18: Slash menu upgrades
```
Follow the Round 6 rules. Item U18.
Add fuzzy scoring (subsequence + word-start bonus) on top of normalizeSearchText, "Recently used" section (per user, localStorage in try/catch, opt-out), aliases per item, and a keyboard hint column showing markdown shortcuts. Keep results stable for the same query.
Tests: ranking table (query → expected top item), recents, aliases, i18n keywords.
```

### U19: Markdown shortcuts everywhere
```
Follow the Round 6 rules. Item U19.
Audit input rules and add the missing ones: `> ` for quote, `>> ` or `+ ` for toggle (pick one, document it), `[] `/`[x] ` for tasks, `--- ` divider, `$$ ` math block and `$x$` inline math (when math is installed), `:smile:` emoji (U8), ``` with language. Each rule respects `core` toggles (A1) and undoes in one step back to the typed text.
Tests: one per rule plus undo.
```

### U20: Presence UI
```
Follow the Round 6 rules. Item U20.
Add Editor.Presence: avatar stack of connected users (from awareness), hover for name, click to scroll to their caret ("follow" mode that keeps scrolling with them until you type or press Escape), and an optional "X is editing <block>" indicator. Idle users fade after N minutes.
Tests: awareness fixtures, follow mode starts/stops, two-client integration test.
```

### U21: Offline support and sync status
```
Follow the Round 6 rules. Item U21.
Add offline persistence for collaborative docs via y-indexeddb (opt-in: useCollaboration({ offline: true })), loaded lazily. Expose useSyncStatus() → "connected" | "connecting" | "offline" | "saving" | "saved" with pendingChanges count, and an Editor.SyncStatus component. Edits made offline merge on reconnect.
Tests: integration test that disconnects a client, edits, reconnects and converges; IndexedDB via fake-indexeddb.
```

---

## Phase P: Product readiness

### P1: npm package
```
Follow the Round 6 rules. Item P1.
Prepare @blockcn/editor for npm alongside the shadcn registry (do NOT publish; stop when `pnpm pack` output is verified):
- Build a library bundle (Vite library mode or tsup) with ESM + types, CSS file export, `sideEffects` set correctly, subpath exports per add-on (@blockcn/editor/media, /collaboration, /ai, …) so unused add-ons tree-shake, peer deps for react/react-dom/@tiptap/*/yjs.
- Remove `private: true` only in a prepared state and leave a note in FIX_PROGRESS for the owner to flip.
- Add a smoke test that packs, installs into a temp Vite app and a temp Next app (in the scratchpad), builds both, and renders the editor.
Record pack size and per-subpath sizes in FIX_PROGRESS.
```

### P2: Versioning and releases
```
Follow the Round 6 rules. Item P2.
Set up changesets for the editor package. Set the version to 0.1.0 (pre-1.0, minor bumps for breaking changes, documented). Convert the CHANGELOG "Unreleased" section into the 0.1.0 entry format changesets expects, keeping existing text. Add a CI job that fails a PR touching editor/src without a changeset (allow an opt-out label). Do not publish or tag.
```

### P3: Deprecation policy
```
Follow the Round 6 rules. Item P3.
Write docs/content/deprecations.mdx: breaking changes ship with a deprecated alias and a one-time dev warning for at least one minor version. Add a tiny `deprecate(id, message)` helper (dev-only, warns once). Apply it to anything Round 6 replaced (registerSerializer, registerDrawingCollector, mentions default fetch, etc.). Add a test that every deprecate() call id is listed in the docs page.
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
Document supported versions (React 18.3 and 19, Next app router and pages router, Vite, Remix/React Router 7, Tiptap 3.x range, Node for the server). Add CI matrix jobs that build and render the editor in a minimal app per stack (reuse P1's smoke harness). Fix anything that fails on React 18 (e.g. React 19-only APIs) or document why 18 is unsupported.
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
Generate an API reference from TSDoc with TypeDoc (or the docs site's equivalent) for everything exported from editor/src/index.ts and add-on subpaths. Add missing TSDoc to public exports. CI fails if a public export has no TSDoc summary. Link it from the docs navigation.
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
editor/e2e has one spec file. Split it by area and add coverage: drag and drop (desktop + touch from U12), paste from Google Docs/Word/Notion fixtures (Q3), uploads against the example server (success, failure, retry), two-browser-context collaboration (typing, presence, comments), mobile viewport (360px, no horizontal scroll), RTL, keyboard-only navigation through toolbar, slash menu and side menu. Keep the suite under a stated time budget and record it.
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
Extend keystrokeBench.test.ts into a perf suite: keystroke latency at 1k/3k/10k blocks, paste of a 2k-block document, initial load time, multi-block select-all + delete, find (U4) over 10k blocks. Write results to a JSON file, compare against a committed baseline with a tolerance, and fail CI on regression. Document how to refresh the baseline.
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
axe in jsdom doesn't cover screen-reader behaviour. Write a manual test script (docs/internal/screen-reader.md) for NVDA+Firefox, VoiceOver+Safari and TalkBack+Chrome covering typing, slash menu, toolbar, side menu, block move, comments, find. Fix what can be verified from code: live-region announcements for block moved/deleted/turned into, menus' accessible names, toggle expanded state, task checkbox labels, upload progress announcements. Add tests for the announcements.
Leave the actual device runs as a `[~]` follow-up for the owner if you can't run them.
```

### Q9: Security pass
```
Follow the Round 6 rules. Item Q9.
Review: embed iframes (sandbox and allow attributes, referrerpolicy), PDF preview, link hrefs (rel=noopener noreferrer, target), pasted HTML sanitization, Excalidraw scene import, the unfurl endpoint (U9), comment bodies (U1), uploads (content-type sniffing, SVG handling). Add docs/content/security.mdx with recommended CSP for apps embedding the editor. Fix issues found with tests; list anything deferred.
```

### Q10: Error boundaries per node view
```
Follow the Round 6 rules. Item Q10.
Wrap every React node view (ReactNodeViewRenderer usages: media, Excalidraw, columns, toc, callout, toggle, code block, math, mentions, embeds) in an error boundary that renders a compact "This block failed to render" state with Retry and a copy-JSON button, and calls an `onBlockError(error, node)` option. The rest of the editor keeps working and the node's data is untouched.
Tests: a throwing node view doesn't break typing elsewhere and getJSON() still contains the node.
```

---

## Phase D: Differentiators

### D1: AI writing features
```
Follow the Round 6 rules. Item D1.
Extend the AI add-on: inline autocomplete (ghost text after a pause, Tab to accept, Escape to dismiss, off by default, debounced, cancels on typing), "Continue writing", "Summarize document" into a new block, "Fix spelling and grammar" over a selection with a diff preview, and AI replies in comment threads when U1 is installed. All go through the existing transport abstraction; add a server prompt for each in server/src/ai/prompts.ts with tests. Respect read-only and locked states.
Tests: transport stub drives each feature; autocomplete cancels on keystroke; no requests when disabled.
```

### D2: Framework-agnostic core
```
Follow the Round 6 rules. Item D2.
Audit editor-core for React imports and DOM-only assumptions; move React-dependent pieces out so editor-core builds without React. Add a vanilla `mountBlockcnEditor(element, options)` entry that renders the core editor with plain DOM chrome (slash menu, minimal toolbar) for non-React apps, as a separate subpath. Spike a Vue wrapper in examples/ (not shipped) to prove the boundary.
Tests: editor-core builds and its tests run with React aliased to a throwing module.
```

### D3: Community add-on template
```
Follow the Round 6 rules. Item D3.
Create templates/addon/ (a starter add-on with a node, slash item, toolbar button, serializer, tests and a registry entry) and a docs page "Publishing an add-on". Add a registry index page listing first-party add-ons with install commands, generated from registry.json.
```

### D4: Database block
```
Follow the Round 6 rules. Item D4. Large — start with a design doc.
First write docs/internal/database-block.md: data model (rows as blocks vs a separate Y.Map), property types (text, number, select, multi-select, date, checkbox, person, url), views (table, board, calendar), filters/sorts, collaboration semantics, export, and scope for a first cut. Stop and wait for owner review before implementing.
After approval: implement the table view with text/number/select/checkbox properties, sort and filter, collab, export to HTML table and CSV.
```
