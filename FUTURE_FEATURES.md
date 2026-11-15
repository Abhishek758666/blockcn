# Future features

Features deferred until after blockcn's first launch (owner decision, 2026-10-13: no new features before launch). Nothing here is scheduled. When a round picks some of these up, copy the items into that round's section of `FIX_PROGRESS.md` and run the prompts below.

Each prompt starts with "Follow the Round 6 rules": paste the rules block from `ROUND6_PROMPTS.md` above it (update the branch name to the round you're on). Item IDs keep their Round 6 numbers so they match the "Deferred (post-launch)" list in `FIX_PROGRESS.md`. Items marked `+` are the parts of a pre-launch launch fix that were cut to keep it small.

## Overview

| ID | Feature | Depends on | Size |
|---|---|---|---|
| U1 | Comments and threads — **done 2026-11-04** (see `FIX_PROGRESS.md`) | — | L |
| U2 | Version history — **done 2026-11-14** (see `FIX_PROGRESS.md`) | — | L |
| U3 | Suggestion mode (tracked changes) — **done 2026-11-14** (see `FIX_PROGRESS.md`) | U1 | XL |
| U4 | Find and replace — **done 2026-11-14** (see `FIX_PROGRESS.md`) | — | M |
| U5 | Word and character count — **done 2026-11-14** (see `FIX_PROGRESS.md`) | — | S |
| U6 | DOCX + PDF export, DOCX import — **done 2026-11-14** (see `FIX_PROGRESS.md`) | A4 (done) | L |
| U7 | Import UI with report — **done 2026-11-14** (see `FIX_PROGRESS.md`) | U6 | M |
| U8+ | Emoji picker extras (skin tones, recents, categories, custom sets) — **done 2026-11-14** (see `FIX_PROGRESS.md`) | U8 | S |
| U9 | Link previews and SSRF-safe unfurl endpoint — **done 2026-11-14** (see `FIX_PROGRESS.md`) | — | M |
| U10 | Footnotes — **done 2026-11-14** (see `FIX_PROGRESS.md`) | (U6 for DOCX) | M |
| U11 | Page links and sub-documents — **done 2026-11-14** (see `FIX_PROGRESS.md`) | — | M |
| U12+ | Long-press drag on touch — **done 2026-11-14** (see `FIX_PROGRESS.md`) | U12 | M |
| U14 | Table upgrades (resize, reorder, sort, sticky header) — **done 2026-11-14** (see `FIX_PROGRESS.md`) | — | M |
| U15 | Code block upgrades (line numbers, filename, wrap, highlight lines) — **done 2026-11-14** (see `FIX_PROGRESS.md`) | — | S |
| U16 | Callout upgrades (types, icon picker, admonitions) — **done 2026-11-15** (see `FIX_PROGRESS.md`) | U8 | S |
| U17 | Media upgrades (captions, crop, gallery, paste modes) — **done 2026-11-15** (see `FIX_PROGRESS.md`) | — | M |
| U18 | Slash menu upgrades (fuzzy, recents, aliases) — **done 2026-11-15** (see `FIX_PROGRESS.md`) | — | S |
| U20 | Presence UI (avatars, follow mode) — **done 2026-11-15** (see `FIX_PROGRESS.md`) | — | M |
| U21 | Offline support and sync status — **done 2026-11-15** (see `FIX_PROGRESS.md`) | — | M |
| D1 | AI writing features (autocomplete, summarize, grammar) — **done 2026-11-15** (see `FIX_PROGRESS.md`) | (U1 for AI in comments) | L |
| D2 | Framework-agnostic core + `editor-vanilla` registry item — **done 2026-11-15** (see `FIX_PROGRESS.md`) | — | XL |
| D3 | Community add-on template + registry index page — **done 2026-11-15** (see `FIX_PROGRESS.md`) | — | S |
| D4 | Database block — design doc 2026-11-15, waiting on review (`docs/internal/database-block.md`) | — | XL |

Suggested first picks after launch, based on what users of block editors ask for most: D4. U1 was built early, on 2026-11-04, U2, U3, U4, U5, U6, U7, U8+, U9, U10, U11, U12+, U14, and U15 on 2026-11-14, and U16, U17, U18, U20, U21, D1, D2, and D3 on 2026-11-15, at the owner's request.

---

## Features

### U1: Comments and threads

Done 2026-11-04 on `fix/round-6`. Deviations from this prompt are in the U1 line of `FIX_PROGRESS.md`.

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

Done 2026-11-14 on `fix/round-6`. Deviations from this prompt are in the U2 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U2.
Add a `versions` add-on: versions({ storage, intervalMs = 5 min, maxVersions?, getCurrentUser }).
- Collaborative: Yjs snapshots (Y.snapshot / encodeSnapshot) with gc disabled on the doc when the add-on is installed (document the trade-off); non-collaborative: JSON snapshots.
- Storage interface: list, get, save, delete; add a server implementation in server/src (file-backed alongside collab storage, auth with the room token, read permission to list, write permission to restore).
- UI: Editor.History panel listing versions (time, author(s), optional name), preview a version read-only, a diff view highlighting insertions and deletions between two versions, "Restore" as one undoable transaction, "Name this version".
Tests: snapshot/restore round-trip, diff of a known change, restore in a two-client collab test, server auth tests. e2e: edit → wait → open history → restore.
```

### U3: Suggestion mode (tracked changes)

Done 2026-11-14 on `fix/round-6`. Deviations from this prompt are in the U3 line of `FIX_PROGRESS.md`.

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

Done 2026-11-14 on `fix/round-6`. Deviations from this prompt are in the U4 line of `FIX_PROGRESS.md`.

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

Done 2026-11-14 on `fix/round-6`. Deviations from this prompt are in the U5 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U5.
Add document statistics: wire @tiptap/extension-character-count (or an equivalent on the changed range), expose useDocumentStats(editor) → { words, characters, charactersNoSpaces, blocks, readingTimeMinutes } and selection stats when there is a selection. Add `limit` support (characters or words) that blocks input beyond the limit and exposes `remaining`.
Optional UI: Editor.Stats footer component.
Count CJK text sensibly (per character) and exclude atom nodes' internals.
Tests: words across blocks, CJK, limit enforcement on paste, selection stats.
```

### U6: DOCX and PDF export, DOCX import

Done 2026-11-14 on `fix/round-6`. Deviations from this prompt are in the U6 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U6. Do it after A4.
Add DOCX export (lazy-load the `docx` library) through the per-editor serializer registry: each node gets an optional `docx` serializer; core blocks, tables, lists (nested numbering), code, callouts, images (embedded), math (as image or OMML if feasible; document the choice), and headings map to Word styles.
Add PDF export via the browser print path with a print stylesheet (document-quality page breaks, no chrome), and document why not a PDF library (or pick one and justify bundle cost — it must load lazily).
Add DOCX import (lazy mammoth or similar) → HTML → schema, keeping unknown pieces as Unsupported blocks.
Wire into ExportMenu. Tests: generate a DOCX in Vitest and unzip/inspect document.xml for headings, lists, table and image; import fixture DOCX files; main chunk unchanged.
```

### U7: Import UI

Done 2026-11-14 on `fix/round-6`. Deviations from this prompt are in the U7 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U7. Do it after U6.
Add "Import…" to ExportMenu (or a separate ImportMenu): Markdown, HTML and DOCX files, plus paste-from-clipboard. Show a report before applying: blocks created, unknown blocks kept, images that need re-upload. Options: replace document or insert at cursor. One undo step. Images in imported files go through the media add-on's upload path when installed.
Tests: each format, the report counts, insert-at-cursor, undo.
```

### U8+: Emoji picker extras

Done 2026-11-14 on `fix/round-6`. Deviations from this prompt are in the U8+ line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U8+ (the pre-launch U8 shipped the full lazy dataset and search; this adds the rest).
Build on the lazily loaded dataset from U8. Add localized keywords (when the data has them), skin tones (remembered per user via localStorage wrapped in try/catch), recently used, and categories to both the `:` popup and the callout icon grid, with full keyboard navigation.
Expose emoji({ data?, recent? }) options so apps can supply their own set.
Tests: skin tone persisted, recents order, categories, custom data set, a11y; main chunk unchanged.
```

### U9: Link previews and unfurling

Done 2026-11-14 on `fix/round-6`. Deviations from this prompt are in the U9 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U9.
When a lone URL is pasted, show a small menu: "Link", "Mention" (inline chip with favicon + title), "Bookmark" (card block with title, description, image), "Embed" (when the host is allowlisted by media({ embedAllowlist })).
Add linkPreview({ fetchMetadata }) — the app provides metadata fetching. Add a reference server endpoint GET /api/unfurl in server/src with SSRF protection: only http(s), resolve DNS and reject private/loopback/link-local/metadata IPs (including after redirects), size and time limits, content-type check, auth via token, caching.
Tests: server SSRF cases (127.0.0.1, ::1, 169.254.169.254, DNS rebinding via redirect, file:), metadata parsing (OG + Twitter + title fallback), editor paste menu, export of bookmark blocks.
```

### U10: Footnotes

Done 2026-11-14 on `fix/round-6`. Deviations from this prompt are in the U10 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U10.
Add a footnotes add-on: an inline footnote reference node (auto-numbered in document order) and a footnotes list rendered at the end of the document. Insert via slash and Mod-Alt-F (configurable, avoid clashing with U4). Clicking a reference jumps to the note and back. Numbering updates on move/delete/undo. Export to HTML (anchors), Markdown ([^1]) and DOCX (real footnotes, if U6 is done).
Tests: numbering after reorder, delete reference removes note, undo, exports, collab.
```

### U11: Page links and sub-documents

Done 2026-11-14 on `fix/round-6`. Deviations from this prompt are in the U11 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U11.
Add a pages add-on: pages({ fetchPages(query), createPage?(title), onNavigate(pageId) }). A `pageLink` block and inline `pageMention`, inserted via slash or `[[`. Show title and icon from fetchPages; keep a cached title in attrs so static rendering works offline; refresh on load. The app owns the page tree and routing — document that clearly.
Tests: insert via [[, create new page flow, navigation callback, renderDocument output, missing page state.
```

### U12+: Long-press drag on touch

Done 2026-11-14 on `fix/round-6`. Deviations from this prompt are in the U12+ line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U12+ (follow-up to the pre-launch U12, which added Move up / Move down).
On (pointer: coarse) the TouchHandle in SideMenu.tsx is menu-only because HTML5 drag doesn't work on touch. Add pointer-event dragging: long-press (≈350 ms) on the handle starts a drag, a drop indicator follows, auto-scroll near edges, drop moves the block (or the multi-block selection) in one transaction. Cancel on scroll gesture before long-press. Respect RTL and read-only/locked state.
Tests: unit test the drag controller with synthetic pointer events; Playwright with a mobile device profile (hasTouch) moving a block.
```

### U14: Table upgrades

Done 2026-11-14 on `fix/round-6`. Deviations from this prompt are in the U14 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U14.
Add to the table add-on: column resizing (prosemirror-tables columnResizing, logical in RTL), row and column drag handles to reorder, sort by column (asc/desc, text and numbers, one undo step, header row excluded), sticky header row while scrolling, and add row/column via "+" affordances on hover. Keep keyboard equivalents in the table toolbar (roving focus).
Tests per feature, collab test for concurrent column resize, export of widths.
```

### U15: Code block upgrades

Done 2026-11-14 on `fix/round-6`. Deviations from this prompt are in the U15 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U15.
CodeBlockView already has a copy button. Add: optional line numbers, a filename/caption field, line wrapping toggle, highlight specific lines (attr like "2,4-6"), and Tab/Shift-Tab indent inside code (with Escape-then-Tab leaving the block for a11y). Persist as attrs; export filename and highlighted lines in HTML and Markdown (```ts title="x.ts").
Tests per attr, export, indent, a11y.
```

### U16: Callout upgrades

Done 2026-11-15 on `fix/round-6`. Deviations from this prompt are in the U16 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U16.
Add callout types (info, warning, success, danger, note, custom) with colours from the --blockcn-* tokens (A11), an icon picker (U8's emoji picker plus lucide icons), and a "Turn into callout type" control. Export maps types to GitHub-style admonitions in Markdown (> [!NOTE]) and classes in HTML; Markdown paste parses those admonitions back.
Tests: types, picker, export/paste round-trip.
```

### U17: Media upgrades

Done 2026-11-15 on `fix/round-6`. Deviations from this prompt are in the U17 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U17.
Add to the media add-on: image caption (editable inline, exported as figcaption), crop/rotate (non-destructive attrs, applied via CSS and on export), image gallery block (grid of images, reorder, lightbox), and an option `pasteImagesAs: "upload" | "dataUrl" | "objectUrl"` with size limits for data URLs.
Tests: caption round-trip, crop attrs in export, gallery reorder and undo, pasteImagesAs modes, collab placeholder rules still pass.
```

### U18: Slash menu upgrades

Done 2026-11-15 on `fix/round-6`. Deviations from this prompt are in the U18 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U18.
Add fuzzy scoring (subsequence + word-start bonus) on top of normalizeSearchText, "Recently used" section (per user, localStorage in try/catch, opt-out), aliases per item, and a keyboard hint column showing markdown shortcuts. Keep results stable for the same query.
Tests: ranking table (query → expected top item), recents, aliases, i18n keywords.
```

### U20: Presence UI

Done 2026-11-15 on `fix/round-6`. Deviations from this prompt are in the U20 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U20.
Add Editor.Presence: avatar stack of connected users (from awareness), hover for name, click to scroll to their caret ("follow" mode that keeps scrolling with them until you type or press Escape), and an optional "X is editing <block>" indicator. Idle users fade after N minutes.
Tests: awareness fixtures, follow mode starts/stops, two-client integration test.
```

### U21: Offline support and sync status

Done 2026-11-15 on `fix/round-6`. Deviations from this prompt are in the U21 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item U21.
Add offline persistence for collaborative docs via y-indexeddb (opt-in: useCollaboration({ offline: true })), loaded lazily. Expose useSyncStatus() → "connected" | "connecting" | "offline" | "saving" | "saved" with pendingChanges count, and an Editor.SyncStatus component. Edits made offline merge on reconnect.
Tests: integration test that disconnects a client, edits, reconnects and converges; IndexedDB via fake-indexeddb.
```

---

---

## Differentiators

### D1: AI writing features

Done 2026-11-15 on `fix/round-6`. Deviations from this prompt are in the D1 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item D1.
Extend the AI add-on: inline autocomplete (ghost text after a pause, Tab to accept, Escape to dismiss, off by default, debounced, cancels on typing), "Continue writing", "Summarize document" into a new block, "Fix spelling and grammar" over a selection with a diff preview, and AI replies in comment threads when U1 is installed. All go through the existing transport abstraction; add a server prompt for each in server/src/ai/prompts.ts with tests. Respect read-only and locked states.
Tests: transport stub drives each feature; autocomplete cancels on keystroke; no requests when disabled.
```

### D2: Framework-agnostic core

Done 2026-11-15 on `fix/round-6`. Deviations from this prompt are in the D2 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item D2.
Audit editor-core for React imports and DOM-only assumptions; move React-dependent pieces out so editor-core builds without React. Add a vanilla `mountBlockcnEditor(element, options)` entry that renders the core editor with plain DOM chrome (slash menu, minimal toolbar) for non-React apps, shipped as its own registry item (editor-vanilla) that doesn't depend on editor-shell or React. Spike a Vue wrapper in examples/ (not shipped) to prove the boundary.
Tests: editor-core builds and its tests run with React aliased to a throwing module.
```

### D3: Community add-on template

Done 2026-11-15 on `fix/round-6`. Deviations from this prompt are in the D3 line of `FIX_PROGRESS.md`.

```
Follow the Round 6 rules. Item D3.
Create templates/addon/ (a starter add-on with a node, slash item, toolbar button, serializer, tests and a registry entry) and a docs page "Publishing an add-on". Add a registry index page listing first-party registry items with install commands, generated from registry.json.
```

### D4: Database block

Design doc written 2026-11-15: `docs/internal/database-block.md`. Implementation waits on review of that doc.

```
Follow the Round 6 rules. Item D4. Large — start with a design doc.
First write docs/internal/database-block.md: data model (rows as blocks vs a separate Y.Map), property types (text, number, select, multi-select, date, checkbox, person, url), views (table, board, calendar), filters/sorts, collaboration semantics, export, and scope for a first cut. Stop and wait for owner review before implementing.
After approval: implement the table view with text/number/select/checkbox properties, sort and filter, collab, export to HTML table and CSV.
```
