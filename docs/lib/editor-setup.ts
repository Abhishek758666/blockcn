export const features = [
  { id: "table", label: "Tables", item: "table-toolbar", module: "tableAddon" },
  { id: "media", label: "Media", item: "media-blocks", module: "mediaAddon" },
  { id: "math", label: "Math", item: "math", module: "addons/mathAddon" },
  { id: "columns", label: "Columns", item: "columns", module: "addons/columnsAddon" },
  { id: "excalidraw", label: "Whiteboard", item: "excalidraw-block", module: "excalidrawAddon" },
  { id: "toc", label: "Contents", item: "toc", module: "addons/tocAddon" },
  { id: "export", label: "Import & export", item: "export-menu" },
  { id: "ai", label: "Ask AI", item: "ai-menu", module: "ai/aiAddon" },
  { id: "mentions", label: "Mentions", item: "mentions", module: "addons/mentionsAddon" },
  { id: "pages", label: "Page links", item: "pages", module: "pages/pagesAddon" },
  { id: "linkPreview", label: "Link previews", item: "link-preview", module: "linkPreview/linkPreviewAddon" },
  { id: "comments", label: "Comments", item: "comments", module: "comments/commentsAddon" },
  { id: "suggestions", label: "Suggestions", item: "suggestions", module: "suggestions/suggestionsAddon" },
  { id: "versions", label: "Version history", item: "versions", module: "versions/versionsAddon" },
  { id: "collaboration", label: "Collaboration", item: "collaboration" },
];

export function installItems(selected: typeof features) {
  return selected.length === features.length
    ? ["editor", "all"]
    : ["editor", ...selected.map(feature => feature.item)];
}

const sharedRoom = (versions: boolean) => `export default function EditorBody() {
  const collaboration = useCollaboration({
    url: "ws://localhost:8001/collaboration",
    room: "example",${versions ? "\n    gc: false," : ""}
  });
  const [user] = useState(createRandomCollaborationUser);
  if (!collaboration.session) return null;
  return <Room collaboration={collaboration} user={user} session={collaboration.session} />;
}

function Room({ collaboration, user, session }: {
  collaboration: ReturnType<typeof useCollaboration>;
  user: ReturnType<typeof createRandomCollaborationUser>;
  session: NonNullable<ReturnType<typeof useCollaboration>["session"]>;
}) {
  const extensions = useMemo(() => [
    ...kit.extensions,
    ...createCollaborationExtensions(session, user),
  ], [session, user]);
  const editable = !collaboration.readOnly && collaboration.connection !== "unauthorized";
  const editor = useEditor({ extensions, editable, content: "" });`;

export function editorBody(ids: string[]) {
  const addons = features.filter(f => f.module && ids.includes(f.id));
  const shared = ids.includes("collaboration");
  const exporting = ids.includes("export");
  const suggestions = ids.includes("suggestions");
  const versions = ids.includes("versions");
  const imports = [
    'import { Editor } from "@/components/editor/Editor";',
    'import { createBlockcnEditor } from "@/components/editor/preset";',
    'import { useEditor } from "@/components/editor/useEditor";',
    ...addons.map(f => `import { ${f.id} } from "@/components/editor/${f.module}";`),
  ];
  if (suggestions) imports.push('import { SuggestionModeToggle } from "@/components/editor/suggestions/SuggestionModeToggle";');
  if (versions) imports.push(
    'import { HistoryPanel } from "@/components/editor/versions/HistoryPanel";',
    'import { createMemoryVersionStore } from "@/components/editor/versions/versionStore";',
  );
  if (exporting) imports.push('import { ExportMenu } from "@/components/editor/ExportMenu";');
  if (shared) imports.push(
    'import { useMemo, useState } from "react";',
    'import { useCollaboration } from "@/components/editor/collaboration/useCollaboration";',
    'import { createCollaborationExtensions, createRandomCollaborationUser } from "@/components/editor/collaboration/collaborationExtensions";',
    'import { CollaborationPresence } from "@/components/editor/collaboration/CollaborationPresence";',
  );
  const factories: Record<string, string> = {
    ai: 'ai({ endpoint: "/api/ai" })',
    mentions: 'mentions({ fetchMentions: query => [{ id: "demo", label: "Alex" }].filter(person => person.label.toLowerCase().includes(query.toLowerCase())) })',
    pages: 'pages({ fetchPages: query => [{ id: "home", title: "Home" }].filter(page => page.title.toLowerCase().includes(query.toLowerCase())) })',
    linkPreview: 'linkPreview({ fetchMetadata: async url => ({ title: new URL(url).hostname }) })',
    comments: 'comments({ getCurrentUser })',
    suggestions: 'suggestions({ getCurrentUser, chrome: false })',
    versions: 'versions({ getCurrentUser, chrome: false, storage: () => createMemoryVersionStore() })',
  };
  const calls = addons.map(f => factories[f.id] ?? f.id + "()");
  const needsUser = ids.some(id => ["comments", "suggestions", "versions"].includes(id));
  const controls = [
    shared && `        <CollaborationPresence
          className="flex-wrap sm:me-auto"
          session={session}
          status={collaboration.status}
          connection={collaboration.connection}
          readOnly={collaboration.readOnly}
        />`,
    suggestions && (shared ? "        {editable && <SuggestionModeToggle />}" : "        <SuggestionModeToggle />"),
    versions && (shared ? "        {editable && <HistoryPanel />}" : "        <HistoryPanel />"),
    exporting && "        <ExportMenu />",
  ].filter(Boolean);
  const header = controls.length ? `      <div className="flex flex-wrap items-center justify-start gap-2 border-b px-4 py-3 sm:justify-end sm:px-8">
${controls.join("\n")}
      </div>
` : "";
  return `"use client";

${imports.join("\n")}

${needsUser ? 'const getCurrentUser = () => ({ id: "demo", name: "Demo user" });\n\n' : ""}const kit = createBlockcnEditor({
${shared ? "  history: false,\n" : ""}  addons: [${calls.length ? "\n    " + calls.join(",\n    ") + ",\n  " : ""}],
});

${shared ? sharedRoom(ids.includes("versions")) : `export default function EditorBody() {
  const editor = useEditor({ extensions: kit.extensions });`}
  if (!editor) return null;

  return (
    <Editor editor={editor} className="mx-auto block w-full min-w-0 max-w-4xl bg-background text-foreground">
${header}      <Editor.Frame className="pe-4 pt-6 pb-24 md:pe-14 md:pt-10">
        <Editor.Content />
        <Editor.Chrome>
          <Editor.SideMenu />
          ${ids.includes("ai") ? `<Editor.FormattingToolbar onAskAI={() => {
            const { from, to } = editor.state.selection;
            editor.commands.openAskAI({ mode: "selection", from, to });
          }} />` : "<Editor.FormattingToolbar />"}
          {kit.chrome}
        </Editor.Chrome>
      </Editor.Frame>
      <Editor.Outline />
    </Editor>
  );
}`;
}

export const providers = { base: "Base UI", radix: "Radix", aria: "React Aria" };
export type Provider = keyof typeof providers;

export function providerRegistry(registry: string, provider: Provider) {
  return {
    namespace: `@blockcn-${provider}`,
    url: `${registry}/${provider}/{name}.json`,
  };
}

export function registryConfig(registry: string, selected?: Provider) {
  const registries: Record<string, string> = { "@blockcn": registry + "/{style}/{name}.json" };
  for (const provider of selected ? [selected] : Object.keys(providers) as Provider[]) {
    const { namespace, url } = providerRegistry(registry, provider);
    registries[namespace] = url;
  }
  return JSON.stringify({ registries }, null, 2);
}
