# Round 3 fix progress

Branch: `fix/round-3` (from `fix/use-editor-defaults`). Order: S → C → U → A → B → P → Q → F.
Legend: `[x]` done (test-backed) · `[~]` skipped (reason) · `[!]` blocked (error output) · `[ ]` todo.
Review checkpoints requested by the owner: after C2/C3 and after P2.

## Phase S — Security
- [x] S1 XSS in HTML export: `safeUrl` in lib/mediaUrl.ts, `sanitizeExportUrls` pre-pass for HTML+MD plus per-emitter guard. Tests: serialize.test.ts (flipped it.fails + mixed-case/whitespace/entity/vbscript/data cases), mediaUrl.test.ts
- [x] S2 `UrlSafety` core extension (appendTransaction over changed ranges + onCreate pass; bypasses EditorLock via new `allowWhileLocked` meta; no history). Tests: urlSafety.test.ts (setContent, initial content, undo, remote while locked)
- [x] S3 Bearer token (`upload` or room `write`) or `UPLOADS_ALLOW_ANONYMOUS` + allowlisted Origin; `UPLOADS_MAX_TOTAL_MB` (default 1024, 507); `createUploadFile({ getHeaders })`; shared server/src/cors.ts. Tests: server/src/uploads.test.ts, editor lib/mediaUpload.test.ts. Decision: `write` room tokens may upload too (they can already insert any URL)
- [x] S4 FileStorage uses `room-<hex utf8>.bin`; legacy `<encoded>.bin` read only on exact-case directory match. Tests: collab.test.ts storage cases
- [x] S5 `takeUrlParam` (src/demoUrlToken.ts) strips ?token= via replaceState; referrer meta in index.html; collaboration.mdx callout. Tests: demoUrlToken.test.ts
- [x] S6 `expiresAt` in context, sweep (30s) closes with 4401 after exp(+tolerance), requests refresh via Hocuspocus token sync within 60s of exp, `onTokenSync` verifies; client retries `token-expired` with the token function (2x). Decision: the existing `token` function is the getToken callback (no duplicate option). Tests: server.test.ts expiry suite, useCollaboration.test.tsx

## Phase C — Collaboration
- [x] C1 MediaUpload detects Collaboration (or `collaborative` option); without uploadFile → `unavailableReason`, paste/drop → grouped inline notice (MediaUploadNotices), Upload tab shows message, Embed link works; UrlSafety strips blob: when collaborative. Tests: mediaUpload.collab.test.ts (C1 suite)
- [x] C2 `createCollaboration({ seed })` in onLoadDocument (only when storage has nothing); schema-less `jsonToYXmlFragment` (server/src/collab/seed.ts) mirroring y-tiptap encoding; `COLLAB_SEED=demo`; demo no longer client-seeds; `useSeedCollaborativeContent` kept opt-in with readOnly/editable guard + `seeded` Y.Map flag in same transaction. Tests: server.test.ts seeding suite (3 concurrent clients → seeded once), editor serverSeed.test.ts (converter output decodes via real schema == normalized DEFAULT_EDITOR_CONTENT; demo-seed.json == DEFAULT_EDITOR_CONTENT), seedContent.test.tsx. **Needs owner review.**
- [x] C3 Design: y-tiptap replaces the whole doc on every remote/undo change (`tr.replace(0, size, …)`), so a position-mapped local tracker loses placeholders. Used the spec fallback: synced `uploadId` + `uploaderClientId` + `uploadStartedAt`; `placeholderStatus()` → local / foreign (uploader in awareness and < 10 min) / stale (empty block); `uploadToNode` refuses non-stale; `emptyBlockAt` uses `isFillable`. Tests: mediaUpload.collab.test.ts (C3 suite). **Needs owner review.**
- [x] C4 Open state is React state in ToggleView (PM keeps node views across y-tiptap rebuilds); no transaction on click; `open` attr = default; `setToggleOpen` sets attr + `TOGGLE_OPEN_META` so the view follows. Tests: ToggleView.test.tsx (no doc change/undo, works locked, follows attr)
- [x] C5 `useCanEdit` (isEditable && !locked via useEditorState) gates toolbar + resizer. Tests: columns.test.tsx C5 suite; server-side drop of read-only edits in integration C5
- [x] C6 Drag updates DOM `flex` only; pointerup commits one tr (cancel reverts). Also fixed the latent layout bug (flex items are `.node-column` outer elements; widths via ReactNodeViewRenderer `attrs`). Keyboard separator added (counts toward P5). Tests: columns.test.tsx C6 (1 doc change, 1 undo, 1 Yjs update)
- [x] C7 `addColumn`/`removeLastColumn` single tr with `evenWidths` (sum 100). Tests: columns.test.tsx C7
- [x] C8 schema `column{2,4}` + appendTransaction/onCreate normalizer (unwrap lone, fold 5th+ into 4th, rescale widths); Turn-into Columns `canApply` false on columns; `TurnIntoItem.canApply` + side menu hides. Tests: columns.test.tsx C8
- [x] C9 `editor/integration/collab.multiclient.test.ts`: real server (server/src/collaboration) + 2-3 HocuspocusProvider clients with headless editors; covers C1, C2, C3 (real awareness), C5, concurrent edits. Deviation: lives in editor/integration (own tsconfig, node env + JSDOM globals) instead of server/src/collab, because it needs the editor extensions and the server has no DOM/JSX toolchain. 3/3 stable

## Phase U — Uploads
- [x] U1 Failed uploads keep the block in error state (Retry + Remove/Dismiss); `onUploadError`; `accept`/`maxSize` (defaults = server list, 10 MB) checked before upload in paste/drop, uploadToNode and the Upload tab; refused files grouped into one notice per paste/drop. Tests: mediaUpload.test.ts (U1 + validation suites), MediaEmptyState.test.tsx
- [x] U2 `syncWithDoc` in plugin view.update aborts + forgets tasks whose placeholder left the doc; redo -> stale/empty (C3 status); lib comment now true. Tests: delete aborts, undo aborts + redo empty
- [x] U3 Object-URL store tracks doc usage (appendTransaction): releases unused (seen) URLs, revives released ones on undo with a fresh URL (non-history tr), keeps 20 Files for revival; revokeAll on destroy. Test: delete -> revoked, undo -> new URL, src replace -> revoked
- [x] U4 `prefersText`: HTML wins; plain text wins unless it is just the files' names/paths. Tests: Office (kept text), Finder (uploads, names and paths), screenshot (uploads), other text (wins)
- [x] U5 PDFs: inline, nosniff, CSP without sandbox; others unchanged. Test: uploads.test.ts serving suite

## Phase A — AI
- [x] A1 Providers throw `ProviderError(reason)` for refusal/max_tokens (Anthropic stop_reason, Gemini finishReason, OpenAI finish_reason); route sends `X-Blockcn-Stream: v1` + `\n\u0000BLOCKCN_ERROR:{error,reason}` trailer (plain) / `event: error` with reason (SSE); client `AskAITruncatedError`, trailer split-safe parsing, `status: "truncated"` + `truncation`; panel "Response was cut off — accept anyway?" + Accept anyway. Tests: server ai/route.test.ts, transport.test.ts (both transports), useAskAI.test.ts, AskAIPanel.test.tsx
- [x] A2 `parseTrustProxy` (bool / hops / IP+CIDR+named list, clear startup error); index.ts exits 1 on invalid; backend.mdx + .env.example. Tests: trustProxy.test.ts; manual: TRUST_PROXY=true boots, =yes prints error

## Phase B — Blocks/editing
- [x] B1 TOC `depth * 12`; export TOC (HTML margin, MD indent) had the same `depth - 1` bug, fixed; OutlineNav already correct (depth 0 → pl-2.5). Tests: toc.test.tsx, serialize.test.ts TOC
- [x] B2 `descendants` (skip atoms/textblock children) in collectOutline + documentHasOutlineSource; levels store (`getOutlineLevels`/`subscribeOutlineLevels`, storage event) used by TOC and OutlineNav via useSyncExternalStore. Tests: collectOutline.test.ts (nested + store), toc.test.tsx (updates immediately)
- [x] B3 suggestionList + SlashMenu return false when no items (Enter/arrows/Tab go to editor; suggestion exits as caret leaves trigger). Tests: suggestionList.test.tsx (mention + slash, popup closes)
- [x] B4 2 signals or 1 strong; `looksLikeCode` + `vscode-editor-data` (multi-line) → code block with language; Mod-Shift-V flag (+ view.input.shiftKey) skips conversion. Tests: Python, shell, VS Code, real Markdown, single `- item`, Mod-Shift-V
- [x] B5 `selectedTopLevel` resolves NodeSelection at depth 0; moved atoms stay node-selected. Tests: HR move up/down, image duplicate
- [x] B6 `canApply` on Mention (plain text paragraph), Math (textblocks), TOC (empty/toc), core text items (textblocks + lists/containers); side menu hides; apply re-checks. Tests: turnIntoCanApply.test.ts
- [x] B7 Collapsed caret → link range or word under caret selected, popover opens (anchored by bubble toolbar at caret); none → return false. Tests: editorCommands.test.ts B7 (real key handler; keyboardShortcut command drops selection so not usable)
- [x] B8 listItem renderer indents to marker width; codeBlock fence > longest run; inline code fence via encodeText/getMarkOpening hooks (+padding); HTML multi-paragraph <p>. All 4 it.fails flipped + 2 edge cases
- [x] B9 `normalizeSearchText` (NFD + mark strip + lowercase) on query and all fields; it.fails flipped + accent test
- [x] B10 `flattenInto`: list → every item; container → first heading + paragraphs; → code block joins lines. 3 it.fails flipped + 3 cases

## Phase P — Round-2 leftovers
- [x] P1 `useEditor({ onChange, onChangeDebounceMs=300, includeRemote })` (skips selection-only and y-sync-only tx; flushes on unmount); `useAutosave(editor, save, { debounceMs, flushOnUnmount, includeRemote })` → status/lastSavedAt/error/flush, single-flight with coalesced follow-up, flush on unmount/beforeunload/hidden, retry after error; exported from index.ts, registry editor-shell, api-reference.mdx. Tests: useAutosave.test.tsx (fake timers, 9 cases)
- [x] P2 i18n — `editor-core/i18n/messages.ts` (typed English `defaultMessages`, `mergeMessages`, `format`), `I18n` core extension (storage for non-React code, `getMessages(editor)`), `MessagesContext`/`useMessages(editor?)`, `<Editor.Root messages>` (deep-merged, synced to storage), `createEditorExtensions({ messages })`. Converted: placeholders, slash (categories/items/keywords via `localizeSlashCategories` + `SlashItem.localize`, AI generate items), side menu + turn-into (`SideMenuItem.localize`), formatting toolbar + swatches (`ColorSwatch.id`), media views/empty state/toolbar/notices/manager messages (validators gained `code` / `uploadRejectionReason`), table toolbar, columns, TOC, outline (+ `OutlineItem.untitled`), toggle, callout (+ emoji names), code block, mention/emoji popups, Excalidraw, export menu, Ask AI panel/actions (`groupAskAIActions(…, messages)`, `useAskAI({ failedMessage })`), collaboration presence, cmdk list labels. Not translated by design: code-language identifiers and mention names (`translate="no"`), exported document text, demo data. Test: `src/i18n.test.tsx` renders the demo (`src/demo/EditorPage.tsx`, extracted from App.tsx) with a § fake locale over 10 surfaces (initial chrome, every node view, toolbar + popovers, slash, export menu, Ask AI, table + media toolbars, mention/emoji popups incl. empty, upload notice, side-menu dropdown) and checks text nodes + aria-label/placeholder/title/data-placeholder; leftover-string grep clean (remaining literals are id-keyed English fallbacks). **Needs owner review.**
- [x] P3 RTL — `Editor.Root dir` (frame + editable `dir`, Radix DirectionProvider, `DirectionContext`); `editorDirection`/`useDirection` (inherits document dir when unset); `ps-14` gutter; DragHandle `sideMenuPlacement` → right-start in RTL; TextAlign start/end + `defaultAlignment: null` (was rendering explicit `text-align: left`), toolbar Align start/center/end with direction-flipped icons; logical CSS (lists, task lists, quotes, hr, placeholder float, th, code toolbar, column resizer, suggestion list, collab caret/label, AI caret) — prosemirror-tables handle kept physical with a comment; OutlineNav/TOC logical; columns drag + arrow keys flip in RTL; slash/suggestion anchors and Ask AI panel get the editor `dir`; editor/ui primitives → logical (ps/pe/ms/me/end, border-s, submenu chevron rtl:rotate-180); demo `?dir=rtl`. Tests: src/rtl.test.tsx (8), integration/css-logical.test.ts. Visual check in F2 (Playwright).
- [x] P4 Touch — `useCoarsePointer()`; on `(pointer: coarse)` SideMenu renders `TouchHandle` (always visible, beside the caret's top-level block, start side, `size-11` = 44px buttons, menu-only since HTML5 drag doesn't work on touch) instead of the hover DragHandle; shared `SideMenuControls`; also fixed P3 leftovers (dropdown `side` and `revealBlockHandle` follow dir). `editor-core/popup.ts`: `positionPopup` (offset/flip/shift/size, `.blockcn-popup` max-width calc(100vw-16px)) for slash + suggestions; `popupSize` + `shift` on all three bubble toolbars, which cap at 100vw-16px and scroll horizontally. Tests: src/touch.test.tsx (4). 360px no-horizontal-scroll check runs in F2 (Playwright).
- [x] P5 Accessibility — formatting toolbar `role="toolbar"` + label (inner element; Tiptap BubbleMenu re-wraps native events so React handlers can't be forwarded) with `useRovingToolbar` (roving tabindex via MutationObserver, ←/→ RTL-aware, Home/End, Escape → editor), `focusToolbar` command on Alt+F10; popovers/side menu return focus to the editor (`focusEditorOnClose`); slash + suggestion lists drive `aria-activedescendant` on the editor, which becomes `combobox` with aria-expanded/controls/haspopup while open (`setPopupAria`; PM leaves unchanged attrs alone) and gets `messages.editor.label`; decorative dividers replace cmdk separators inside listboxes (axe aria-required-children); `:focus-visible` ring on all chrome; column separator keyboard from C6. Tests: src/a11y.test.tsx — axe (serious/critical, color-contrast off in jsdom) with toolbar open, slash open, media/columns/toggle blocks; roving + Alt+F10 + Escape; popover focus return; slash and mention activedescendant; integration CSS focus-ring check.

## Phase Q — Build
- [ ] Q1 Landing alias hack
- [ ] Q2 Code splitting (sizes before/after)
- [ ] Q3 Faster tests

## Phase F — Final verification
- [ ] F1 No it.fails left
- [ ] F2 Playwright e2e
- [ ] F3 Docs
- [ ] F4 Registry install in fresh projects
- [ ] F5 CHANGELOG + summary

## Notes / log
- Baseline (before any change): all 16 gates green. Note pnpm 12 rejects `pnpm -s`.
- Phase S gate: editor/server/landing/docs typecheck+lint+test+build all green.
- Registry: added `src/registry.test.ts`, which fails when an item's files import an `@/` file not shipped by the item or its registryDependencies.
- C1–C3 gate: all 16 green. Server expiry test hardened (3 s token) after one load-related timeout; then 3/3 green.
- Flaky test fixed: FormattingToolbar "named color" test raced `chain().focus()`'s requestAnimationFrame (the popover really closes after a pick). Rewritten to pick → wait for close → reopen. Full suite 10/10 green afterwards.
- Phase C gate: all 16 green.
- FormattingToolbar highlight test had the same rAF focus race as the color test; fixed the same way. Full suite 8/8 green.
- Phase U gate: all 16 green.
- Phase A gate: all 16 green.
- Phase B gate: all 16 green; `grep -rn it.fails editor/src server/src` → nothing.
- External commits appeared on this branch during the session: `970b3ca` (axe deps + in-progress a11y test, then finished in the P5 commit) and `b943ad9` (landing refactor). `b943ad9` makes `landing lint` fail with 4 unused-variable warnings (Hero.tsx ShimmerButton, hero-editor.tsx task/cell, navbar.tsx Button). Left untouched as the owner's in-progress work; flagged for the owner.
