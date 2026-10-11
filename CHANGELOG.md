# Changelog

## Unreleased

### Breaking

#### `useEditor` starts empty, and it is created once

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

The editor element class was `notion-editor`. It is now `blockcn-editor` (`EDITOR_CLASS_NAME` in `useEditor.ts`). `editor.css` targets the new class.

If you replaced the class with `editorProps.attributes.class`, or if your CSS selected `.notion-editor`, use `.blockcn-editor` (or port those selectors onto your own class). The drop cursor class `notion-dropcursor` and the table class `notion-table` are unchanged.

#### `BlockType` is any string

`BlockType` was a closed union of the core block ids (`"paragraph" | "heading1" | … | "horizontalRule"`). It is now `string`, so an addon can use its own id.

Use `CoreBlockType` (`keyof typeof BLOCK_TYPE_META`) where you still want the core set. The side menu's Turn into list is a `TurnIntoItem` registry, not this type. An addon registers extra actions with `editor.commands.registerTurnInto`, or by passing `turnInto` to `Editor.SideMenu`.

#### Named colours are CSS variables

Text and highlight swatches used to store hex colours (`#ef4444`, `#fef08a`, and the other Tailwind-style values). A named swatch now stores a token:

- text: `var(--blockcn-text-red)` (and gray, brown, orange, yellow, green, blue, purple, pink)
- highlight: `var(--blockcn-highlight-yellow)` (same names)

`editor.css` defines a light and a dark value for each token, so the colour follows the theme. The custom colour input still stores a hex value. HTML export replaces a token with its light-theme hex.

Documents that already stored the old hex values still render as that fixed colour. They do not follow the theme. Re-apply the swatch to store the token.
