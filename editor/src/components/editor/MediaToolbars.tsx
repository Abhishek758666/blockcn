import type { Editor } from "@tiptap/core";
import { useEditorContext } from "@/editor-core/context";
import { MediaToolbar } from "@/components/editor/MediaToolbar";
import { MediaUploadNotices } from "@/components/editor/MediaUploadNotices";

const MEDIA_NODE_TYPES = [
  "image",
  "videoBlock",
  "audioBlock",
  "fileBlock",
  "linkBlock",
] as const;

/** Renders every media block's floating toolbar, plus upload notices. `editor` overrides the `Editor` context. */
export function MediaToolbars({ editor }: { editor?: Editor } = {}) {
  const resolved = useEditorContext(editor);
  return (
    <>
      {MEDIA_NODE_TYPES.map((nodeType) => (
        <MediaToolbar key={nodeType} editor={resolved} nodeType={nodeType} />
      ))}
      <MediaUploadNotices editor={resolved} />
    </>
  );
}
