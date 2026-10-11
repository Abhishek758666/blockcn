import { useEffect, useState } from "react";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { AudioLines } from "lucide-react";
import { MediaEmptyState } from "@/components/editor/MediaEmptyState";

type MediaAlign = "left" | "center" | "right";

const ALIGN_CLASS: Record<MediaAlign, string> = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

/**
 * Audio block NodeView: empty-state upload / URL embed and a native audio
 * player.
 */
export function AudioBlockView({
  node,
  updateAttributes,
  selected,
  editor,
  getPos,
}: ReactNodeViewProps) {
  const src = node.attrs.src as string | null;
  const align = (node.attrs.align as MediaAlign | null) ?? "center";
  const background = (node.attrs.background as string | null) ?? null;
  const uploadId = (node.attrs.uploadId as string | null) ?? null;
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    setLoadError(false);
  }, [src]);

  if (!src) {
    return (
      <NodeViewWrapper as="div" contentEditable={false} className="my-1 w-full">
        <MediaEmptyState
          editor={editor}
          kind="audio"
          icon={AudioLines}
          label="Add audio"
          noun="audio"
          fileLabel="an audio file"
          placeholder="https://example.com/audio.mp3"
          selected={selected}
          uploadId={uploadId}
          getPos={getPos}
          onEmbed={(url) => updateAttributes({ src: url })}
        />
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper
      as="div"
      contentEditable={false}
      className="audio-block my-1 w-full max-w-full"
    >
      <div className={`flex w-full max-w-full ${ALIGN_CLASS[align]}`}>
        <div
          className={`w-full max-w-xl rounded-md p-2 ${
            selected ? "ring-2 ring-ring ring-offset-2" : ""
          }`}
          style={{
            backgroundColor: background ?? undefined,
          }}
        >
          <audio
            src={src}
            controls
            preload="metadata"
            className="block w-full"
            onError={() => setLoadError(true)}
            onLoadedData={() => setLoadError(false)}
          />
          {loadError ? (
            <p className="mt-2 text-xs text-destructive" role="alert">
              Couldn’t load this audio. Check the URL.
            </p>
          ) : null}
        </div>
      </div>
    </NodeViewWrapper>
  );
}
