# Proposed issues

Drafts for the owner. Nothing here has been created on GitHub.

Labels to add on each: `round-6`, plus the one named on the draft.

## P6 SSR guide

Labels: `round-6`, `docs`

Write `docs/content/ssr.mdx`: client-only editor in Next (`dynamic` import, `ssr: false`), server rendering saved documents with `renderDocument(json, { addons })`, hydration of read-only content, streaming, and caching. Include working examples under `docs/` or `examples/` that build in CI. Add a node-environment test that renders every add-on's blocks with `renderDocument` without DOM globals.

## P7 Public demo

Labels: `round-6`, `editor`

Make the demo show everything: a top bar to toggle add-ons, RTL, locale (with a sample translation), read-only, and theme. A collaborate button opens a shareable room (`?room=`) against the example server, with persisted demo content per room. Keep the demo out of registry files. Do not deploy. Add deploy instructions (Vercel or Netlify static, plus the server) to the docs. e2e: every toggle renders without console errors.

## P8 Docs recipes

Labels: `round-6`, `docs`

Add recipe pages, each with a runnable sample checked by a docs typecheck in CI: custom block (`defineBlockcnNode`), custom toolbar button, removing core blocks, saving with `useAutosave`, auth tokens for collab and uploads, a custom AI transport, a custom mention source, a custom export serializer, theming, and the block API.

## P9 Generated API reference

Labels: `round-6`, `docs`

Generate an API reference from TSDoc for everything exported from `editor/src/index.ts`, grouped by registry item. Add missing TSDoc. CI fails if a public export has no summary. Link it from the docs navigation.

## P10 Comparison page

Labels: `round-6`, `docs`

Write `docs/content/comparison.mdx` comparing blockcn with BlockNote, Novel, Plate, Lexical, and Tiptap's templates: registry vs package, styling ownership, collaboration, AI, accessibility, RTL, i18n, bundle size (measure ours, cite sources and dates for the others), and license. Dated and sourced. Mark anything unverified.

## Q1 Broader e2e

Labels: `round-6`, `editor`

Split `editor/e2e` by area. Cover drag and drop, Move up/down on a touch handle, paste fixtures, uploads against the example server (success, failure, retry), two-browser collaboration, a 360px viewport, RTL, and keyboard-only navigation through the toolbar, slash menu, and side menu. Keep the suite under a stated time budget and record it.

## Q2 Visual regression

Labels: `round-6`, `editor`

Playwright screenshots: the demo document, each block type, toolbars and menus open, light/dark, LTR/RTL, mobile width. Fonts loaded, animations off, fixed dates. Store baselines, run in CI on Linux only, and document how to update them.

## Q3 Real-world paste fixtures

Labels: `round-6`, `editor`

Collect clipboard HTML from Google Docs, Word (desktop and web), Notion, Confluence, GitHub, Slack, Apple Notes, and a web page with tables. Store them under `editor/src/test/fixtures/paste/`. Assert the resulting block structure and that nothing throws. Record which sources still lose formatting.

## Q4 Property-based edits

Labels: `round-6`, `editor`

fast-check sequences of edits on random documents. The doc always passes the schema check, undo-all returns the original, redo-all returns the final document, `getJSON` then `setContent` is stable, and two Y.Docs converge. Keep the failing seed. Add any bug found as a regular test and fix it.

## Q5 Performance tracking

Labels: `round-6`, `editor`

Extend the keystroke bench: latency at 1k, 3k, and 10k blocks, paste of a 2k-block document, initial load, and select-all plus delete. Compare against a committed baseline with a tolerance. Fail CI on a regression. Document how to refresh the baseline.

## Q6 Lazy-mount heavy node views

Labels: `round-6`, `editor`

Excalidraw, embeds, video, PDF preview, and math mount even when off-screen. Mount them with IntersectionObserver and a sized placeholder until visible. Keep them mounted after the first view unless memory pressure is detected, and document that choice. Measure a 200-image / 50-drawing document before and after. Export still works for a view that has not mounted.

## Q7 Duplicate KaTeX chunk

Labels: `round-6`, `editor`

KaTeX is in two lazy chunks (ours, and Mermaid's inside Excalidraw). Try to dedupe them. If that needs a fork, document why and the measured cost.

## Q8 Screen-reader pass

Labels: `round-6`, `editor`

Write `docs/internal/screen-reader.md` for NVDA+Firefox, VoiceOver+Safari, and TalkBack+Chrome: typing, slash menu, toolbar, side menu, block move, columns, tables. Fix what code can verify: live-region announcements for moved, deleted, and turned-into blocks, accessible names, toggle expanded state, task checkbox labels, and upload progress. Device runs can stay as a follow-up.

## Q9 Security pass

Labels: `round-6`, `editor`

Review embed iframes, PDF preview, link `rel` and `target`, pasted HTML, Excalidraw scene import, and uploads. Add `docs/content/security.mdx` with a CSP for apps that embed the editor. Fix issues with tests. List anything deferred.

## Q10 Error boundary per node view

Labels: `round-6`, `editor`

Wrap every React node view in an error boundary: a compact "This block failed to render" state with Retry and a copy-JSON button, and an `onBlockError(error, node)` option. The rest of the editor keeps working and the node's data is untouched. A throwing node view must not break typing elsewhere, and `getJSON()` still contains the node.
