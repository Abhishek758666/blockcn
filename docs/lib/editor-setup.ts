export const features = [
  { id: "table", label: "Tables", item: "table-toolbar", module: "tableAddon" },
  { id: "media", label: "Media", item: "media-blocks", module: "mediaAddon" },
  { id: "math", label: "Math", item: "math", module: "addons/mathAddon" },
  { id: "columns", label: "Columns", item: "columns", module: "addons/columnsAddon" },
  { id: "excalidraw", label: "Whiteboard", item: "excalidraw-block", module: "excalidrawAddon" },
  { id: "toc", label: "Contents", item: "toc", module: "addons/tocAddon" },
  { id: "export", label: "Import & export", item: "export-menu" },
  { id: "ai", label: "Ask AI", item: "ai-menu", module: "ai/aiAddon" },
  { id: "collaboration", label: "Collaboration", item: "collaboration" },
];

export function installItems(selected: typeof features) {
  return selected.length === features.length
    ? ["kit"]
    : ["editor", ...selected.map(feature => feature.item)];
}

const sharedRoom = `export default function EditorBody() {
  const collaboration = useCollaboration({
    url: "ws://localhost:8001/collaboration",
    room: "example",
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
  const imports = [
    'import { Editor } from "@/components/editor/Editor";',
    'import { createBlockcnEditor } from "@/components/editor/preset";',
    'import { useEditor } from "@/components/editor/useEditor";',
    ...addons.map(f => `import { ${f.id} } from "@/components/editor/${f.module}";`),
  ];
  if (exporting) imports.push('import { ExportMenu } from "@/components/editor/ExportMenu";');
  if (shared) imports.push(
    'import { useMemo, useState } from "react";',
    'import { useCollaboration } from "@/components/editor/collaboration/useCollaboration";',
    'import { createCollaborationExtensions, createRandomCollaborationUser } from "@/components/editor/collaboration/collaborationExtensions";',
    'import { CollaborationPresence } from "@/components/editor/collaboration/CollaborationPresence";',
  );
  const calls = addons.map(f => f.id === "ai" ? 'ai({ endpoint: "/api/ai" })' : f.id + "()");
  return `"use client";

${imports.join("\n")}

const kit = createBlockcnEditor({
${shared ? "  history: false,\n" : ""}  addons: [${calls.join(", ")}],
});

${shared ? sharedRoom : `export default function EditorBody() {
  const editor = useEditor({ extensions: kit.extensions });`}
  if (!editor) return null;

  return (
    <Editor editor={editor}>
${shared ? `      <CollaborationPresence
        session={session}
        status={collaboration.status}
        connection={collaboration.connection}
        readOnly={collaboration.readOnly}
      />
` : ""}${exporting ? "      <ExportMenu />\n" : ""}      <Editor.Frame>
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
