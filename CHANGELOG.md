# Changelog

## Unreleased

### Added

- all 0.1.0: `npx shadcn@latest add @blockcn/all` installs the editor and every add-on. The non-React editor stays a separate install.

### Fixed

- editor-core 0.1.18: the slash menu stays open for item labels with spaces, so `/heading 2`, `/2 col`, and `/table of contents` find and insert their items. Before, the space closed the menu. A slash followed by a space (`use / to …`), two spaces in a row, or a spaced query that matches nothing still closes it.
- editor-core 0.1.18: rendering `{kit.chrome}` no longer logs React's "Each child in a list should have a unique key" warning. `createBlockcnEditor` keys each add-on's chrome by its id. `createEditorKit` takes a new `keyChrome` option for non-React hosts.
- editor-shell 0.2.3: `useEditor` sets Tiptap's `immediatelyRender: false`, so Next.js dev no longer logs "Next.js detected. `immediatelyRender` defaults to false" on every load. The editor is client-only, so nothing changes: it is still `null` on the first render.
- Markdown import, the import preview, Markdown paste, and Ask AI insertions parse with the editor's own schema. Before, they rebuilt it from every extension, including the kits' children, which logged "Duplicate extension names" on each import.
- Docs:
  - The Custom blocks example wires the toolbar's Ask AI button with `onAskAI`. `ai()` does not add the button by itself.
  - Installation covers:
    - TypeScript 7 rejecting `baseUrl` (TS5102).
    - `shadcn init` defaulting to Base UI.
    - The Next font variable that points at itself.
    - Answering No to the `scroll-area` overwrite prompt, since `--yes` writes nothing.
    - Not needing a `TooltipProvider`.
  - Backend lists `GET /api/unfurl`, shows the current startup banner, gives the pnpm build allowlist for a copied `server/`, and notes that `COLLAB_SEED=demo` expects every add-on.
  - Collaboration says to use `gc: false` with version history.
- editor-ui 0.2.2: in a Base UI project, opening a table row or column menu no longer logs "Base UI: A component that acts as a button expected a native `<button>`".
- `npm run lint` passes in a fresh Next.js app with every item installed. The installed files had 55 errors under `eslint-config-next`'s React Compiler rules (`react-hooks/refs`, `set-state-in-effect`, `immutability`), plus a variable named `module` and an `any`. The toolbars no longer trip the rule, the variable is renamed, and the rest carry an `eslint-disable-next-line` with the reason. These rules are about the React Compiler's optimizations; the code was correct, and the compiler skips a component that breaks them. The registry install check now runs `eslint .` in its Next app.
- editor-shell 0.2.3: text typed right after inserting a code block, callout, or toggle from the slash menu goes inside the new block. Before, it landed in the paragraph after it unless you clicked into the block first.
- math 0.1.4: `$$` and a space opens the new math block's LaTeX field. Before, the empty block was left selected and the first character typed replaced it.
- table-toolbar 0.2.2: the table menus no longer throw `Cannot read properties of null (reading 'nodes')` under React StrictMode, which renders them once more with the editor it just destroyed.
- editor-shell 0.2.2: the outline no longer throws when it reads the editor while the editor is unmounted, for example while an app rebuilds it with new extensions.
- excalidraw-block 0.1.6: the full-screen whiteboard waits for the dialog's opening animation before it mounts, so the canvas fills the dialog instead of leaving a gap at the right and bottom. The dialog is wider on large screens.
- editor-core 0.1.18: the starter document's section headings are level 1, and its sub-sections level 2.
- export-menu 0.2.2: the icon-only file menu uses the standard icon button size.
- Versions: renaming or deleting a version reports a storage failure in the history panel instead of an unhandled rejection. Opening a document that already has that snapshot no longer stores another copy, so a capped history keeps the versions you named.
- Slash menu and Ask AI: Enter chooses the row that is on screen. Filtering (`/code`, `/table`, `/callout`) no longer leaves the menu open when the highlight still pointed at the previous list. Arrow-key selection stays put when the same rows are sent again. Typing after a columns layout starts in the last column.
- Page links: a read-only editor does not refresh titles into the shared document, and a refresh on an editable editor does not count as a save. A failed lookup by id no longer marks a renamed page missing. Typing beside `[[` while a new page is being created still inserts the link.
- The vanilla editor's `onChange` ignores housekeeping transactions, matching the documented "local document change".
- A comment mention search that fails no longer rejects the render; the suggestion list stays closed.
- Markdown export of a code block with pending suggestions keeps its language, filename, and highlighted lines, and importing that Markdown reads them back.
- Shipped React components that use hooks or state start with `"use client"`, so a Next.js server component can import them.
- editor-ui 0.2.1, editor-core 0.1.16, editor-shell 0.2.1, editor-vanilla 0.1.2, media-blocks 0.2.1, excalidraw-block 0.1.4, table-toolbar 0.2.1, export-menu 0.2.1, ai-menu 0.2.1, collaboration 0.1.4, columns 0.1.5, mentions 0.1.5, toc 0.1.3, comments 0.2.1, versions 0.2.1, suggestions 0.1.5, link-preview 0.1.4, pages 0.1.4: the fixes above.
- A fresh `shadcn add @blockcn/editor-shell` no longer fails on a missing `@/lib/utils`. `editor-ui` now pulls in shadcn's `utils` item instead of assuming `shadcn init` created it. Current shadcn styles write `export { cn } from "cn"`; older ones write the `clsx` + `tailwind-merge` version.
- Security: `editor.getHTML()` no longer writes a `javascript:` (or other unsafe) URL into a link mention's `href`. The live view and export were already safe; apps that store and render `getHTML()` were not.
- Markdown import, paste, and Ask AI no longer fail with "Invalid JSON content" when a list item starts with an image or a quote (`- ![shot](a.png) text`, `- > quote`).
- The vanilla toolbar (`mountBlockcnEditor`) is disabled while the editor is read-only; before, its buttons still changed the document and fired `onChange`.
- Mentions: with an async `fetchMentions`, Enter waits while results for the new query load, so it no longer inserts the person picked for the previous query. Enter picks the result as soon as it arrives (`@ada` + Enter), and a query with no results shows "No matches".
- Suggesting mode: rejecting a paste that split a paragraph rejoins only those two halves, even if a paragraph was inserted or moved between them, and an Enter typed later inside the second half is kept. The halves are marked with a hidden tag; block link ids are never changed.
- Link previews: a metadata request that takes longer than 5 seconds falls back to a plain link; choosing after the editor is destroyed does nothing; and the link lands where the URL was pasted even if you or a collaborator edit elsewhere while the menu is open.
- Columns: a layout repair that has to fix nested columns no longer throws, and every columns block changed in one edit is repaired.
- Version history: with a version selected, the panel reads it once and updates the comparison with the current document 150 ms after typing stops, instead of reading storage twice per keystroke.
- CI `registry-install` gzip budget is **432 KB** (was 392). A 12-item Vite install measures about 425 KB after the `radix-ui` caret fix; the old limit kept the required job red.
- Columns: fixing widths that do not add up (after collaborators resize at once) no longer moves the caret, and very small widths next to a wide column no longer produce a negative width.
- HTML and Markdown export show pending suggestions inside code blocks (`<ins>`/`<del>`); Markdown writes such a block as HTML, since a fence would print the tags.
- The `@` mention and `:` emoji lists keep the highlighted row while the list refreshes (for example when a collaborator types elsewhere), instead of jumping back to the first row and briefly showing "No matches".
- A pasted URL's link-preview question stays open when a collaborator's edit makes the editor add a trailing paragraph. Page links fall back to the title search when `fetchPagesById` fails.
- Markdown import, the import preview, Markdown paste, and Ask AI insertions no longer fail with "Invalid JSON content" on Markdown the schema cannot hold as written: an image inside a line of text (README badges, `text ![a](x) text`, a linked image, an image in a table cell or list item) splits the paragraph around the image; a heading that opens a list item becomes a paragraph; an empty file imports as an empty document. Parsed Markdown goes through `fitToSchema` (`editor-core/markdown/fitToSchema.ts`), so add-on nodes are covered too.
- `shadcn add` no longer downgrades `radix-ui` or `lucide-react` in your app. The items pinned `radix-ui@1.6.6` and `lucide-react@1.26.0` while `shadcn init` installs `radix-ui` 1.8.1 and a newer lucide; the downgrade left about 40 nested copies of Radix internals in the bundle. Both are now minimum versions (`^1.8.1`, `^1.26.0`), and the editor is tested on `radix-ui` 1.8.1. The 12-add-on Vite app's main chunk drops from 452 KB to 425 KB gzip, and icons your own components use from newer lucide releases keep working.
- Suggesting mode: rejecting a paste that split a paragraph joins exactly the two halves again, including when the paste had text on only one side. The second half is tagged (a `split` block suggestion), so if it was deleted in the meantime, reject no longer joins the next, unrelated paragraph.
- Replace All in editing mode inside someone's pending insertion keeps the new text part of that insertion: rejecting it removes the replacement too, instead of leaving it behind. Text replaced inside a pending deletion still does not inherit the deletion.
- In a Base UI project, `shadcn add` rewrites `asChild` to `render`. The editor's `TooltipTrigger` and `DropdownMenuTrigger` accept that `render` form, so the toolbar, comment button, and table row menu compile and work in Radix and Base UI projects alike.
- A fresh `shadcn add editor-shell` builds without the collaboration item. The drag handle imports `@tiptap/y-tiptap`, whose `yjs` peer was never installed. `versions` alone built with the same error.
- The comment toolbar button compiles without the comments add-on installed.
- Accepting a suggestion no longer fails with "Position … outside of fragment" (after a paste over a long selection, or Accept All after a deletion and an inserted block). The column layout repair had the same fault and no longer throws.
- Suggesting mode: Replace All over many matches records one suggestion per match; rejecting a list, table, or picture pasted into a paragraph joins the paragraph again; text replaced inside someone else's deletion does not inherit it.
- Code blocks accept tracked changes in every schema, including one built without an editor (`getSchema`, `generateJSON`).
- HTML and Markdown export show pending suggestions as `<ins>` and `<del>`.
- On a touch screen the block handle fits the editor's start gutter (two 28×44px buttons), so it no longer covers the start of the text or reaches past the page edge.
- Columns stack when their layout is narrower than 32rem (a phone or a narrow pane), and sit side by side again where there is room. The stored widths are unchanged.
- A contents block configured with `toc({ levels })` exports those levels to HTML and Markdown, instead of the levels the exporting viewer last chose in the outline.
- Footnotes: deleting a reference whose note refers to another footnote removes both notes (one undo restores them). A footnote referenced twice gets unique anchors in HTML export (`fnref-1`, `fnref-1-2`).
- Suggesting mode tracks code blocks: typing inside one, and a deletion that starts in one and ends in a paragraph, are marked and can be accepted or rejected. Code blocks still take no formatting marks; they accept marks in the new `codeAnnotation` group (`CODE_ANNOTATION_GROUP`).
- The formatting toolbar moves below a selection near the top of the window instead of being squeezed until its buttons are cut off.
- Shift-Tab in a code block keeps the selection on its lines instead of moving its start into the line above.
- Selected text can be dragged and dropped inside the editor again.
- HTML export and print write only known colours: a callout's palette name, and plain or palette colours for table cells, highlights and text. A crafted value can no longer add CSS. The Markdown contents list escapes heading text, so a heading that looks like a link or HTML stays text.
- A read-only or locked editor shows a callout's icon without its icon and colour menus.
- Word export starts each ordered list at 1, or at its own `start`, instead of numbering on from the previous list.
- Gallery: adding files no longer drops an image added while they were being read, and alt text typed in the lightbox is kept when the arrows move on or Escape closes it.
- Markdown export keeps a toggle's heading title as a heading (`<summary data-heading="2">`), and import reads it back.

### Added (keyboard and touch access)

- A whiteboard has a full-screen button. It opens the drawing in a dialog and writes the scene back when the dialog closes.
- excalidraw-block 0.1.5: the full-screen whiteboard.
- versions 0.2.2: Compare with in version history is a dropdown menu.
- Comments and suggestions each have a tab in the sidebar when both add-ons are installed. Open and Resolved stay on the Comments tab.
- comments 0.2.2: the sidebar tabs between comments and suggestions.
- suggestions 0.1.6: suggestion cards omit their heading on the sidebar's Suggestions tab.
- editor-core 0.1.17: "Full screen" and "Close full screen" in the message catalog.
- Inside a column layout, the slash menu offers **Add column**, which adds an empty column beside the caret's column, evens the widths, and moves the caret into it (`insertColumnAfter`). Backspace in an empty column still removes it.
- Suggesting mode: forward Delete walks forward through the text and extends one deletion instead of deleting the same character again. A deletion across paragraphs keeps them as paragraphs, along with any picture or rule inside, so Reject restores them and Accept joins them. A paste of several paragraphs into a paragraph is tracked, and rejecting it joins the paragraph again. Replace All is tracked.
- Replace All leaves the caret on the replaced text instead of moving it to the end of the document.
- A table in a read-only or locked editor shows no add-row or add-column bars and no grips, including after `setEditable(false)`, and they come back when editing is allowed again.
- HTML and PDF export no longer print the empty line's "Type / for commands" hint.
- A fresh `shadcn add editor-shell` compiles again: `editor-shell` ships `ShortcutKeys.tsx` (the side menu's shortcut keys), and `editor-ui` ships the `tabs` primitive the callout picker uses.
- HTML and Word import parse markup in a detached document, so an `onerror` handler in the file does not run. A `data:` image is re-uploaded only when it is a PNG, JPEG, GIF, or WebP. Embeds are https, matching the allowlist comment.
- Markdown export writes an alignment wrapper only for `end`, `left`, `right`, `center`, or `justify`. Link and image destinations percent-encode spaces and the characters that would close the link. A code fence drops backticks and newlines from the language and the filename.
- Moving or sorting a table leaves the caret in the destination cell. A header column is not treated as a header row, so the first data row is sorted.
- Find does not match across a line break or a mention. Replace all continues past the 1000-match panel cap and does not overwrite a match whose text changed. `$$` in a regex replacement inserts one `$`.
- Autosave keeps the last edit when the hook unmounts during a save. Undoing the deletion of a comment thread does not restore a mark for a thread that is gone. The comment shortcut uses the selection after Shift+Arrow. Following a collaborator uses their client id when two people share a name, and the first version waits until the room has synced.

### Changed

- Icons are inline SVGs from the free [Pikaicons](https://icon.pikaicons.com/) set, shipped as editor-icons 0.1.0. Editor actions the free set lacks (text formatting, headings, lists, alignment, tables, the drag grip) are drawn in the same style, and every icon is marked pure, so an app bundles only the icons it imports. Registry items no longer depend on `lucide-react`. editor-ui 0.2.2, editor-shell 0.2.3, media-blocks 0.2.2, excalidraw-block 0.1.7, table-toolbar 0.2.2, export-menu 0.2.3, ai-menu 0.2.2, collaboration 0.1.5, math 0.1.4, columns 0.1.6, mentions 0.1.6, toc 0.1.4, comments 0.2.3, versions 0.2.3, pages 0.1.5.
- **Breaking (editor-ui):** the editor renders with your own `components/ui` instead of bringing copies under `components/editor/ui`. Installs go through `@blockcn/<item>`, which resolves to `https://blockcn.dev/r/{style}/{name}.json`: Radix styles (`radix-*`, `new-york`, `default`), Base UI styles (`base-*`), and React Aria styles (`aria-*`) each get a build written against that library only, and missing shadcn components are installed in your style. The base-less `https://blockcn.dev/r/<item>.json` URLs serve the Radix build. After upgrading you can delete `components/editor/ui`. Update the `@blockcn` entry in `components.json` to `https://blockcn.dev/r/{style}/{name}.json`.
- **Breaking (editor-ui):** the primitives (button, popover, dropdown-menu, tooltip, command, dialog, …) now live in `components/editor/ui` and `shadcn add` no longer writes `components/ui`. If an earlier install overwrote your `components/ui` files, restore your versions from git; the editor does not use them.
- Installs work with npm defaults: every registry item pins each Tiptap package it needs at 3.29.0, including the ones Tiptap declares only as peers. The `legacy-peer-deps` setting and the manual pinning steps are gone from the installation docs.
- **Breaking (preset):** `createBlockcnEditor`, `defineAddon`, and `emoji()` ship in `editor-shell` (`@/components/editor/preset`), and each add-on factory ships in its own registry item: `table()` from `@/components/editor/tableAddon`, `suggestions()` from `@/components/editor/suggestions/suggestionsAddon`, and so on (the full list is on [Custom blocks](/docs/custom-blocks)). The preset used to be repo-only, so the docs' samples did not compile after `shadcn add`. `createBlockcnEditor` no longer adds tables by itself: pass `table()` in `addons`. `preset: "core"` is still accepted and changes nothing unless you also pass `table`.
- The registry moved to `https://blockcn.dev/r`. Every `registryDependencies` URL points there; the landing site (`blockcn.dev`) proxies `/r/*` to the playground deployment (`playground.blockcn.dev`), which builds the registry. The docs are at `https://docs.blockcn.dev`, and `blockcn.dev/docs` redirects there. Installs from the old `blockycn.vercel.app` URLs keep working while that deployment exists.
- blockcn is MIT licensed (`LICENSE`).
- Tables work like Notion's. Hovering a cell shows a grip on its row's start edge and its column's top edge. Click a grip for its menu: Color (text and background), Insert above/below or left/right, Duplicate, Clear contents, and Delete; the first row's menu toggles the header row and the first column's toggles the header column. Drag a grip to reorder; the drop line shows where it lands, and the move is its own undo step. Alt+F10 in a cell focuses the row grip, Tab switches to the column grip, Enter opens the menu, and Arrow keys move the line. On a touch screen the caret's grips stay visible. Cells are tighter (14px text), header cells are medium weight, and a header cell can take a background colour. The default `table()` add-on no longer shows the floating table toolbar, so merge, split, and sort are not in the default UI; `TableToolbar` is still exported. Cells store `textColor` next to `backgroundColor`, and HTML export writes both.
- The text colour and highlight pickers show the palette only; the custom colour input is gone.
- Typing is lighter. On the demo document, script time per keystroke dropped by about 40% and the slowest keystrokes by about half (production build, 4× CPU throttle). The formatting toolbar mounts its controls only while there is a selection, so a caret no longer runs a dozen state checks per key. The outline rebuilds when typing pauses, not on every keystroke, and never reads layout inside an editor update. The stats footer repaints at most four times a second (`useDocumentStats(editor, { throttleMs })`; the hook's default is unchanged). A callout's icon and colour menus no longer re-render while you type in it. The closed history panel no longer follows the document. Footnote numbering skips changes that cannot add or remove a footnote, and suggestions are found once per document instead of twice.
- HTML and PDF export, which copy the editor as it is painted, now cover the whole document. Math, video, embeds, and drawings below the fold used to come out blank: they are painted now (math through KaTeX). Editing controls are left out: no copy or language picker on code, no callout colour dot, no gallery or table handles, no drag handles; buttons that carry content (a callout's emoji, a page link) become plain text, filled-in fields become their text, and to-do boxes are disabled. Toggles keep their state and still open and close in the file (printing opens them all). A whiteboard is always exported as its drawing, without Excalidraw's toolbars. A YouTube video is its thumbnail linking to the video, since YouTube does not play embeds on a page opened from disk. The file keeps only the CSS that applies to it and carries the fonts the editor loaded, so it looks the same when opened from disk (the demo document went from 412 KB with a broken font to about 340 KB with its fonts and pictures inside).
- Word export no longer drops media: gallery pictures are embedded, video, audio, files, bookmarks, embeds, and page links are hyperlinks, and page mentions keep their title. WebP, SVG, and other pictures Word cannot hold are redrawn as PNG, relative picture paths resolve against the page, and pictures keep their proportions instead of 480×320. Palette text colours and highlight colours carry over, callouts are one shaded box with the emoji first, and table cells keep their background.
- Markdown export writes a toggle's title as `<summary>`, columns as a `<table data-columns>` that viewers show side by side, subscript and superscript as `<sub>`/`<sup>`, and an embed as a visible link. Markdown import reads toggles, columns, aligned blocks, `$…$` and `$$…$$` math, and embeds back as themselves, so a Markdown round trip keeps them (a callout without a type is still a quote).
- HTML import keeps any element this editor's schema parses (a toggle, columns, math, a callout, a footnote, an embed) instead of marking it unsupported, reads a list of checkbox items as a to-do list, and pastes `<details>` (from Notion, GitHub, and others) as a toggle. This editor's HTML export imports back with its callouts, to-do lists, toggles, columns, math, and footnotes; galleries, video, and audio still come back as unsupported blocks.
- Columns work like Notion's. Drag a block by its handle to the end edge of another block (or just inside its start edge) and a vertical line shows; dropping there puts the two side by side. Next to a block that is already in a column, the drop adds a column beside it and evens the widths out. Dragging a column's last block away removes that column, Backspace in an empty column removes it too, and a row left with one column becomes plain blocks again. Each of these is one undo step. A row can have up to five columns, and the slash menu offers 2 to 5. The hover border and the "…" add/remove menu are gone; the divider shows only while the gap is hovered or dragged. `addColumn` and `removeLastColumn` are still exported.

### Added

- A starter add-on in `templates/addon` (a banner node, a slash item, a toolbar button, a serializer, a test, and a registry entry) and a [Publishing an add-on](/docs/publishing) page. [Registry](/docs/registry) lists every first-party item and its install command, generated from `editor/registry.json`.
- `mountBlockcnEditor(element)` mounts the core editor with a DOM toolbar and slash menu and does not use React. `createEditorExtensions()` builds the schema only: the slash menu is a DOM list unless you pass `slashRender`, and code, callout, and toggle use their HTML unless you pass `blockViews`. `createBlockcnEditor` and `useEditor` still pass the React slash menu and the React views. A Vue wrapper in `examples/vue` is not shipped. Replacing or inserting an import is its own undo step even when it follows another edit in the same moment. See [Basic editor](/docs/basic).
- Ask AI can finish a sentence as ghost text (`ai({ autocomplete: true })`, off unless set): it appears after a pause, Tab inserts it, and Escape dismisses it. Typing cancels the request. **Continue writing** was already in the panel. **Summarize document** writes a summary into a new block. **Fix spelling & grammar** previews the change as a word diff. With comments installed, **Suggest a reply** fills the reply box and does not post until you send it. A read-only or locked editor does not ask. See [Ask AI](/docs/ai).
- Clicking another person's avatar scrolls to their caret and follows it until you type or press Escape. An avatar fades after five minutes without a caret move. The bar can show who is editing which block. `useSyncStatus` reports connecting, connected, offline, saving, or saved, with the number of updates still waiting. `useCollaboration({ offline: true })` stores the room in IndexedDB and merges those edits when the connection returns. See [Collaboration](/docs/collaboration).
- A callout has a type: info, warning, success, danger, note, or custom. Choosing a preset sets an icon and a colour from the existing highlight tokens. Those controls show while the caret is in the callout. Markdown export writes a GitHub admonition (`> [!WARNING]`), and pasting one turns it back into a callout. HTML adds `class="callout-warning"` and `data-type`. A callout with no type stays the emoji quote. See [Blocks and export](/docs/blocks).
- An image can be rotated and cropped without changing its source. The crop is a percentage rectangle, drawn with `clip-path`, and the rotation is a CSS transform, including in the HTML export. The caption was already a figcaption. Gallery is a grid of images with reorder (one undo step) and a lightbox. A `blob:` source shows in the editor and is omitted from export. `pasteImagesAs` is `"upload"` (the current placeholder path), `"dataUrl"`, or `"objectUrl"`. A data URL over 1 MB is skipped. See [Blocks and export](/docs/blocks).
- The slash menu ranks matches inside each category: an exact field, then a word start, then a substring, then a subsequence of at least two characters. Ties stay in the original order. An empty query shows Recently used (up to five, in `localStorage`). `recent: false` on the slash command hides that group. An item can set `aliases` (searched, not shown) and `shortcut` (a markdown hint, not searched). See [Blocks and export](/docs/blocks).
- Tables can be sorted by the current column, and rows and columns can be moved from the toolbar or by dragging a handle. A "+" on the table adds a row or a column. The header row stays put while the table scrolls. Column widths are stored on the cells and included in the HTML export. In a right-to-left document, dragging a column's inline end resizes that column. See [Blocks and export](/docs/blocks).
- A code block can store a filename, line numbers, wrapped lines, and highlighted lines (`2, 4-6`). Tab and Shift-Tab indent the code. Escape, then Tab, leaves the block. HTML keeps the filename and the highlighted lines, and Markdown writes a fence with `title="x.ts"` and `{2,4-6}`. See [Blocks and export](/docs/blocks).
- Page links (`pages` registry item). `pages({ fetchPages, createPage, onNavigate })` adds an inline page mention and a page link block. Type `[[` or use the slash menu. The list shows titles from `fetchPages`. A title that is not already a page can be created when `createPage` is set. The app owns the page tree and where a click goes. The title and icon are stored on the node, so a static render still shows them, and they refresh once when the editor loads. A page the search does not return is marked missing and keeps its last title. A failed search leaves the cache. See [Blocks and export](/docs/blocks).
- On a touch screen, a long press on the block handle drags that block. The drop line follows the pointer, the page scrolls near the edges, and the drop is one undo step. A multi-block selection moves together. Moving a finger before the long press scrolls instead of dragging. A read-only or locked editor does not drag.
- Pasting a lone URL opens a menu: **Link**, **Mention** (a chip with a favicon and title), **Bookmark** (a card), and **Embed** when that host is on `media({ embedAllowlist })`. `linkPreview({ fetchMetadata })` is the app's metadata fetch. The example server adds `GET /api/unfurl`, which allows only http(s), refuses private, loopback, link-local, and metadata addresses (including after a redirect), and limits size, time, and content type. A read, write, or upload token is required unless anonymous access is on. Successes are cached. See [Blocks and export](/docs/blocks).
- Footnotes add-on (`footnotes` registry item). A reference is numbered in document order, and the note sits at the end of the document. Insert it from the slash menu or with Mod-Alt-N (`Mod-Alt-F` stays find and replace). Clicking the number jumps to the note, and the note's number jumps back. Deleting a reference deletes its note, and undo restores both. HTML uses anchors, Markdown uses `[^1]`, and Word writes a real footnote. See [Blocks and export](/docs/blocks).
- The file menu shows an import report before it changes the document. **Import…** accepts Markdown, HTML, and Word. **Paste** reads HTML from the clipboard, or plain text as Markdown. The report counts top-level blocks, unsupported blocks that were kept, and images whose source is a data URL, a blob URL, or an http(s) URL. **Replace document** and **Insert at cursor** are each one undo step. When the media add-on can upload, those images go through it first; a failed fetch or upload keeps the original source. See [Blocks and export](/docs/blocks).
- The `:` list and the callout emoji grid group the Unicode set, remember a skin tone and recently used emoji in `localStorage` (a storage failure is ignored), and search `keywords` when a set has them. Left and right arrow keys change the tone in the `:` list. The callout grid has a tone row and category tabs. `emoji({ data, recent })` replaces the set for one editor. A joined emoji, such as a health worker, does not take a skin tone. The built-in set has no keyword list. See [Blocks and export](/docs/blocks).
- The file menu exports Word and prints a PDF, and imports a `.docx`. Word and the importer load the first time you use them (`docx` 9.15.3, `mammoth` 1.13.0), so the editor's first load does not include them. Headings use Word's Heading styles. Nested lists keep their level. Tables, code, callouts, and PNG, JPEG, GIF, and BMP images are embedded. Math is one Office Math run of the LaTeX source. Columns are written in order. PDF is the browser print dialog on the exported HTML (page breaks, no editor chrome), not a PDF library. A Word part the schema does not know becomes an unsupported block. A node can set `docx` on its serializer; that function should import `docx` itself. See [Blocks and export](/docs/blocks).
- Word and character counts are part of the core editor. `useDocumentStats(editor)` returns words, characters, characters without spaces, blocks, and a reading time (200 words a minute, rounded up). A selection adds counts for the selected text. `Editor.Stats` is an optional footer. `core.documentStats: { limit: { characters } }` or `{ words }` refuses typing and paste past that limit and reports how many are left. Han, Hiragana, Katakana, and Hangul each count as one word. Atoms such as images count as a block and their internal text does not count. `core.documentStats: false` removes it. See [Basic editor](/docs/basic).
- Find and replace is part of the core editor. Mod-F opens find. Mod-Alt-F or Mod-H opens replace. The panel can match case, whole words, or a regular expression, highlights matches, and shows the count. Enter and Shift+Enter move between matches. Escape closes the panel and restores the caret. Replace all is one undo step. A read-only or locked editor can search but not replace. Search includes code, callouts, table cells, columns, and collapsed toggles, and opens a collapsed toggle without changing the document. `core.findReplace: false` removes it. The shortcuts are in the configurable shortcut map. See [Basic editor](/docs/basic).
- Suggestions add-on (`suggestions` registry item). `suggestions({ getCurrentUser })` adds a mode toggle: editing, suggesting, or viewing. In suggesting mode, inserted text is marked and deleted text stays struck through until it is accepted or rejected. Replacing a selection is one suggestion. Inserting or deleting a top-level block, and Turn into, are stored on the block. Bold, italic, and other mark-only changes, Enter and block joins, table structure, and dragging a block still apply immediately. Accept and reject are one undo step. Cards list every suggestion; the comments sidebar shows them when both add-ons are installed. Each author has a colour. See [Suggestions](/docs/suggestions).
- Version history add-on (`versions` registry item). `versions({ storage, getCurrentUser, intervalMs, maxVersions })` snapshots a local document as JSON and a collaborative document as a Yjs snapshot (`Y.snapshot` / `Y.encodeSnapshot`). Pass `gc: false` to `useCollaboration` so deleted text is still there to restore; the document then keeps every edit in memory. On a timer, the lowest editable client in the room saves. `HistoryPanel` lists versions (time, authors, optional name), previews one read-only, highlights insertions and deletions, and restores one in a single undo step. The example server stores them as files next to the room (`GET/PUT/DELETE /api/versions/:room`, `POST …/restore`): a read token can list and preview, a write token can save, delete, and restore. Set `COLLAB_GC=off` or a snapshot cannot be restored after the room is saved and loaded again. See [Version history](/docs/versions).
- Comments add-on (`comments` registry item). Select text and press **Add comment** in the formatting toolbar, or Mod+Alt+M, to start a thread. People can reply, edit or delete their own comments, resolve and reopen threads, and `@`-mention people from the mentions add-on. `CommentsLayer` shows the composer and the open thread, and `CommentsSidebar` lists every thread, also for read-only viewers. With collaboration, threads live in a `Y.Map` on the room's document. Otherwise they live in memory, or in your own store via `createMemoryCommentStore({ onChange })` or a custom `CommentStore`. Export drops comments, or lists them as footnotes with `exportAs: "footnotes"`. See [Comments](/docs/comments).
- The formatting toolbar has a `comment` item, last in the default row. It only appears when the comments add-on is installed.
- `defineAddon({ prepareExport })` rewrites the document before HTML, Markdown, or a custom export format serializes it. `ExportDocPreparer` is exported.
- A mention takes a stable color from the person's id. The same person is the same color in the document, the @ list, and exported HTML, which inlines that light swatch so the file does not need the editor's CSS. `mentionColor` is exported.
- A React node view that throws renders “This block failed to render”, with Retry and Copy JSON, and calls `onBlockError(error, node)`. The rest of the editor keeps working and `getJSON()` still contains the node. `BlockErrorHandler` is exported. See [Content](/docs/content).
- Embed iframes no longer combine `allow-scripts` with `allow-same-origin`. PDF previews cannot run script. File, link, and text links use `rel="noopener noreferrer"`. A saved whiteboard drops SVG and `javascript:` image data. The example server deletes an upload whose first bytes are SVG, HTML, or XML. [Security](/docs/security) has a Content-Security-Policy for an app that embeds the editor.
- Moving, deleting, and turning a block into another type is announced in a polite live region. The block menu is named Block menu, mention and emoji lists are named, a toggle's button controls its body, and a to-do checkbox is named with Done or Not done plus the item text. Upload progress is announced at each quarter. A manual screen-reader script is in `docs/internal/screen-reader.md`.
- The demo build loads one KaTeX chunk. Mermaid (via the whiteboard) was importing KaTeX 0.16.47 beside the math add-on's 0.19.0, about 77 KB gzip each. `resolve.dedupe` points both at 0.19.0. See [Installation](/docs/installation).
- Images, video, PDF previews, embeds, Excalidraw, and math stay a sized placeholder until they scroll into view. After the first view they stay mounted. Chromium drops a view that has scrolled away once `performance.memory` reaches 90% of the heap limit. Firefox and Safari keep it mounted, because they do not report the heap. JSON export still includes blocks that have not mounted.
- Performance tests compare keystroke, paste, load, and select-all delete ratios against `editor/src/editor-core/perf-baseline.json` and fail when a ratio is more than 75% above that baseline. Keystrokes at 3k and 10k blocks also fail above 2× StarterKit. Refresh the file with `UPDATE_PERF_BASELINE=1` (see CONTRIBUTING).
- Property tests generate random edit sequences (typing, split, join, multi-block delete, move, duplicate, Turn into, columns, undo, and redo). Each document passes the schema check, undo returns the original, redo returns the final document, `getJSON` then `setContent` stays stable, and two Y.Docs converge.
- Pasted HTML is normalized before the schema parses it. Fixtures in `editor/src/test/fixtures/paste/` cover Google Docs, Word desktop, Word for the web, Notion, Confluence, GitHub rendered markdown, a GitHub code blob, Slack, Apple Notes, and a web page with a table. Headings, nested lists, tables, links, code, and images are kept. A Word `cid:` image becomes an image placeholder with no src. Text colour, fonts, Notion toggles, and Confluence macros are still dropped.
- Playwright screenshot tests cover the starter document in light, dark, right-to-left, and a 360px width, plus each block type and the formatting toolbar, slash menu, side menu, and table toolbar open. Baselines are Linux Chromium only. Animations are off, the caret is hidden, fonts are loaded, and `Date.now` is fixed to 15 January 2026. Update them on Linux with `pnpm exec playwright test e2e/visual.spec.ts --update-snapshots` from `editor/` (see CONTRIBUTING).
- End-to-end tests are split by area under `editor/e2e` (drag, paste, uploads, collaboration, mobile, RTL, keyboard, editing, and AI). Coverage includes a desktop drag, touch Move up and Move down, upload success, a 507 failure, and Retry, two-browser collaboration (typing, remote carets, and uploads), a 360px viewport with no horizontal scroll, RTL, and keyboard-only use of the slash menu, formatting toolbar, and side menu. The suite should finish within 4 minutes on one worker. Reduced Docs, Word, and Notion HTML stands in for clipboard paste until real captures are collected.
- [Comparison](/docs/comparison) (15 October 2026) sets blockcn next to BlockNote, Novel, Plate, Lexical, and Tiptap's Notion-like template: install model, license, styling, collaboration, AI, accessibility, RTL, i18n, and bundle size. Our sizes are measured in this repo. Other sizes and prices cite the page they came from. Anything a page did not say is marked not confirmed. This repo does not state a license.
- [Public API](/docs/public-api) lists all 114 exports of `editor/src/index.ts`, grouped by registry item. Each export has a TSDoc summary and a `@category`. `pnpm --dir editor typecheck` runs `scripts/check-public-docs.mjs`, which fails if a summary or category is missing or the page is stale.
- Recipe pages under [Recipes](/docs/recipes/custom-block) cover a custom block, a toolbar button, removing core blocks, autosave, auth tokens, a custom AI transport, mentions, an export serializer, theming, and the block API. Each sample in `examples/recipes` is typechecked by `pnpm --dir docs typecheck`, which also fails if the page's code block drifts from the file.
- The demo has a top bar for add-ons, right-to-left, a German sample, read-only, and theme. **Collaborate** opens `?room=` on the example server and seeds that room from the document you were editing. The local demo is kept in `localStorage` per document. Deploy steps for a static host plus the WebSocket server are in [Demo](/docs/demo). Nothing was deployed.
- Saved documents can be rendered on the server. [Server rendering](/docs/ssr) covers a client-only Next.js editor (`next/dynamic`, `ssr: false`), `renderDocument` with add-on serializers, swapping that HTML for a read-only editor, streaming, and caching. `examples/ssr` is typechecked with the editor. Inline math exports as `<code>`.
- Supported stacks are documented in [Supported stack](/docs/support): React 18.3 and 19, Next.js App Router and Pages Router, Vite, the React Router app `shadcn init -t react-router` creates (8.4, not 7), Tiptap 3.29.0 (3.29.2 for color, highlight, text-align, and text-style), and Node 22. CI installs the editor into each app.
- KaTeX loads with `import("katex")` from the math node, so a registry install splits it without a Vite alias. CI runs `scripts/check-registry-install.mjs`: fresh Vite (radix-nova and base-nova) and Next apps, `shadcn add` of every item, then typecheck, build, and a Chromium render. A math-only add on top of editor-shell typechecks on its own. Installed Vite main chunks are 390.12 KB gzip (the check fails above 392). See [Installation](/docs/installation) for the `node` types entry and the Tiptap pin.

### Registry items

`shadcn build` stamps the version below into each copied file (`// blockcn editor-core@0.1.0`). See [Updating](/docs/updating).

- editor-ui 0.1.0: Radix shadcn primitives the editor imports (button, popover, dropdown, tooltip, command).
- editor-core 0.1.0: schema, commands, slash menu, i18n, and the block API for the core blocks.
- editor-shell 0.1.0: `Editor`, the side menu, the formatting toolbar, and the outline.
- media-blocks 0.1.0: image, video, audio, file, and link blocks, plus upload, paste, and drop.
- excalidraw-block 0.1.0: whiteboard block with scene persistence and theme sync.
- table-toolbar 0.1.0: table extension and the floating row/column toolbar.
- export-menu 0.1.0: HTML and Markdown export UI and the serializer.
- ai-menu 0.1.0: Ask AI panel, streaming client, and slash entry.
- collaboration 0.1.0: Yjs sync, remote carets, and the presence bar.
- math 0.1.0: KaTeX block and inline math, loaded when the node renders.
- columns 0.1.0: 2–4 column layout with drag-to-resize.
- mentions 0.1.0: `@` mentions and the `:` emoji list.
- toc 0.1.0: table-of-contents block fed by the same headings as the outline.
- comments 0.1.0: comment threads anchored to text, the composer and thread popover, and the sidebar.
- versions 0.1.0: document snapshots, the history panel, and the example server's `/api/versions` store.
- editor-core 0.1.1: version-history strings in the message catalog.
- suggestions 0.1.0: suggesting mode, insertion and deletion marks, and accept or reject.
- editor-core 0.1.2: suggestion-mode strings in the message catalog.
- editor-core 0.1.3: find and replace, and its strings in the message catalog.
- editor-shell 0.1.1: the find panel inside `Editor.Frame`.
- editor-core 0.1.4: word and character counts, and their strings in the message catalog.
- editor-shell 0.1.2: the optional `Editor.Stats` footer.
- editor-core 0.1.5: Word and PDF strings in the message catalog, and an optional `docx` serializer on each node.
- export-menu 0.1.1: Word export, PDF via print, and Word import.
- editor-core 0.1.6: import report strings, and emoji category, skin-tone, and recent strings.
- export-menu 0.1.2: an import report before a file or a paste is applied.
- media-blocks 0.1.1: `UploadManager.upload` stores a file and returns its URL.
- mentions 0.1.1: categories, skin tones, and recent emoji in the `:` list.
- editor-core 0.1.7: link-preview and footnote strings in the message catalog.
- editor-core 0.1.8: page-link strings, and a long-press drag controller for the touch handle.
- editor-shell 0.1.3: long-press dragging on the touch block handle.
- editor-core 0.1.13: no React. A DOM slash menu, and schema-only code, callout, and toggle blocks.
- editor-shell 0.1.6: the React slash menu, React node views, and the editor context.
- editor-core 0.1.14: table grip and menu strings, no custom-colour strings, no formatting toolbar on a whole-row or whole-column selection, the 5-column slash strings, Markdown `<details>`, columns, and aligned blocks read back as themselves, `<details>` HTML as a toggle, subscript and superscript in Markdown, and an optional `paint` on a node serializer.
- editor-shell 0.1.7: the text and highlight pickers offer the palette only; the code-block toolbar and the callout colour dot are left out of exports; less work per keystroke in the formatting toolbar, outline, stats footer, and callouts; `useDocumentStats(editor, { throttleMs })`.
- table-toolbar 0.1.2: row and column grips with a Notion-style menu and drag to reorder, cell text and background colours, and `TableHandleMenu`, which no longer depends on mounting after the editor view.
- export-menu 0.1.6: cell text and background colours in the HTML export; a cleaner visual HTML and PDF export (blocks below the fold painted, no editing controls, only the CSS in use, fonts inside the file); a fuller Word export (media, galleries, page mentions, colours, callout boxes, WebP and SVG pictures, true image proportions); HTML import that keeps this editor's own blocks and to-do lists; and `snapshotEditor.ts`, which the item did not ship before.
- columns 0.1.1: side drops that make or extend columns, removal of an emptied column, up to five columns, no hover border or menu, and Markdown and HTML exports that import back as columns.
- math 0.1.1: `$…$` and `$$…$$` Markdown import, KaTeX in the visual HTML export below the fold, and HTML that imports back as math.
- media-blocks 0.1.3: an embed exports as a link inside its own markup, so Markdown viewers show it and import reads it back; gallery controls are left out of exports.
- footnotes 0.1.1: HTML export that imports back as references and notes, and numbering that only re-checks the document when a change adds or removes a footnote.
- versions 0.1.1: the closed history panel no longer re-renders on every keystroke.
- suggestions 0.1.1: the suggestion list and decorations share one walk of each document.
- pages 0.1.1: an emoji page icon exports as text, not a broken image.
- excalidraw-block 0.1.1: the visual HTML and PDF export show a whiteboard as its drawing.
- editor-vanilla 0.1.0: `mountBlockcnEditor` for a page that does not use React.
- editor-core 0.1.12: autocomplete hint, summarize-document, and comment-reply suggestion strings, and a word diff for grammar previews.
- ai-menu 0.1.1: ghost-text autocomplete, summarize document, a grammar diff preview, and suggested comment replies.
- comments 0.1.2: Suggest a reply on an open thread when Ask AI is installed.
- editor-core 0.1.11: presence and sync-status strings.
- collaboration 0.1.2: follow mode, idle avatars, an editing indicator, `useSyncStatus`, and optional IndexedDB persistence.
- editor-core 0.1.10: callout types and admonition paste, slash ranking, recents, aliases, and shortcut hints, image crop and rotation CSS, and their strings.
- editor-shell 0.1.5: callout type colours.
- media-blocks 0.1.2: image crop and rotation, the gallery block, and `pasteImagesAs`.
- export-menu 0.1.5: a callout type class on the exported aside.
- editor-core 0.1.9: code-block filename, line numbers, wrapping, and highlighted lines, and their strings.
- editor-shell 0.1.4: sticky table headers, table drag handles, and code-block line numbers.
- table-toolbar 0.1.1: sort, reorder, and add-row or add-column controls.
- export-menu 0.1.4: column widths, and a code block's filename and highlighted lines.
- pages 0.1.0: page mentions, page link blocks, and `[[` search.
- export-menu 0.1.3: bookmark and mention HTML, and Word footnotes for a footnote reference.
- link-preview 0.1.0: a paste menu for a lone URL, plus mention and bookmark blocks.
- footnotes 0.1.0: numbered references, notes at the end of the document, and export.
- comments 0.1.1: the comments sidebar also lists suggestion cards when that add-on is installed.
- collaboration 0.1.1: `useCollaboration({ gc: false })` creates the Y.Doc with garbage collection off, which version history needs before the provider connects.
- editor-shell 0.1.8: `preset.tsx` (`createBlockcnEditor`, `defineAddon`, `emoji()`), now part of the registry.
- table-toolbar 0.1.3: `tableAddon.ts` (`table()`).
- media-blocks 0.1.4: `mediaAddon.ts` (`media()`).
- excalidraw-block 0.1.2: `excalidrawAddon.ts` (`excalidraw()`).
- ai-menu 0.1.2: `ai/aiAddon.ts` (`ai()`).
- columns 0.1.2: `addons/columnsAddon.ts` (`columns()`).
- math 0.1.2: `addons/mathAddon.ts` (`math()`).
- mentions 0.1.2: `addons/mentionsAddon.ts` (`mentions()`).
- toc 0.1.1: `addons/tocAddon.ts` (`toc()`).
- comments 0.1.3: `comments/commentsAddon.ts` (`comments()`).
- versions 0.1.2: `versions/versionsAddon.ts` (`versions()`).
- suggestions 0.1.2: `suggestions/suggestionsAddon.ts` (`suggestions()`).
- link-preview 0.1.1: `linkPreview/linkPreviewAddon.ts` (`linkPreview()`).
- footnotes 0.1.2: `footnotes/footnotesAddon.ts` (`footnotes()`).
- pages 0.1.2: `pages/pagesAddon.ts` (`pages()`).
- editor-ui 0.1.1: installs only under `components/editor/ui`; it no longer writes your `components/ui` files. `TooltipTrigger` and `DropdownMenuTrigger` also accept Base UI's `render` prop.
- editor-ui 0.2.0: ships `components/editor/kit.tsx`, in a Radix, a Base UI, and a React Aria version (the only per-library code), and `components/editor/EditorList.tsx`. It lists shadcn's `utils`, `button`, `dialog`, `dropdown-menu`, `input`, `popover`, `scroll-area`, `separator`, `tabs`, `textarea`, `toggle`, and `tooltip` as registry dependencies, so `shadcn add` installs the ones your project is missing, in your style, and keeps the ones you have. It no longer needs `command`, `input-group`, or `cmdk`.
- editor-shell 0.2.0, media-blocks 0.2.0, table-toolbar 0.2.0, export-menu 0.2.0, ai-menu 0.2.0, comments 0.2.0, versions 0.2.0: render through `kit.tsx` instead of `components/editor/ui/*`. The slash menu and the Ask AI list are a listbox written in the editor (`EditorList`) instead of cmdk; the Ask AI filter matches every typed word, in the list's order. The callout icon picker is a popover rather than a menu. The color, highlight, turn-into, and media background popovers close themselves after a pick instead of relying on Radix closing on focus-out.
- editor-core 0.1.15: color, highlight, text-align, and text-style move from 3.29.2 to 3.29.0, and the item pins every Tiptap package it pulls in at 3.29.0, including StarterKit's packages.
- editor-shell 0.1.9: lists the drag handle's peers (`@tiptap/y-tiptap`, `yjs`, `y-protocols`, `@tiptap/extension-collaboration`, `@tiptap/extension-node-range`) and `@tiptap/extension-floating-menu`, so an install without the collaboration item builds.
- editor-vanilla 0.1.1: lists `@tiptap/pm`.
- media-blocks 0.1.5, excalidraw-block 0.1.3, table-toolbar 0.1.4, ai-menu 0.1.3, collaboration 0.1.3, math 0.1.3, columns 0.1.3, mentions 0.1.3, toc 0.1.2, comments 0.1.4, suggestions 0.1.3, link-preview 0.1.2, footnotes 0.1.3, pages 0.1.3: list the Tiptap packages they pull in (`@tiptap/pm`, and the bubble and floating menus `@tiptap/react` installs) at 3.29.0.
- versions 0.1.4: lists `yjs`, `@tiptap/y-tiptap`, and `y-protocols`, which its Yjs snapshot code imports, so it builds without the collaboration item.
- columns 0.1.4: a layout repair that fixes nested columns no longer throws, and every columns block changed in one edit is repaired.
- mentions 0.1.4: with an async `fetchMentions`, Enter waits for the new query's results instead of inserting the previous query's person.
- suggestions 0.1.4: rejecting a paste rejoins only its own two halves (hidden `split` tags on both); block link ids are never changed.
- link-preview 0.1.3: metadata requests time out after 5 s, nothing is inserted into a destroyed editor, and the link lands where the URL was pasted even after edits while the menu is open.
- Keyboard shortcuts are configurable. `createEditorExtensions` and `createBlockcnEditor` take `shortcuts`, a partial map of command id to a key, a list of keys, or `false`. `DEFAULT_SHORTCUTS` is the full default map, and `formatShortcut` renders `Mod` as ⌘ or Ctrl for tooltips and a help dialog. Bold, italic, and underline tooltips follow the map; StarterKit still handles those three keys.
- Registry modules no longer read `import.meta.env`. Dev-only warnings use `process.env.NODE_ENV`, and the registry test fails if a shipped file references `import.meta.env` or `src/demo`.
- Text alignment applies to headings, paragraphs, quotes, callouts, list items, and task items when those blocks are in the schema. `core.textAlign.types` still overrides the list. HTML export writes `text-align`, using `start` when a block is unaligned. Markdown keeps the plain syntax for an unaligned block and wraps an explicit alignment in a `text-align` style. Align buttons stay disabled when the selection is in a block that cannot be aligned.
- The editor theme is a set of `--blockcn-*` variables (surfaces, borders, selection, the drop cursor, the block handle, collaboration caret labels, callout colours, and the code theme), each falling back to a shadcn token or a built-in colour. `Editor`, `Editor.Frame`, and `Editor.Content` take `className` and `classNames`. Major parts expose `data-blockcn-root`, `data-blockcn-frame`, `data-blockcn-content`, `data-blockcn-chrome`, and `data-blockcn-outline`. See [Theming](/docs/theming).
- `createEditorExtensions` and `createBlockcnEditor` take block lifecycle hooks: `onBlockInsert`, `onBlockDelete`, `onBlockMove`, `onPaste` (return `false` to cancel), `transformPastedContent`, `onDrop` (return `false` to cancel), and `onSlashSelect` (return `false` to cancel). Block events come from a top-level diff and skip y-sync transactions unless `includeRemote` is set. Steps marked as not an edit are always skipped. Undo does not emit the original insert again.
- Typing `# ` through the configured heading levels, `- ` or `* `, `1. `, `> `, `[] ` or `[x] `, `---`, and three backticks plus a language converts that block. With math installed, `$$ ` starts a math block and `$E=mc^2$` starts inline math. One undo puts the typed text back. A block that is turned off has no rule. Callouts and toggles have no typing shortcut.
- A block drag can move the block under the pointer, including one inside a column, toggle, or callout. Nested columns, a column outside its columns block, a drop into a list item, and a drop into or out of a table cell are ignored. A list item can still move within its list. Each accepted move is one undo step.
- The block menu has Move up and Move down. A multi-block selection moves in one undo step. A block inside a toggle or column moves only among its siblings in that container. The items show the configured shortcut and are disabled at the edge.
- Typing `:` and the callout emoji grid search the Unicode emoji set. The set loads on first use. The previous 16 emoji stay available until it arrives. See [Blocks and export](/docs/blocks).
- `editor.blocks` reads and edits the document by block id: `document`, `getBlock`, `insertBlocks`, `updateBlock`, `removeBlocks`, `moveBlock`, and `replaceBlocks`. Each change is one undo step. `"nested"` inserts inside a toggle or a column. Reading `document` does not assign ids, so `getJSON()` is unchanged until the API writes a block. `Block` is the union of the core block types. See [Block API](/docs/block-api).
- `createEditorExtensions` and `createBlockcnEditor` take `core`. Set a key to `false` to leave that block out, pass options to configure it, or omit it for the default. This covers heading levels (1–6; the default is still 1–4), callout, toggle, code block, task list, quote, divider, color, highlight, text alignment, subscript, superscript, and both lists. A removed block drops its slash item, Turn into entry, side-menu entry, toolbar button, Markdown paste rule, and HTML serializer. Content that uses it loads as an unsupported block and round-trips through `getJSON()`. HTML export writes heading levels 1–6 (a level above 6 is an `h6`).
- `createEditorExtensions` and `createBlockcnEditor` take `starterKit`, deep-merged over the StarterKit defaults. An explicit `core` key wins when both set the same thing. `document` and `codeBlock` stay off (a dev build warns once per key if you try to set them). `history: false` still removes undo.
- The side menu, slash menu, and table toolbar follow the formatting toolbar. Side menu: `items`, `filterItems`, `renderItem`. Slash menu: `filterItems`, `renderItem`, `emptyState`, and `editor.commands.addSlashCategory` / `setSlashMenu` so a category can be added without rebuilding extensions. Table toolbar: named buttons, `items`, `filter`, and `TableToolbar.Button`, still on the roving tabindex.
- The formatting toolbar is composable. `items` sets the order and subset, `filter` drops ids, and `FormattingToolbar.Bold`, `Italic`, `Underline`, `Strike`, `Code`, `Link`, `Color`, `Highlight`, `Align`, `TurnInto`, `AskAI`, `Separator`, and `Button` are the parts. `children` still replaces the row. A custom `Button` joins the roving tabindex. Turn into stays off the default row until `items` includes `"turnInto"`.
- Export serializers and the drawing collector belong to one editor. `defineAddon({ serializers, collectDrawings })` stores them on the add-on. `createBlockcnEditor` puts the merged registry in `editor.storage.blockcnExport` and on the returned kit. `renderDocument(json, { addons })`, `serializeHtmlBody`, and `serializeHtmlDocument` take that map. `buildHtmlPreview`, `exportMarkdown`, and custom export formats use the editor's drawing collector.
- Add-on factories take options: `columns({ min, max, resizable })`, `math({ katexOptions })`, `toc({ levels })`, `ai({ endpoint, transport, actions, systemPrompt })` (`transport` wins over `endpoint`), `excalidraw({ theme })`, and `table({ resizable, cellBackgrounds })`. Defaults are unchanged.
- A one-column or five-column layout is repaired before the content check, so loading it still unwraps or folds the columns instead of rejecting the document.
- Code highlighting no longer throws while undoing a change whose later step sits past the document from before that change, so a multi-block delete can be undone.
- Image blocks take alt text from the image toolbar. `media({ embedAllowlist })` adds an Embed block that iframes a URL only when its host is on the list. A PDF file block previews the file inline. Unsafe URLs are still rejected.
- The table toolbar merges and splits cells, toggles a header row or column, and sets a cell background. The controls are buttons in a toolbar, so they are reachable from the keyboard.
- `renderDocument(json, { addons })` returns HTML with no DOM and no React, so a saved document can be rendered on the server. The editable editor still loads with `ssr: false`.
- `createBlockcnEditor({ addons })` installs each add-on in one piece: extensions, slash category, chrome, and serializer. `defineAddon` and `defineBlockcnNode` are exported. The default preset is the core blocks (lists, code, toggle) plus tables. Media, the whiteboard, Ask AI, columns, and collaboration are opt-in. See [Custom blocks](/docs/custom-blocks).
- Several blocks can be selected at once. Shift+Arrow at a block edge, Shift+click on a handle, or a drag in the gutter highlights them. Ctrl/Cmd+A selects the current block, then every block. Delete, duplicate, move, colour, and Turn into apply to the set in one undo step. Turn into only offers a type that fits every selected block.
- Documents store `attrs.schemaVersion` (`BLOCKCN_SCHEMA_VERSION`). `createEditorExtensions({ migrations, onContentError })` runs migrations on load, before Tiptap's content check. A node the schema does not know is kept as an unsupported block and round-trips through `getJSON()`. Content that is still invalid calls `onContentError({ error, json, disableCollaboration })`.
- Plain-text Markdown pastes are classified. A closed fence, a GFM table, or three different signals still convert. Weaker Markdown (one heading, a short list, `see[docs](url)`) is inserted as text with a **Paste as Markdown** notice; one undo returns to that text. Shell, Python, Dockerfile, YAML, and `.env` comments stay plain. `createEditorExtensions({ markdownPaste: "auto" | "prompt" | "off" })` controls it (`"auto"` by default).
- `useEditor({ onChange(json, editor), onChangeDebounceMs, includeRemote })`: a debounced change callback that skips selection-only transactions and, unless `includeRemote` is set, collaborators' changes.
- `useAutosave(editor, save, { debounceMs, flushOnUnmount, includeRemote })` returns `{ status, lastSavedAt, error, flush }`. It runs one save at a time, folds edits made during a save into one follow-up, and flushes on unmount, `beforeunload` and when the page is hidden.

- **i18n.** `<Editor.Root messages={partial}>` translates or rewords every user-facing string. Partial messages are deep-merged over `defaultMessages` (`editor-core/i18n/messages.ts`). Components read them with `useMessages()`, and code outside React (placeholders, slash and suggestion popups, upload notices) reads `getMessages(editor)`. Without `Editor.Root`, pass `createEditorExtensions({ messages })`. Extension points: `SlashItem.localize`, `SideMenuItem.localize`, `ColorSwatch.id`, `groupAskAIActions(actions, needsSelection, messages)`, and `useAskAI({ failedMessage })`. `validateMediaUrl` results now carry a `code`, and `uploadRejectionReason` returns the refusal as data.

- **RTL.** `<Editor.Root dir="rtl">` (or an inherited page `dir`) lays out the editor right to left: the handle on the right, logical spacing, columns right to left, and popups in the editor's direction. The demo switches with `?dir=rtl`.

- **Touch.** On `(pointer: coarse)` devices, the block handle is always shown beside the block with the caret, with 44px buttons. Slash and suggestion popups, and the bubble toolbars, fit the viewport (`max-width: calc(100vw - 16px)` and floating-ui `size`), and the toolbars scroll sideways on narrow screens. `useCoarsePointer` and `positionPopup` / `popupSize` are exported from their modules.

- **Accessibility.** The formatting toolbar is a keyboard-navigable `role="toolbar"` (Alt+F10 to enter, arrows to move, Escape to leave). Slash and suggestion lists expose `aria-activedescendant` through the editor (a `combobox` while open). Focus returns to the editor when menus close, and all chrome has `:focus-visible` rings. The editable element gets an accessible name from `messages.editor.label`.

- Editor sources import each other with relative paths. The only alias left in registry files is `@/lib/utils`. Landing no longer needs per-file alias mappings, and `scripts/check-editor-imports.mjs` (run in CI) keeps it that way.

- HTML export looks up each block through `registerSerializer`. Columns, media, math, the table of contents, and Excalidraw register their own HTML. A node with no serializer uses the schema's `renderHTML`.
- **Smaller initial bundle.** The demo's main chunk is 344.5 kB gzipped (399.9 kB before this pass, 535.7 kB before the earlier split). `marked` loads the first time Markdown is pasted, imported, or exported. Code highlighting registers plaintext up front and loads every other grammar on first use. The drag handle loads in its own chunk, so Yjs is not in the main chunk. `scripts/check-main-chunk.mjs` fails the build report above 390 kB and runs with `pnpm test`. KaTeX still loads on the first math node (`lib/lazyKatex.ts`). The Ask AI panel loads on first open. The demo loads collaboration only for `?room=`.

- Fixed: the Ask AI preview could re-type the same response forever, never showing Accept, when the reveal overshot the end of the text.
- End-to-end tests (`pnpm e2e` in editor, Playwright) run the demo against the example server, and CI runs them as a separate job.
- Fixed: HTML export had no `dir` and left unaligned blocks to the reader's default, so an RTL document exported as LTR. It now writes `<html dir>` from the editor's direction and an explicit `text-align` on every paragraph and heading (`start` when unaligned); table headers use `start` instead of `left`. `useDirection` re-reads after mount and follows `dir` changes on the page. The example server reports Gemini answers that end with `RECITATION`, `OTHER` or any other non-`STOP` reason as truncated (`geminiFinishError`), instead of as finished.
- Fixed: with the object-URL fallback, undo restoring several blocks that shared one released URL (a duplicated image, say) revived only the first; the others kept a dead `blob:` URL. `revive()` now returns the same fresh URL for each.
- Fixed: Turn into a text type (paragraph, heading, list, quote, code) on a list, quote, callout or toggle that held an image, table or other non-text block deleted that block. Those containers are no longer offered the text types (`canConvertText` checks the contents).
- Fixed (columns): a divider drag commits to the columns' position at release, so an edit elsewhere during the drag no longer writes widths to the wrong node. Layouts from collaborators are repaired by one editable client (the lowest clientID among peers that publish `blockcnRepair.eligible`) in a separate transaction, instead of by every client inside y-sync, where the repair never reached the shared document. A read-only or locked client never repairs. A fragment-only Collaboration config uses `fragment.doc`. Width changes made with `setNodeAttribute` are now checked too. The slash menu hides Columns inside a column, and `insertColumns` refuses there. `SlashItem.isAvailable` and `availableSlashCategories` are new; `useCollaboration`'s extensions pass the provider to `Collaboration` too.
- Fixed: `<Editor.Root>` without `messages` replaced messages configured with `createEditorExtensions({ messages })` by the English defaults. It now only writes messages when the prop is given; otherwise the editor's own messages are used for the React chrome too.
- Fixed: `useAutosave` keeps save state per editor. Swapping editors while a save is in flight no longer leaves the new editor dirty with no timer, and `flush()` saves the current editor's latest content. A failed save on the previous editor doesn't block the next one.
- Fixed: `useAutosave`'s unmount flush (and `onChange`'s) saved nothing when the editor had already been destroyed; it now saves the document as it was at `destroy()`. Undo/redo in a collaborative document (Yjs `UndoManager`) counts as a local change, so it is saved. Re-highlighting after a lazy grammar loads is marked `NOT_AN_EDIT_META` (from `editor-core/changeMeta`) and no longer triggers `onChange` or a save.
- Fixed: duplicating (Mod-D, Duplicate) or copying and pasting an uploading placeholder made a copy that shared its upload; deleting the original then left the upload running and the copy stuck. Copies are now plain empty blocks. `uploadStartedAt` moves forward while an upload makes progress (`UPLOAD_HEARTBEAT_MS`) and on Retry, so collaborators don't treat a long upload as abandoned.
- Fixed: the example server's CORS now exposes `X-Blockcn-Stream`. Before, an app on another origin couldn't read it, so a cut-off Ask AI answer looked finished (with the error trailer as text). The e2e suite covers this against the real server with a stub provider.

### Breaking

#### The footnotes add-on is removed

[How to upgrade](/docs/upgrading#footnotes-removed).

The `footnotes` registry item, `footnotes()` and `FootnoteOptions` are gone, along with the footnote slash item, the Mod-Alt-N shortcut, and Word export of footnotes. If you installed it, delete `src/components/editor/footnotes/` and remove `footnotes()` from your add-ons. Documents that already contain `footnoteReference` or `footnote` nodes still load: those nodes are kept unchanged in `getJSON()`, so saving does not lose them, but the editor does not show their text. The comments add-on's `exportAs: "footnotes"` is unrelated and unchanged.

#### Add-on serializers are per editor

[How to upgrade](/docs/upgrading#serializers).

`defineAddon` no longer takes `serializer()` and no longer registers HTML on import. Pass `serializers: { nodeName: { html } }` (and `collectDrawings` for a drawing add-on). `createBlockcnEditor` installs them on that editor only. `renderDocument(json, { addons })` reads `addon.serializers` instead of calling `addon.serializer()`.

`registerSerializer` and `registerDrawingCollector` still write a shared fallback and warn once in a dev build. They will be removed in the next minor. Columns, media, math, the table of contents, and Excalidraw no longer use them.

Migration:

```ts
const note = defineAddon({
  id: "note",
  extensions: [Note],
  serializers: {
    note: { html: (node) => `<aside>${node.text ?? ""}</aside>` },
  },
});
const kit = createBlockcnEditor({ addons: [note] });
renderDocument(json, { addons: [note] });
```

#### `mentions()` requires `fetchMentions`

[How to upgrade](/docs/upgrading#mentions).

The sample directory (Ada Lovelace, Grace Hopper, Katherine Johnson, Alan Turing) is no longer built in, and `mentionExtensions` no longer suggests those names. `mentions({ fetchMentions })` and `createMentionExtensions({ fetchMentions })` require a function that returns `{ id, label }[]`. Calling `mentions()` without it is a type error. A dev build warns once, `mentions() requires fetchMentions.`, and suggestions stay empty. `renderItem` changes the suggestion label, and `trigger` changes the character that opens the list (`@` by default). `defaultFetchMentions` is not exported. The demo keeps that list in its own app code. The built-in `mentionExtensions` value is that empty list; pass `createMentionExtensions({ fetchMentions })` instead.

Migration: pass your directory in.

```ts
mentions({
  fetchMentions: async (query) => {
    const people = await searchPeople(query);
    return people.map((person) => ({ id: person.id, label: person.name }));
  },
})
```

#### `editor-shell` no longer installs export, media, or the whiteboard

[How to upgrade](/docs/upgrading#editor-shell).

`Editor.Export` is gone. Install `export-menu` and render `<ExportMenu />` inside `Editor` (it reads the editor from context). Install `media-blocks` and `excalidraw-block` on their own. Drawing export registers itself when the Excalidraw addon is loaded.

#### Text alignment is logical by default

[How to upgrade](/docs/upgrading#text-align).

`TextAlign` now has no default alignment (it used to be `left`), so blocks without an alignment follow the reading direction and no longer render `style="text-align: left"`. `start` and `end` are accepted alignments, and the toolbar's buttons are **Align start / center / end** (`messages.toolbar.alignStart/alignEnd`). Existing `left` and `right` values are unchanged. If you matched `text-align: left` in `getHTML()` output, match its absence instead.

#### Example server: `POST /api/upload` requires a token

[How to upgrade](/docs/upgrading#upload-token).

Uploads used to accept any request. A multipart POST is a "simple" request that CORS doesn't block, so any website could upload through a visitor's browser. Every upload now needs `Authorization: Bearer <token>`, either a token with `"permission": "upload"` or a room token with `"permission": "write"`, signed with `COLLAB_SECRET`. Missing or invalid tokens get `401`, and `read` tokens get `403`.

Migration:

- Mint tokens on your backend, the same way as collaboration tokens: `signCollabToken({ permission: "upload", sub }, secret)`. For local testing, run `pnpm collab:token --upload`.
- Send them from the editor with the new `getHeaders` option, which is called before every upload:
  ```ts
  createUploadFile({ endpoint, getHeaders: async () => ({ Authorization: `Bearer ${await getUploadToken()}` }) });
  ```
- For local development only, `UPLOADS_ALLOW_ANONYMOUS=true` accepts token-less uploads whose `Origin` is in `CORS_ORIGINS` (or localhost when that's unset).
- `UPLOAD_DIR` is now capped by `UPLOADS_MAX_TOTAL_MB` (default `1024`). Uploads past the cap get `507`.

#### Example server: room files are named `room-<hex>.bin`

[How to upgrade](/docs/upgrading#room-files).

`FileStorage` stored rooms as `<encodeURIComponent(room)>.bin`. On case-insensitive filesystems (macOS, Windows), `Team` and `team` then shared one file, so a token for one room could read the other. Files are now named after the hex-encoded UTF-8 room name (`room-<hex>.bin`), or, when that name and its temp file would exceed the 255-byte file name limit (room names longer than about 100 characters), `room-h-<sha256>.bin`. An existing `<room>.bin` is still loaded when no new file exists, but only when the case of its name matches exactly, and the next save writes the new name. You can delete the old files once every room has been saved again. SQLite storage is unchanged.

#### Exports and the live editor drop unsafe URLs

[How to upgrade](/docs/upgrading#unsafe-urls).

HTML and Markdown export, and the editor itself (through the new `UrlSafety` core extension), now only keep `http:`, `https:`, `mailto:`, `tel:`, relative URLs, `#anchors` and `data:image/(png|jpeg|gif|webp)` in link hrefs and media/link `src`s. `javascript:`, `vbscript:` and other `data:` URLs are removed, including mixed-case, whitespace-padded and entity-encoded ones. A link with an unsafe href becomes plain text, and a media block with an unsafe src becomes empty. The editor keeps `blob:` srcs unless the document is collaborative. The helper is exported as `safeUrl` from `lib/mediaUrl.ts`.

#### Shared documents: no object-URL uploads, server-side seeding, placeholder ownership

[How to upgrade](/docs/upgrading#shared-documents).

- **Uploads in collaborative documents need `uploadFile`.** Without one, the media extension used to write tab-local `blob:` URLs into the shared document, which broke for every other user. When the Collaboration extension is registered (or `createMediaExtensions({ collaborative: true })`) and there is no `uploadFile`, uploads are refused. Pasting or dropping a file shows the inline notice "Uploads need an upload endpoint in shared documents.", the Upload tab shows the same message, and Embed link still works. As a safety net, `UrlSafety` strips `blob:` srcs whenever Collaboration is active. Migration: pass `uploadFile` (for example `createUploadFile({ endpoint })`) in collaborative editors.
- **Seed new rooms on the server.** `createCollaboration({ seed })` fills a brand-new room once in `onLoadDocument`, from Tiptap JSON, and stores it immediately, so a room nobody edits is not seeded again (with new Yjs ids, doubling the content for clients that kept their document) after it unloads. The example server enables it with `COLLAB_SEED=demo`. The demo no longer calls `useSeedCollaborativeContent`. The hook still exists for setups without a server hook. It now skips read-only and non-editable clients, and records a `seeded` flag in the document's `blockcn` Y.Map, in the same transaction as the content, so an emptied room is not seeded again. Migration: move seeding to the server, and pass `collaboration` (which includes `readOnly`) to the hook if you keep it.
- **Upload placeholders carry their owner.** Media nodes gain the transient attrs `uploaderClientId` (the uploader's Yjs clientID) and `uploadStartedAt`, next to `uploadId` (spread `uploadAttributes` from `mediaUpload.ts` into custom media nodes). Another user's in-progress upload shows "Upload in progress by another user…" and can't be overwritten. It becomes a normal empty block once the uploader leaves (their awareness state disappears) or after `UPLOAD_STALE_MS` (10 minutes). A placeholder whose task no longer exists in this tab (after a reload, or when undo/redo brings it back) shows the empty block too. `MediaEmptyState`'s `uploadId` prop is now `uploadAttrs` (pass `node.attrs`).
- `createMediaExtensions(options)` now forwards every option to `MediaUpload` (it used to forward only `uploadFile`). The new options are `collaborative` and `isUploaderActive`.

#### Toggles open and close locally; columns are 2-4 and edit as single steps

[How to upgrade](/docs/upgrading#toggles-columns).

- **Toggle open state is per-viewer.** Clicking a toggle's chevron used to write the `open` attribute, which created undo steps, was broadcast to collaborators, and was blocked while the editor was locked. The open state now lives in the toggle's view. Clicking creates no transaction, so it adds no undo step, isn't synced, and works while locked. The `open` attribute is now only the default for newly rendered toggles and for exports. `setToggleOpen(open)` still edits it (an undoable change), and the view follows. If you relied on collaborators seeing each other's open/closed state, that no longer happens.
- **Columns schema is `column{2,4}`** (was `column+`). Loaded content outside that range is repaired: a lone column is unwrapped into its blocks, columns past the fourth are merged into the fourth, and widths are rescaled to sum to 100. Note that y-tiptap drops schema-invalid elements from a shared document, so a 1-column or 5+-column layout loaded through collaboration loses that block instead of being repaired.
- **Column editing.** Add and remove column are each one transaction (one undo step) and always produce widths summing to 100. `addColumn` and `removeLastColumn` are exported. Resizing changes only the DOM during the drag and writes once on release: one undo step, and one Yjs update with collaboration. The resize handle is a keyboard-operable `role="separator"` (arrow keys, 5% steps). The toolbar and resize handle are hidden while the editor is read-only or locked. "Turn into → Columns" no longer nests columns.
- **Columns layout fix.** Columns were laid out vertically because the flex container wasn't the columns' parent element. Widths now apply (as `flex: <width> 1 0%` on each column's node view), and the resize handle shows between columns.
- `TurnIntoItem` gains an optional `canApply(editor, block)`. The side menu hides items that return false.

#### Upload failures stay visible; files are checked before upload

[How to upgrade](/docs/upgrading#upload-failures).

- A failed paste or drop upload used to delete its placeholder and only log to the console. The block now stays, with the error, **Retry** and **Remove**. Upload-tab blocks show **Retry** and **Dismiss** as before.
- New `createMediaExtensions` options: `accept` (MIME types, `type/*` or `.ext`), `maxSize` (bytes) and `onUploadError(error, file)`. When `uploadFile` comes from `createUploadFile` (the example server's client), `accept` and `maxSize` default to that server's limits (`DEFAULT_UPLOAD_ACCEPT`, 10 MB); a custom `uploadFile` or the object-URL fallback has no limits unless you pass them (`isServerUploader` tells them apart). Files outside the limits never upload, and each paste or drop reports its refused files in one notice. **Migration:** with `createUploadFile`, if your server accepts other types or larger files (SVG, Office documents, more than 10 MB), pass `accept` / `maxSize`, or `null` to turn a check off. With your own `uploadFile`, pass the limits your backend enforces to get the same early refusals.
- Deleting a placeholder, or undoing its insertion, aborts its upload and drops the task. Redo brings back an empty block, not a stuck spinner.
- Object URLs from the no-`uploadFile` fallback are revoked once no block uses them (deleted block or replaced src), and recreated if undo brings the block back (the last 20 are kept for that). They are still revoked on destroy.
- Pasting files together with plain text now uploads the files when the text is just their names (Finder, Explorer). Text still wins when the clipboard has HTML (Office) or other text.
- Example server: PDFs are served `Content-Disposition: inline` without the CSP `sandbox`, which stopped Chrome from rendering them. Every other upload keeps the sandbox.

#### Ask AI: cut-off responses are no longer shown as finished

[How to upgrade](/docs/upgrading#ask-ai).

- `useAskAI` has a new status, `"truncated"`. When text has arrived and the stream then fails (the model hit its output limit, declined, or the connection dropped), the partial output is kept and `truncation` says why (`"max_tokens"`, `"refusal"` or `"error"`). Before, a failure after the first chunk either looked like a clean finish or became `"error"` with Accept hidden. Code that switches on `status` should handle `"truncated"`.
- The panel labels such responses "Response was cut off — accept anyway?" and shows **Accept anyway** instead of **Accept**.
- Example server: plain-text responses send `X-Blockcn-Stream: v1`, and a failure after streaming starts ends with the trailer `\n\u0000BLOCKCN_ERROR:{"error","reason"}`. SSE ends with `event: error` (with `reason`) and no `[DONE]`. Anthropic `stop_reason` `max_tokens` and `refusal`, Gemini `MAX_TOKENS`/`SAFETY` and OpenAI `length`/`content_filter` are reported as distinct reasons. `plainTextTransport` and `sseTransport` parse these into `AskAITruncatedError`. A custom backend that wants the same behaviour can send the header and trailer (see ai.mdx).
- Example server: `attachAI(app, provider?)` takes an optional provider and returns it, and `describeAI(provider)` now takes it as an argument.
- Example server: `TRUST_PROXY` accepts `true`/`false`, a hop count, or a comma-separated list of IPs/subnets (`loopback`, `linklocal` and `uniquelocal` too). An invalid value stops startup with a clear message. Before, `TRUST_PROXY=true` crashed the server.

#### Editing behaviour changes

[How to upgrade](/docs/upgrading#editing).

- **Markdown paste is stricter.** Plain text converts to Markdown only with at least two Markdown signals (each heading, quote, list item, link, bold, inline code or rule counts, up to two per kind), or a fence or table on its own. So an outline of headings, a two-item list, or a heading plus a link converts; a lone `# line`, `- item` or link stays plain text. Code look-alikes never count: array calls such as `fns[key](x)`, YAML `- key:` items, dunders such as `__init__` (so `__word__` is never read as bold), and `#` comment lines in text that reads as code. Formatted HTML on the clipboard (links, headings, lists, tables, code) is now checked first and pasted as HTML, even when its plain text looks like code. Code (multi-line text from VS Code, or text where most lines read as code) is pasted as a code block, with VS Code's language. **Mod-Shift-V** always pastes plain text. `looksLikeCode` is exported next to `looksLikeMarkdown`.
- **The outline includes nested headings.** `collectOutline` and `documentHasOutlineSource` now include headings inside columns, toggles, callouts and quotes. Table-of-contents blocks and `OutlineNav` share the level preference through `getOutlineLevels` / `subscribeOutlineLevels` (`writeOutlineLevels` notifies both, and other tabs). Top-level TOC entries are no longer outdented by 12px, and the export no longer outdents them by 16px.
- **Turn into** offers only conversions that keep the content (`TurnIntoItem.canApply`): Mention only for a plain text paragraph, Math block only for text blocks, Table of contents only for an empty block, and text types not on atoms, tables or columns. Converting a list to a paragraph or heading converts every item. A quote, callout or toggle becomes a top-level heading (first block) followed by paragraphs. A list or container becomes one code block.
- **Mod-K** with no selection links the word under the caret (or edits the link it's in). On whitespace or an empty line, the key is no longer swallowed.
- Move up/down and duplicate (Mod-Shift-↑/↓, Mod-D) work when an image, math, table of contents or other atom block is node-selected.
- Enter (and arrows) in an `@`-mention, emoji or slash popup with no matches go to the editor, and the popup closes.
- Slash search ignores case and accents in labels, descriptions and keywords (`normalizeSearchText`).
- Markdown export: nested lists indent to the marker's content column (three spaces under `1. `), code blocks containing ``` get a longer fence, and inline code containing backticks gets a longer backtick run. HTML export keeps several paragraphs in one list item as separate `<p>` elements.

#### Collaboration tokens are enforced on open connections

[How to upgrade](/docs/upgrading#collab-tokens).

The server used to check `exp` only when a connection opened. It now closes a document's connection once its token has expired: the client gets a `token-expired` auth failure for that document, while the WebSocket (and other documents sharing it) stays open. `onDisconnect` hooks see close code `4401` (`TOKEN_EXPIRED_CLOSE_CODE`). About a minute before expiry, it asks the client for a fresh token, which calls `useCollaboration`'s `token` function again. Pass `token` as a function if your sessions outlive a token. After a `token-expired` rejection, the client re-authenticates on the same socket with a fresh token, twice at most, before calling `onAuthenticationFailed`. `CollabContext.user` gains `expiresAt`.

The demo strips `?token=` from the address bar with `history.replaceState` and sets `<meta name="referrer" content="no-referrer">`.

#### `useEditor` starts empty, and it is created once

[How to upgrade](/docs/upgrading#use-editor).

`useEditor()` used to load `DEFAULT_EDITOR_CONTENT` and recreate the editor whenever the extensions array changed. It now starts from an empty document, and the editor is created once.

```tsx
import { useEditor, DEFAULT_EDITOR_CONTENT } from "@/components/editor/useEditor";

// Empty page. This is the default, so `content` can be omitted.
const editor = useEditor({ extensions });

// The built-in demo document.
const editor = useEditor({ extensions, content: DEFAULT_EDITOR_CONTENT });
```

Pass your own Tiptap JSON or HTML as `content` to start from a saved document. `content` is read only when the editor is created.

To recreate the editor when something changes, pass that value as the second argument:

```tsx
const editor = useEditor({ extensions, content }, [docId]);
```

In development, changing `extensions` without `deps` logs a warning and leaves the first editor in place.

`createUseEditor(preset)` still layers defaults, then the preset, then the options for that call. `editorProps` and `editorProps.attributes` are merged, so one call can replace `class` without dropping the other attributes.

#### Editor root class is `blockcn-editor`

[How to upgrade](/docs/upgrading#editor-class).

The editor element class was `notion-editor`. It is now `blockcn-editor` (`EDITOR_CLASS_NAME` in `useEditor.ts`). `editor.css` targets the new class.

If you replaced the class with `editorProps.attributes.class`, or if your CSS selected `.notion-editor`, use `.blockcn-editor` (or port those selectors onto your own class). The drop cursor class `notion-dropcursor` and the table class `notion-table` are unchanged.

#### `BlockType` is any string

[How to upgrade](/docs/upgrading#block-type).

`BlockType` was a closed union of the core block ids (`"paragraph" | "heading1" | … | "horizontalRule"`). It is now `string`, so an addon can use its own id.

Use `CoreBlockType` (`keyof typeof BLOCK_TYPE_META`) where you still want the core set. The side menu's Turn into list is a `TurnIntoItem` registry, not this type. An addon registers extra actions with `editor.commands.registerTurnInto`, or by passing `turnInto` to `Editor.SideMenu`.

#### Named colours are CSS variables

[How to upgrade](/docs/upgrading#named-colours).

Text and highlight swatches used to store hex colours (`#ef4444`, `#fef08a`, and the other Tailwind-style values). A named swatch now stores a token:

- text: `var(--blockcn-text-red)` (and gray, brown, orange, yellow, green, blue, purple, pink)
- highlight: `var(--blockcn-highlight-yellow)` (same names)

`editor.css` defines a light and a dark value for each token, so the colour follows the theme. The custom colour input still stores a hex value. HTML export replaces a token with its light-theme hex.

Documents that already stored the old hex values still render as that fixed colour. They do not follow the theme. Re-apply the swatch to store the token.
