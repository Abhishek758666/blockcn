# Architecture & Build Docs — notion-shadcn-editor

A Notion/BlockNote-style block editor built from scratch, with **shadcn/ui**
owning 100% of the visual chrome and **Tiptap** (a wrapper around
ProseMirror) owning the document model and text-editing kernel.

This document explains *why* the project is structured the way it is, walks
through every subsystem, and gives a recipe for extending it (new block
types, new toolbar buttons, etc.). Read `README`-style docs top to bottom;
use this one as a reference while working in the code.

---

## 1. Why this stack

shadcn/ui is a set of Radix-based React components + Tailwind styling. It
has **no concept of a document, a cursor, or a selection** — it cannot be
"the editor" by itself. Something has to own:

- a document schema (what block types exist, what nests inside what)
- cursor/selection state and keyboard/input handling across browsers
- commands that mutate the document (toggle bold, split a block, indent, …)

That something is **ProseMirror**, via **Tiptap** (`@tiptap/core`,
`@tiptap/react`, `@tiptap/starter-kit`). This mirrors BlockNote's own
architecture (`@blocknote/core` = ProseMirror schema/commands,
`@blocknote/react` = headless glue, `@blocknote/shadcn`/`mantine`/`ariakit` =
swappable skins) — except here everything above the ProseMirror layer is
shadcn, and it's all in one app rather than split into publishable packages.

**Division of responsibility:**

| Layer | Owns | Lives in |
|---|---|---|
| Document/editing kernel | schema, commands, selection, plugins | `src/editor-core/` |
| UI | rendering, positioning, interaction chrome | `src/components/editor/`, `src/components/ui/` |

`editor-core` imports nothing from React except where a NodeView needs a
React renderer (the image block) — it's kept close to framework-agnostic so
the schema/commands are unit-testable without mounting a DOM.

---

## 2. Directory structure

```
src/
  editor-core/                  # the "engine" — no visual styling in here
    schema/
      types.ts                  # BlockType union + metadata (labels, keywords)
      extensions.ts             # the actual Tiptap extension list = the document schema
    commands/
      blockCommands.ts          # block-level operations: insert/delete/duplicate/move/turn-into
    slash/
      items.ts                  # slash menu item list + the command each one runs
      SlashCommand.ts           # Tiptap Extension wrapping @tiptap/suggestion

  components/
    ui/                         # shadcn/ui primitives (generated, don't hand-edit the pattern)
    editor/
      Editor.tsx                 # top-level: useEditor() + wires up all the chrome
      SideMenu.tsx                # hover-tracked drag handle + insert button
      SlashMenu.tsx                # the "/" popup contents (built on shadcn Command)
      FormattingToolbar.tsx        # BubbleMenu-based selection toolbar
      ImageBlockView.tsx           # custom NodeView example (image block chrome)
      editor.css                   # ProseMirror-generated-markup styling
```

---

## 3. The schema (`editor-core/schema/extensions.ts`)

The schema is just an array of Tiptap extensions, each backed by a
ProseMirror node/mark spec:

- **`StarterKit`** — bundles paragraph, heading, bold/italic/strike/code,
  bullet/ordered lists + list items, blockquote, code block, horizontal
  rule, link, history (undo/redo), and base editing behaviors
  (gap cursor, drop cursor, hard break). Configured here with
  `heading: { levels: [1, 2, 3] }` (Notion only goes to H3) and `link`
  options (`openOnClick: false` so editing isn't interrupted by navigation).
- **`TaskList` / `TaskItem`** — the checklist block. Not in StarterKit, added
  separately. `nested: true` lets checklist items contain nested checklists.
- **`ImageBlock`** (`Image.extend({ addNodeView… })`) — see §6.
- **`Placeholder`** — per-node placeholder text (`"Type / for commands…"` on
  empty paragraphs, `"Heading"` on empty headings).
- **`SlashCommand`** — the custom extension described in §4.

**Every top-level node here is a direct child of `doc`.** That's important:
the side menu and drag-and-drop logic in §5 specifically walks to depth-1
ancestors to find "the block" regardless of how deep the cursor is nested
inside it (e.g. inside a list item's paragraph).

⚠️ **Common pitfall avoided:** `@tiptap/extension-link` is *already* bundled
inside `StarterKit` (checked via `node_modules/@tiptap/starter-kit/dist/index.d.ts`
— it exposes a `link` config key). Adding a second, separately-imported
`Link` extension registers two nodes named `"link"` and Tiptap warns
`Duplicate extension names found`. Configure it through
`StarterKit.configure({ link: {...} })` instead. This exact bug was hit and
fixed while building this project — if you see that warning after adding an
extension, check whether StarterKit already includes it.

---

## 4. Slash menu (`editor-core/slash/`, `components/editor/SlashMenu.tsx`)

Three pieces, cleanly separated:

1. **`items.ts`** — a static list of `{ type, label, keywords, command }`.
   `command` is a function `(editor, range) => void` that deletes the typed
   `/query` text and turns the current block into that type (e.g.
   `.setNode("heading", { level: 2 })`). `filterSlashItems(query)` does
   simple label/keyword substring matching — swap in fuzzy matching here if
   you want.

2. **`SlashCommand.ts`** — a Tiptap `Extension` whose `addProseMirrorPlugins`
   registers `Suggestion` (from `@tiptap/suggestion`, also what Tiptap's own
   `@mention` extension is built on) with `char: "/"`. Suggestion handles
   *detecting* the trigger character and the query text as you type; this
   extension's job is just to render a popup at the right place:
   - `onStart`/`onUpdate`: creates (or updates) a `ReactRenderer<SlashMenu>`,
     mounts it into a `div` appended to `document.body`, and positions that
     div with **`@floating-ui/dom`**'s `computePosition` against a "virtual
     element" whose `getBoundingClientRect()` returns the caret's rect
     (`props.clientRect()`, supplied by Suggestion).
   - `onKeyDown`: forwards the keydown to the mounted React component via an
     imperative ref handle (see next point) so ArrowUp/ArrowDown/Enter work
     without the popup ever stealing DOM focus from the editor.
   - `onExit`: unmounts and removes the popup div.

3. **`SlashMenu.tsx`** — the popup UI, built from shadcn's `Command`
   component (which wraps `cmdk`). This is the one place in the project
   where shadcn contributes actual *behavior*, not just style — `Command`
   already implements the filterable-list-with-keyboard-nav pattern a slash
   menu needs. It exposes an imperative handle
   (`useImperativeHandle` → `{ onKeyDown }`) so `SlashCommand.ts` can drive
   selection from outside React's normal event flow.

**Trigger rule to know when testing:** `@tiptap/suggestion`'s default
matcher requires the `/` to be at the start of a text block or preceded by
whitespace. Typing `/` immediately after a non-space character (e.g.
`hello/foo`) will **not** open the menu — this is intentional (matches
Notion/Tiptap's own behavior re: not hijacking things like file paths or
fractions) but is the first thing to check if the menu "isn't showing up."

---

## 5. Side menu & drag-and-drop (`components/editor/SideMenu.tsx`)

This is the most ProseMirror-heavy piece of UI in the project.

**Block resolution** (`editor-core/commands/blockCommands.ts`,
`getTopLevelBlockAt`): given any document position, resolve it to the
top-level block containing it via `doc.resolve(pos)` and then
`$pos.node(1)` / `$pos.before(1)` — `node(1)` returns the ancestor at depth 1
(a direct child of `doc`) no matter how deeply nested `pos` actually is, so
this correctly identifies "the block" even when the cursor is inside a
paragraph inside a list item inside a nested list.

**Hover tracking:** a `mousemove` listener on the wrapper computes
`editor.view.posAtCoords({ left, top })` → resolves the block → looks up its
real DOM element with `editor.view.nodeDOM(block.pos)` → positions the
handle column absolutely against that element's `getBoundingClientRect()`
(converted to wrapper-relative coordinates). This recomputes on every
mousemove rather than using CSS `:hover`, because the handle needs to know
*which block* it's next to, not just that *some* block is hovered.

**Drag-and-drop:** implemented with plain HTML5 drag events, not a library
(no `dnd-kit`/`react-dnd` dependency), because the interaction is narrow —
reordering top-level blocks — and doesn't need a general-purpose DnD engine:

- `dragstart` on the grip handle stores the hovered block in a ref.
- `dragover` on the wrapper recomputes the block under the pointer, decides
  "drop before" vs. "drop after" from whether the cursor is above/below the
  block's vertical midpoint, and renders a 2px indicator line at that
  boundary.
- `drop` calls `moveBlockBefore(editor, from, targetPos)`, which builds one
  ProseMirror transaction: `tr.delete(from.pos, from.end)`, maps the target
  position through that deletion (`tr.mapping.map(targetPos)`), then
  `tr.insert()`s the block's JSON at the mapped position. Doing delete +
  insert as one transaction (rather than two dispatched transactions) keeps
  it a single undo step and avoids the target position going stale.

**Known limitation (by design, documented rather than silently missing):**
this only reorders **siblings at the top level**. It does not yet support
dragging a block to become a *child* of another (e.g. nesting under a
toggle/list item by dropping onto the right two-thirds of a block). That's
the natural next step — see §8.

**Turn into / Duplicate / Delete:** a shadcn `DropdownMenu` on the grip
button. "Turn into" is deliberately restricted to `TURN_INTO_TYPES` (text-like
blocks only — paragraph/heading/lists/quote/code) since "turn an image into
a bullet list" isn't a meaningful operation; image/divider are excluded from
that submenu.

---

## 6. Formatting toolbar (`components/editor/FormattingToolbar.tsx`)

Uses Tiptap's own `BubbleMenu` (imported from `@tiptap/react/menus`, backed
by `@tiptap/extension-bubble-menu`) rather than hand-rolling selection
positioning — `BubbleMenu` already does the floating-ui placement/flip/shift
work and the show/hide-on-selection-change logic
(`shouldShow={({ state }) => !state.selection.empty}`). Everything *inside*
it — `Toggle` (bold/italic/strike/code as pressed-state buttons),
`Separator`, and a `Popover` for the link input — is shadcn.

This is the intended split going forward: **when Tiptap/ProseMirror already
solves a positioning problem (BubbleMenu, FloatingMenu), use it** rather than
reimplementing with `@floating-ui/dom` directly (which is only used by hand
for the slash menu, because `Suggestion` doesn't ship its own menu
component).

---

## 7. Custom NodeViews — the image block (`components/editor/ImageBlockView.tsx`)

Demonstrates the pattern for building interactive per-block "chrome"
(BlockNote calls these Panels) entirely out of shadcn primitives, without
writing any bespoke positioning logic:

```ts
const ImageBlock = Image.extend({
  addNodeView() {
    return ReactNodeViewRenderer(ImageBlockView);
  },
}).configure({ inline: false });
```

`ImageBlockView` receives `{ node, updateAttributes, selected }` from
`ReactNodeViewProps` and renders two states: an empty dashed placeholder
(shadcn `Popover` + `Input` + `Button` to accept a URL) and a filled state
(the `<img>` plus a hover-revealed "Replace" button in the same popover
pattern). `updateAttributes({ src })` writes back into the ProseMirror node —
no manual transaction handling needed for that part.

**This is the template to copy** for any future block that needs its own
interactive UI (a callout with a color picker, a table with row/column
handles, an embed block with tabs for different providers, …).

---

## 8. Theming

`shadcn init` (preset **Nova**, base color **neutral**) wrote CSS custom
properties for both light and dark palettes into `src/index.css`
(`--background`, `--foreground`, `--border`, `--muted`, `--ring`, etc.),
under `:root` and `.dark`. `editor.css` (the ProseMirror content styling —
headings, lists, blockquote, code, hr, task list checkboxes) references
those same variables (e.g. `border-left: 3px solid var(--border)`) instead of
hardcoding colors, so dark mode is automatic once something toggles the
`.dark` class on `<html>`/`<body>` (e.g. wire up `next-themes` or a simple
`useState` + `document.documentElement.classList.toggle("dark")` — not
included yet, since there's no theme switcher UI in this MVP).

---

## 9. Recipe: adding a new block type

Say you want a **Callout** block (colored box with an icon, like Notion's).

1. **Schema** — write a Tiptap Node extension (`editor-core/schema/callout.ts`)
   with `content: "block+"`, an icon/color attribute, `parseHTML`/`renderHTML`.
   Register it in `editor-core/schema/extensions.ts`.
2. **Type registry** — add `callout` to the `BlockType` union and
   `BLOCK_TYPE_META` in `editor-core/schema/types.ts` (gives it a slash-menu
   label and keywords for free).
3. **Slash command** — add a `callout` entry to the `commands` map in
   `editor-core/slash/items.ts`, e.g.
   `(editor, range) => editor.chain().focus().deleteRange(range).insertContent({ type: "callout", content: [{ type: "paragraph" }] }).run()`.
4. **(Optional) custom chrome** — if it needs an icon/color picker, give it a
   NodeView the same way `ImageBlockView` does, using a shadcn `Popover` +
   whatever inputs you need.
5. **Styling** — add the block's CSS to `editor.css` if it's styled via plain
   markup rather than a NodeView.

Turning an *existing* block into a callout via the side menu's "Turn into"
would additionally need an entry in the `TEXT_LIKE_TURN_INTO` map in
`editor-core/commands/blockCommands.ts`.

---

## 10. Known gaps / roadmap

These are intentionally out of scope for the MVP built here — call them out
rather than let them look "finished":

- **Nested drag-and-drop.** Side menu reordering only works across
  top-level siblings; dropping a block *onto* another to nest it (e.g. into
  a list item or a future toggle block) isn't implemented.
- **No collaboration (Yjs).** Single-user only; there's no CRDT layer.
- **No block-level "+" hover on empty document.** The insert button only
  appears once you're hovering an existing block.
- **No mobile/touch support** for the drag handle (HTML5 DnD is desktop-only
  by nature; touch would need a pointer-events-based reimplementation).
- **No serialization layer yet** — the editor holds Tiptap/ProseMirror's
  native JSON; there's no `toBlocks()`/`fromBlocks()` conversion to a
  stable, versioned block-JSON shape for persistence, and no HTML/Markdown
  export.
- **No tests.** See `testing-skill`-style setup: headless unit tests for
  `blockCommands.ts` (no DOM needed — Tiptap commands run against a plain
  `Editor` instance) and Playwright for the drag/slash-menu/selection flows
  (this is exactly how the interactions in this doc were verified manually
  while building it — see §11).
- **Only ~10 block types.** Tables, columns, toggles, embeds, mentions are
  all unbuilt; the schema/slash-menu/side-menu plumbing here should extend
  to them following the recipe in §9.

---

## 11. Running it

```bash
pnpm install
pnpm dev       # Vite dev server
pnpm build     # production build
```

Add more shadcn components as needed:

```bash
pnpm dlx shadcn@latest add <component-name>
```

This project's dev server and the interactions above (slash menu open/filter/
select, block-type conversion, floating toolbar on selection, side-menu
hover) were verified with a headless Chromium run via `playwright-cli`
during development — see the screenshots taken at the time for reference if
behavior regresses.

---

## 12. The `blockcn` registry

This repo doubles as the source for **`blockcn`**, a shadcn/ui-style
registry that lets other projects pull in this editor with
`pnpm dlx shadcn@latest add <url>/r/<item>.json`, the same way `shadcn add`
installs components from ui.shadcn.com. The registry definition lives in
root `registry.json`; running `pnpm run registry:build` (wraps `shadcn
build`) reads it and writes one self-contained JSON file per item to
`public/r/`, with each file's source inlined. Since `public/` is served
statically by Vite, deploying this app also serves the registry — a
consumer points `shadcn add` at `https://<your-deploy>/r/<item>.json`.

### Item boundaries

Rather than atomizing every component (which the current file layout
doesn't cleanly support — see below), items are **bundled by the natural
file groupings already in the codebase**:

| Item | Contains | Type |
|---|---|---|
| `editor-core` | `editor-core/**` (schema, commands, slash logic) | `registry:lib` |
| `editor-shell` | `Editor.tsx`, `useEditor.ts`, `SideMenu`, `SlashMenu`, `FormattingToolbar`, `OutlineNav`, `editor.css` | `registry:block` |
| `media-blocks` | Image/Video/Audio/File/Link NodeViews, `MediaUrlFields`, `MediaToolbar`, `lib/mediaUrl.ts` | `registry:component` |
| `excalidraw-block` | `ExcalidrawBlockView` + `components/editor/excalidraw/**` | `registry:component` |
| `table-toolbar` | `TableToolbar.tsx` | `registry:component` |
| `export-menu` | `ExportMenu.tsx`, `useExport.ts`, `lib/export/**` | `registry:component` |

Each item declares `registryDependencies` on the shadcn/ui primitives
(`button`, `popover`, `command`, …) and other `blockcn` items its files
actually import, plus `dependencies` for the underlying npm packages
(Tiptap extensions, `@excalidraw/excalidraw`, etc.) — `shadcn add` resolves
and installs the full transitive closure automatically.

**Known coupling:** `editor-core` and `editor-shell` are mutually
dependent — `extensions.ts` (core) imports the block NodeViews and
`SlashCommand.ts` imports `SlashMenu` (shell), while `useEditor.ts` (shell)
imports the schema (core). Installing either currently pulls in both; this
mirrors the coupling documented in §2/§9 (adding a block already means
touching schema, NodeView, and type-registry files together) and isn't a
registry-tooling bug. Decoupling it further — e.g. making the schema
register NodeViews via injection instead of direct imports — is a natural
follow-up if fully independent items become worth the refactor.

### Building and publishing

```bash
pnpm run registry:build   # writes public/r/*.json from registry.json (gitignored, regenerated on every build)
pnpm build                # runs registry:build automatically, then bundles public/r into dist/ alongside the app
```

Update `registry.json`'s `homepage` field to the real deploy URL before
publishing, and add a new `items` entry (with a `files` list and
`registryDependencies`) whenever a new block/bundle is added following the
recipe in §9.
