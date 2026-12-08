"use client";

import { useEffect, useState } from "react";
import { useMessages } from "../../components/editor/messagesContext";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { AudioLines } from "./icons";
import { MediaEmptyState } from "./MediaEmptyState";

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
  const messages = useMessages(editor);
  const src = node.attrs.src as string | null;
  const align = (node.attrs.align as MediaAlign | null) ?? "center";
  const background = (node.attrs.background as string | null) ?? null;
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a new src clears the previous load error
    setLoadError(false);
  }, [src]);

  if (!src) {
    return (
      <NodeViewWrapper as="div" contentEditable={false} className="my-1 w-full">
        <MediaEmptyState
          editor={editor}
          kind="audio"
          icon={AudioLines}
          label={messages.media.kinds.audio.add}
          noun={messages.media.kinds.audio.noun}
          fileLabel={messages.media.kinds.audio.file}
          placeholder={messages.media.kinds.audio.placeholder}
          selected={selected}
          uploadAttrs={node.attrs}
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
          className={`w-full rounded-md p-2 ${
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
              {messages.media.loadFailed.audio}
            </p>
          ) : null}
        </div>
      </div>
    </NodeViewWrapper>
  );
}
