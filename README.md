[![Blockcn launch preview showing the editor, slash menu, and floating toolbar](.github/assets/launch-preview.gif)](.github/assets/blockcn-launch.mp4)

# Blockcn

**A block editor for React that you own.** Built on Tiptap, Blockcn installs through the [shadcn registry](https://ui.shadcn.com). The CLI copies the TypeScript source into your project so you can change the blocks, menus, and styles alongside your app.

[Try the playground](https://playground.blockcn.dev) · [Configure your install](https://docs.blockcn.dev) · [Browse the registry](https://docs.blockcn.dev/docs/registry) · [Website](https://blockcn.dev)

## Quick start

Use React 18.3 or 19, TypeScript, Tailwind CSS v4, and a `src/` directory with `@/*` mapped to `src/*`. Starting from scratch? Follow the [project setup guide](https://docs.blockcn.dev/docs/installation#prepare-the-project).

### 1. Set up shadcn/ui

If you already have a `components.json`, skip this command.

```bash
npx shadcn@latest init
```

Merge the `@blockcn` entry into `components.json`. Keep your existing settings and registries. Leave `{style}` and `{name}` as written so the CLI can select the matching Base UI, Radix, or React Aria build.

```json
{
  "registries": {
    "@blockcn": "https://blockcn.dev/r/{style}/{name}.json"
  }
}
```

For Vite, include both `"vite/client"` and `"node"` in `compilerOptions.types` in `tsconfig.app.json`.

### 2. Install Blockcn

Run this from your app's root directory.

```bash
npx shadcn@latest add @blockcn/editor
```

The starter includes headings, lists, quotes, code blocks, callouts, toggles, slash commands, and drag-and-drop editing. To choose your framework, package manager, and add-ons together, use the [interactive installer](https://docs.blockcn.dev).

### 3. Render the editor

Use this in `src/app/page.tsx` for Next.js App Router or `src/App.tsx` for Vite. The installed `BlockEditor` wrapper loads the editor on the client.

```tsx
import { BlockEditor } from "@/components/block-editor";

export default function App() {
  return <BlockEditor />;
}
```

Run `npm run dev`. Type `/` on an empty line to insert a block, select text to format it, or drag a block by its handle. To keep edits after a reload, [connect your own storage](https://docs.blockcn.dev/docs/content).

## Inside the editor

<img src=".github/assets/slash-menu.png" width="33%" alt="Slash menu with paragraph, heading, and list blocks"> <img src=".github/assets/formatting.png" width="65.85%" alt="Dark-mode editor with the floating formatting toolbar above a text selection">

The [playground](https://playground.blockcn.dev) shows the editor with optional features enabled. Use the sidebar to try tables, media, columns, drawing, AI, and review tools.

[![Blockcn playground with the document, add-on switches, and comments panel](.github/assets/workspace.png)](https://playground.blockcn.dev)

## Add tables and columns

Install just the two add-ons in the project you set up above.

```bash
npx shadcn@latest add @blockcn/table-toolbar @blockcn/columns
```

Update `src/components/block-editor-body.tsx` to register both add-ons. The preset supplies the editor extensions and slash commands. Rendering `kit.chrome` alongside the default controls adds the table handles.

```tsx
"use client";

import { Editor } from "@/components/editor/Editor";
import { columns } from "@/components/editor/addons/columnsAddon";
import { createBlockcnEditor } from "@/components/editor/preset";
import { table } from "@/components/editor/tableAddon";
import { useEditor } from "@/components/editor/useEditor";

const kit = createBlockcnEditor({
  addons: [table(), columns()],
});

export default function EditorBody() {
  const editor = useEditor({ extensions: kit.extensions });

  return (
    <Editor editor={editor} className="mx-auto block w-full min-w-0 max-w-4xl bg-background text-foreground">
      <Editor.Frame className="pe-4 pt-6 pb-24 md:pe-14 md:pt-10">
        <Editor.Content />
        <Editor.Chrome>
          <Editor.SideMenu />
          <Editor.FormattingToolbar />
          {kit.chrome}
        </Editor.Chrome>
      </Editor.Frame>
      <Editor.Outline />
    </Editor>
  );
}
```

Try `/table` and `/2 columns` on separate lines. The page still renders `<BlockEditor />`.

### Other installation options

| Goal | Command |
| --- | --- |
| Build your own layout from the editor primitives | `npx shadcn@latest add @blockcn/editor-shell` |
| Install the starter and all React add-on sources | `npx shadcn@latest add @blockcn/editor @blockcn/all` |
| Use the editor without React | `npx shadcn@latest add @blockcn/editor-vanilla` |

Installing an add-on copies its files. Use the [installer](https://docs.blockcn.dev) to generate the matching editor body. [Ask AI](https://docs.blockcn.dev/docs/ai), [collaboration](https://docs.blockcn.dev/docs/collaboration), and permanent uploads need backend integration. The [example server](server/) covers all three.

## Development

- [Customize the editor](https://docs.blockcn.dev/docs/basic) · [Create a block](https://docs.blockcn.dev/docs/custom-blocks) · [Change the theme](https://docs.blockcn.dev/docs/theming)
- [Coding agent setup](https://docs.blockcn.dev/docs/agents) · [Blockcn skill](docs/public/skills/blockcn/SKILL.md) · [Markdown guide index](https://docs.blockcn.dev/llms.txt)
- [Contributing](CONTRIBUTING.md) · [Editor source and tests](editor/) · [Add-on template](templates/addon/) · [Docs](docs/) · [Landing page](landing/)

For a staging deploy, point `@blockcn` at that site's `/r/{style}/{name}.json`. Set `NEXT_PUBLIC_REGISTRY_URL` or `NEXT_PUBLIC_SITE_URL` for the site and docs. The registry build rewrites dependency URLs when `BLOCKCN_REGISTRY_URL` uses the same origin.

## License

[MIT](LICENSE) © 2026 Abhishek Khati
