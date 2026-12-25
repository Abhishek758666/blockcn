---
name: blockcn
description: Install, configure, extend, or update the Blockcn React block editor in a shadcn project. Use for Blockcn registry items, editor add-ons, copied editor source, and integration troubleshooting.
---

# Blockcn

## Choose the smallest change

Inspect the target app's package manager, framework, route, `components.json`, aliases and existing editor files. Blockcn copies Tiptap source into the project. Treat the copied files as user code. Preserve customizations, existing add-ons, saved content and storage. Check [updating](https://docs.blockcn.dev/docs/updating.md) before replacing existing files.

For a fresh React install, check Tailwind CSS v4, shadcn initialization and the `@/*` to `src/*` alias. Match the project's UI library. Base UI maps to `base`, Radix to `radix`, and React Aria to `aria`. If the project gives no clue, clarify the choice before introducing a UI library.

## Install and mount

Prefer an existing Blockcn registry mapping. For a fresh project without a mapping, use the direct URL for the selected library. This example installs the Base UI starter.

```sh
npx shadcn@latest add https://blockcn.dev/r/base/editor.json
```

Adapt the runner to the package manager. Replace the provider segment for Radix or React Aria. Use [installation](https://docs.blockcn.dev/docs/installation.md) for registry configuration and [registry items](https://docs.blockcn.dev/docs/registry.md) for exact names.

- `editor` supplies the shell, client-only loader and starter body. Import `{ BlockEditor }` from `@/components/block-editor` and render `<BlockEditor />` in the requested route.
- `editor-shell` is for custom compositions. Keep browser-only code behind a client-only loader.
- `all` includes the shell and all React add-on sources. Include `editor` too if the starter files are needed. Install only missing items in existing projects.
- `editor-vanilla` is a separate non-React entry.

## Wire requested behavior

Choose relevant guides from [the Markdown index](https://docs.blockcn.dev/llms.txt). Edit the existing editor composition, usually `src/components/block-editor-body.tsx`. Register factories in `createBlockcnEditor`, pass `kit.extensions` to `useEditor`, and render `{kit.chrome}` inside `Editor.Chrome`. Keep the default export. Export controls and collaboration have separate setup.

- [Blocks and export](https://docs.blockcn.dev/docs/blocks.md) covers tables, media, columns and export. Connect uploads to durable storage when required.
- [Ask AI](https://docs.blockcn.dev/docs/ai.md) requires a streaming endpoint and server-side credentials.
- [Collaboration](https://docs.blockcn.dev/docs/collaboration.md) owns undo history. Disable local history and use the app's authenticated room. For [version snapshots](https://docs.blockcn.dev/docs/versions.md) set `gc: false` before connecting.
- Connect identity, search, navigation and persistence to the app's real services. Identify any remaining demo data or temporary storage.

## Verify

Run relevant type checks and tests. Open the requested route, type `/`, insert a block and verify undo. Exercise the requested add-ons and check persistence if configured. Report the route, changed files, checks and outstanding backend setup.
