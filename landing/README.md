# blockcn — landing page

Marketing site for **blockcn**, a Notion-style block editor for shadcn/ui built on Tiptap. The editor itself lives in `../editor` and is distributed as a shadcn registry at <https://blockycn.vercel.app/r/registry.json>.

## Develop

```bash
pnpm install
pnpm dev     # http://localhost:3000
pnpm build
```

## Structure

| Path | What |
| --- | --- |
| `app/page.tsx` | Section order for the home page |
| `components/Blocks/` | Page sections — Hero, Features, How it works, Add-ons, Own the code, FAQ, Footer |
| `components/copy-command.tsx` | Copyable install command button |
| `lib/registry.ts` | `REGISTRY_URL` and the install-command helper |
| `app/globals.css` | Theme tokens — `--primary` is the blockcn blue in light and dark |

Install commands shown on the site are built from `REGISTRY_URL`, so changing the registry's domain is a one-line edit.

## Credits

Layout based on the [ChatDeck](https://github.com/ShadcnDeck/chatdeck-shadcn-saas-landing-page-template) template by ShadcnDeck (MIT).
