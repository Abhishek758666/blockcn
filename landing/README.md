# blockcn — landing page

Marketing site for **blockcn**, a Notion-style block editor for shadcn/ui built on Tiptap. The editor itself lives in `../editor` and is distributed as a shadcn registry at <https://blockcn.dev/r/registry.json>.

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
| `components/site/` | Arclight-style landing sections with Blockcn copy |
| `components/copy-command.tsx` | Copyable install command button |
| `lib/content.ts` | Landing copy, nav, FAQ, and install commands |
| `lib/registry.ts` | `REGISTRY_URL` and the install-command helper |
| `app/globals.css` | Arclight tokens; `--brand` is Blockcn blue, `--primary` is ink on the marketing chrome |

Install commands shown on the site are built from `REGISTRY_URL`. Production is `https://blockcn.dev/r`. A staging deploy sets `NEXT_PUBLIC_REGISTRY_URL`, or `NEXT_PUBLIC_SITE_URL` to that site, and the commands install from staging.

## Credits

Layout based on the Arclight landing template. Copy, product shots, and links are Blockcn.
