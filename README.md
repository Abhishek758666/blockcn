# Blockcn

A Notion-style block editor for React, built on Tiptap and distributed as a [shadcn](https://ui.shadcn.com) registry. `shadcn add` copies the source into your project, so you own and can change every file. There is no npm package.

Register the registry once in your `components.json`:

```json
{
  "registries": {
    "@blockcn": "https://blockcn.dev/r/{style}/{name}.json"
  }
}
```

Then add the editor:

```bash
npx shadcn@latest add @blockcn/editor-shell
```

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
