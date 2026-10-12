# Round 3 fix progress

Branch: `fix/round-3` (from `fix/use-editor-defaults`). Order: S → C → U → A → B → P → Q → F.
Legend: `[x]` done (test-backed) · `[~]` skipped (reason) · `[!]` blocked (error output) · `[ ]` todo.
Review checkpoints requested by the owner: after C2/C3 and after P2.

## Phase S — Security
- [ ] S1 XSS in HTML export (safeUrl)
- [ ] S2 Unsafe links in loaded content
- [ ] S3 Cross-site uploads (auth / origin / quota)
- [ ] S4 Case-colliding room names
- [ ] S5 Token in the URL
- [ ] S6 Expired tokens on open sockets

## Phase C — Collaboration
- [ ] C1 Blob URLs in shared docs
- [ ] C2 Double seeding (server-side seed)
- [ ] C3 Dead uploadId placeholders
- [ ] C4 Toggle open state local
- [ ] C5 Columns writable by read-only users
- [ ] C6 Column resize floods history
- [ ] C7 Column add/remove single transaction
- [ ] C8 Invalid column layouts
- [ ] C9 Multi-client tests

## Phase U — Uploads
- [ ] U1 Upload failures visible
- [ ] U2 Removed placeholders abort uploads
- [ ] U3 Object URL leak
- [ ] U4 Files ignored on paste
- [ ] U5 PDF blocked by CSP

## Phase A — AI
- [ ] A1 Truncated output accepted
- [ ] A2 TRUST_PROXY parsing

## Phase B — Blocks/editing
- [ ] B1 TOC indent
- [ ] B2 Nested headings in outline + shared levels store
- [ ] B3 Enter swallowed by empty popups
- [ ] B4 Code pasted as Markdown
- [ ] B5 Shortcuts on selected atoms
- [ ] B6 Turn into Mention / canApply
- [ ] B7 Mod-K without selection
- [ ] B8 Parked serializer bugs
- [ ] B9 Case-insensitive slash search
- [ ] B10 Turn into on lists/containers

## Phase P — Round-2 leftovers
- [ ] P1 onChange + useAutosave
- [ ] P2 i18n
- [ ] P3 RTL
- [ ] P4 Touch
- [ ] P5 Accessibility

## Phase Q — Build
- [ ] Q1 Landing alias hack
- [ ] Q2 Code splitting (sizes before/after)
- [ ] Q3 Faster tests

## Phase F — Final verification
- [ ] F1 No it.fails left
- [ ] F2 Playwright e2e
- [ ] F3 Docs
- [ ] F4 Registry install in fresh projects
- [ ] F5 CHANGELOG + summary

## Notes / log
