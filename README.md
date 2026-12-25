# Blockcn

A Notion-style block editor for React, built on Tiptap and distributed as a [shadcn](https://ui.shadcn.com) registry. `shadcn add` copies the source into your project, so you own and can change every file. There is no npm package.

For coding agents, use the [Blockcn skill](docs/public/skills/blockcn/SKILL.md), [Markdown guide index](https://docs.blockcn.dev/llms.txt) or [project-specific install prompt](https://docs.blockcn.dev/docs/agents).

Register the registry once in your `components.json`:

```json
{
  "registries": {
    "@blockcn": "https://blockcn.dev/r/{style}/{name}.json"
  }
}
```

For a ready-to-render React component, run `npx shadcn@latest add @blockcn/editor` and mount `BlockEditor` from `@/components/block-editor`. Include `@blockcn/all` in the same command if you also need all add-on sources.

For a custom composition, choose the shell alone or the shell with all add-ons.

```bash
npx shadcn@latest add @blockcn/editor-shell
npx shadcn@latest add @blockcn/all
```

`@blockcn/all` installs tables, media, the whiteboard, math, columns, mentions, page links, link previews, export, Ask AI, collaboration, comments, suggestions, and version history, along with the editor. The non-React editor (`editor-vanilla`) stays separate. Each add-on still has to be registered in `createBlockcnEditor`; the docs for that add-on show how.

To test a staging deploy before it is merged to production, point `@blockcn` at that site's `/r/{style}/{name}.json` instead of `https://blockcn.dev`. The staging site and docs show that URL when `NEXT_PUBLIC_REGISTRY_URL` (or `NEXT_PUBLIC_SITE_URL`) is set, and the registry build rewrites dependency URLs when `BLOCKCN_REGISTRY_URL` is the same origin.

- Site and add-on list (tables, media, Ask AI, collaboration, comments, suggestions, versions, …): **https://blockcn.dev**
- Docs: **https://docs.blockcn.dev**
- Live playground: **https://playground.blockcn.dev**

## Repository

| Folder | What it is |
| --- | --- |
| `editor/` | Editor source, registry (`registry.json`), demo app, unit and e2e tests |
| `server/` | Example backend: uploads, Ask AI route, Hocuspocus collaboration |
| `docs/` | Documentation site |
| `landing/` | Landing page |
| `templates/addon/` | Starter for community add-ons |

See [CONTRIBUTING.md](CONTRIBUTING.md) to work on Blockcn itself.

## License

[MIT](LICENSE) © 2026 Abhishek Khati
