const inspect = "Inspect this project first. Identify its framework, package manager, components.json, path aliases and existing Blockcn files. Preserve local edits, registered extensions, content, storage and client-only loading. Never overwrite customized files with --overwrite.";
const verify = "Run the project's relevant type checks and tests. Verify the result in the editor where possible. Summarize changed files, checks run and any remaining setup.";

const tasks: Record<string, string> = {
  "agents": "Review how a coding agent should work on this project's Blockcn editor. Identify the relevant source files, documentation and verification commands.",
  "content": "Load existing Tiptap JSON and persist edits with useAutosave. Handle failed saves and switching documents without losing pending edits.",
  "basic": "Wire up a basic Blockcn editor with createBlockcnEditor, useEditor, Editor.Frame, Content, Chrome and Outline. Keep browser-only imports out of server rendering.",
  "theming": "Adapt Blockcn to my existing light and dark theme with scoped --blockcn-* variables and editor classes.",
  "block-api": "Use editor.blocks for block reads and edits by ID. Check missing IDs and undo behavior.",
  "custom-blocks": "Implement my custom block as a Blockcn add-on with schema, rendering, slash insertion and serialization. Confirm the block's behavior if unspecified.",
  "blocks": "Add only the blocks or export formats I request. If unspecified, ask which ones. Install the matching registry items, pass factories to createBlockcnEditor, render kit.chrome inside Editor.Chrome and mount ExportMenu separately if requested.",
  "ai": "Add ai-menu and register ai() with a streaming endpoint. Wire Ask AI into the slash menu and formatting toolbar. Keep credentials server-side and test accept and cancel.",
  "collaboration": "Add collaboration with Yjs and Hocuspocus. Disable local history, use authenticated rooms, respect read-only sessions and verify sync between two tabs.",
  "comments": "Add comments with anchored threads, replies and resolution. Connect the current user and existing storage or collaboration session.",
  "versions": "Add version history with snapshots, previews and restore. Check persistence and Yjs garbage collection requirements before enabling restore.",
  "suggestions": "Add suggestions with author identity and accept/reject controls. Verify undo and any existing collaboration integration.",
  "page-links": "Add the pages item and wire page search and navigation into my existing router. Verify inline mentions and page blocks.",
  "link-preview": "Add link-preview with a paste menu. Use approved metadata endpoints and allowlisted embeds. Keep plain-link fallback.",
  "backend": "Set up the local Blockcn backend for the features my project uses. Check endpoints, access controls and required environment variable names without exposing secrets.",
  "ssr": "Render saved documents as HTML on the server and keep the editable component client-only. Check hydration and custom serializers.",
  "publishing": "Prepare my Blockcn add-on for registry distribution. Validate dependencies, targets, version and serialization locally. Do not publish.",
  "installation": "Set up Blockcn using the project's shadcn style and matching registry. Mount a minimal editor and verify slash insertion.",
  "security": "Review the Blockcn integration for unsafe rendering, upload handling, exposed credentials and missing access controls. Prioritize findings with file references.",
  "support": "Compare the project's installed dependencies and framework configuration with Blockcn's supported stack. Report incompatibilities and minimal fixes.",
  "comparison": "Evaluate Blockcn against the alternatives in this guide for my app. Explain relevant tradeoffs and migration effort.",
  "registry": "Identify the minimal registry items and dependencies for my requested features. Show the matching shadcn command and registration steps.",
  "api-reference": "Check my editor integration against the documented component props and hook options. Report mismatches with file references and suggested corrections.",
  "public-api": "Map the Blockcn APIs my project uses to their registry items and source modules. Flag missing or unsupported imports.",
  "troubleshooting": "Diagnose my Blockcn issue. Ask for any missing reproduction details, reproduce locally, isolate the cause and verify the smallest appropriate fix.",
  "updating": "Compare the installed Blockcn version stamps with the registry. Review diffs and merge only requested updates, retaining custom changes.",
  "upgrading": "Identify breaking changes relevant to my installed Blockcn version and migrate affected call sites. Preserve saved document compatibility.",
};

const reviewOnly = new Set(["agents", "support", "comparison", "security", "registry", "api-reference", "public-api"]);

export function guidePrompt(slug: string, title: string, description: string, markdown: string) {
  const task = tasks[slug] ?? `Apply the Blockcn "${title}" recipe to my project. ${description} Adapt the example to my installed editor and verify the behavior.`;
  return [
    task,
    `Read the Blockcn guide: ${markdown}`,
    inspect,
    reviewOnly.has(slug)
      ? "Report recommendations only. Do not modify files or install packages."
      : "Use the project's existing registry mapping. Install only missing items. Merge changes into the existing editor body and keep its default export if present.\n" + verify,
  ].join("\n\n");
}

type Setup = {
  framework: string;
  manager: string;
  provider: string;
  selected: { id: string; label: string; item: string }[];
  command: string;
  registryJson?: string;
  route: string;
  page: string;
  body?: string;
  docs: string;
};

export function installerPrompt(setup: Setup) {
  const { framework, manager, provider, selected, command, registryJson, route, page, body, docs } = setup;
  const has = (id: string) => selected.some(f => f.id === id);
  return [
    `Integrate Blockcn in my ${framework} app using ${manager} and ${provider}.\nRequested add-ons: ${selected.map(f => f.label + " (" + f.item + ")").join(", ") || "none, core editor only"}.`,
    inspect,
    "Check Tailwind CSS v4, shadcn initialization, the UI provider and @/* → src/* mapping. Flag conflicts before changing project conventions.",
    framework === "Vite" && "Check the Vite alias and include node alongside vite/client in tsconfig.app.json compilerOptions.types.",
    framework === "React Router" && "Use an existing registered route or register the new route in this project's router.",
    registryJson ? "Merge these registry entries into components.json without replacing existing settings:\n" + registryJson : "Use direct registry URLs. No namespace registration is needed.",
    "For a fresh install run:\n" + command + "\nFor an existing editor install only missing items and adapt the configuration below.",
    has("ai") && `Connect /api/ai to a streaming backend. Keep provider keys on the server. See ${docs}/ai.md`,
    has("media") && `Use uploadFile with the app's storage for permanent uploads. Report if uploads are temporary. See ${docs}/blocks.md`,
    has("collaboration") && `The local WebSocket URL and example room are for development. Use authenticated rooms for deployment. Verify sync and read-only behavior. See ${docs}/collaboration.md`,
    has("mentions") && `Connect fetchMentions to the app's directory. See ${docs}/recipes/mentions.md`,
    has("pages") && `Use the app's page search and navigation. See ${docs}/page-links.md`,
    has("linkPreview") && `Use an approved metadata service for rich previews. See ${docs}/link-preview.md`,
    (has("comments") || has("versions") || has("suggestions")) && "Use the signed-in user's identity in place of the demo author.",
    has("comments") && `Verify threads survive reload with the configured store or shared room. See ${docs}/comments.md`,
    has("suggestions") && `Test accepting and rejecting a suggestion. See ${docs}/suggestions.md`,
    has("versions") && `Replace the temporary version store with durable per-document storage. Verify snapshot restore. See ${docs}/versions.md`,
    body && "Starter body for src/components/block-editor-body.tsx:\n" + body,
    `Mount the editor on the requested route. Preserve existing page content. Example for ${route}:\n${page}`,
    verify + " Check that typing / shows the slash menu and exercise the requested features.",
    `Documentation: ${docs}.md`,
  ].filter(Boolean).join("\n\n");
}
