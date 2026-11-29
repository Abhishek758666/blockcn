# blockcn

A Notion-style block editor for React, built on Tiptap and distributed as a [shadcn](https://ui.shadcn.com) registry. `shadcn add` copies the source into your project, so you own and can change every file. There is no npm package.

```bash
npx shadcn@latest add https://blockcn.com/r/editor-shell.json
```

- Site and add-on list (tables, media, Ask AI, collaboration, comments, suggestions, versions, …): **https://blockcn.com**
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

See [CONTRIBUTING.md](CONTRIBUTING.md) to work on blockcn itself.

## License

[MIT](LICENSE) © 2026 Abhishek Khati
