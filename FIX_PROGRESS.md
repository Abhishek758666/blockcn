# Round 3 fix progress

Branch: `fix/round-3` (from `fix/use-editor-defaults`). Order: S → C → U → A → B → P → Q → F.
Legend: `[x]` done (test-backed) · `[~]` skipped (reason) · `[!]` blocked (error output) · `[ ]` todo.
Review checkpoints requested by the owner: after C2/C3 and after P2.

## Phase S — Security
- [x] S1 XSS in HTML export: `safeUrl` in lib/mediaUrl.ts, `sanitizeExportUrls` pre-pass for HTML+MD plus per-emitter guard. Tests: serialize.test.ts (flipped it.fails + mixed-case/whitespace/entity/vbscript/data cases), mediaUrl.test.ts
- [x] S2 `UrlSafety` core extension (appendTransaction over changed ranges + onCreate pass; bypasses EditorLock via new `allowWhileLocked` meta; no history). Tests: urlSafety.test.ts (setContent, initial content, undo, remote while locked)
- [x] S3 Bearer token (`upload` or room `write`) or `UPLOADS_ALLOW_ANONYMOUS` + allowlisted Origin; `UPLOADS_MAX_TOTAL_MB` (default 1024, 507); `createUploadFile({ getHeaders })`; shared server/src/cors.ts. Tests: server/src/uploads.test.ts, editor lib/mediaUpload.test.ts. Decision: `write` room tokens may upload too (they can already insert any URL)
- [x] S4 FileStorage uses `room-<hex utf8>.bin`; legacy `<encoded>.bin` read only on exact-case directory match. Tests: collab.test.ts storage cases
- [x] S5 `takeUrlParam` (src/demoUrlToken.ts) strips ?token= via replaceState; referrer meta in index.html; collaboration.mdx callout. Tests: demoUrlToken.test.ts
- [x] S6 `expiresAt` in context, sweep (30s) closes with 4401 after exp(+tolerance), requests refresh via Hocuspocus token sync within 60s of exp, `onTokenSync` verifies; client retries `token-expired` with the token function (2x). Decision: the existing `token` function is the getToken callback (no duplicate option). Tests: server.test.ts expiry suite, useCollaboration.test.tsx

## Phase C — Collaboration
- [x] C1 MediaUpload detects Collaboration (or `collaborative` option); without uploadFile → `unavailableReason`, paste/drop → grouped inline notice (MediaUploadNotices), Upload tab shows message, Embed link works; UrlSafety strips blob: when collaborative. Tests: mediaUpload.collab.test.ts (C1 suite)
- [x] C2 `createCollaboration({ seed })` in onLoadDocument (only when storage has nothing); schema-less `jsonToYXmlFragment` (server/src/collab/seed.ts) mirroring y-tiptap encoding; `COLLAB_SEED=demo`; demo no longer client-seeds; `useSeedCollaborativeContent` kept opt-in with readOnly/editable guard + `seeded` Y.Map flag in same transaction. Tests: server.test.ts seeding suite (3 concurrent clients → seeded once), editor serverSeed.test.ts (converter output decodes via real schema == normalized DEFAULT_EDITOR_CONTENT; demo-seed.json == DEFAULT_EDITOR_CONTENT), seedContent.test.tsx. **Needs owner review.**
- [x] C3 Design: y-tiptap replaces the whole doc on every remote/undo change (`tr.replace(0, size, …)`), so a position-mapped local tracker loses placeholders. Used the spec fallback: synced `uploadId` + `uploaderClientId` + `uploadStartedAt`; `placeholderStatus()` → local / foreign (uploader in awareness and < 10 min) / stale (empty block); `uploadToNode` refuses non-stale; `emptyBlockAt` uses `isFillable`. Tests: mediaUpload.collab.test.ts (C3 suite). **Needs owner review.**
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
- Baseline (before any change): all 16 gates green. Note pnpm 12 rejects `pnpm -s`.
- Phase S gate: editor/server/landing/docs typecheck+lint+test+build all green.
- Registry: added `src/registry.test.ts`, which fails when an item's files import an `@/` file not shipped by the item or its registryDependencies.
- C1–C3 gate: all 16 green. Server expiry test hardened (3 s token) after one load-related timeout; then 3/3 green.
