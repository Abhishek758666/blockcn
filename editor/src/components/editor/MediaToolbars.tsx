import { useEditorContext } from "@/editor-core/context";
import { MediaToolbar } from "@/components/editor/MediaToolbar";

const MEDIA_NODE_TYPES = [
  "image",
  "videoBlock",
  "audioBlock",
  "fileBlock",
  "linkBlock",
] as const;

/** Renders every media block's floating toolbar, reading the editor from `Editor.Root` context. */
export function MediaToolbars() {
  const editor = useEditorContext();
  return (
    <>
      {MEDIA_NODE_TYPES.map((nodeType) => (
        <MediaToolbar key={nodeType} editor={editor} nodeType={nodeType} />
      ))}
    </>
  );
}
