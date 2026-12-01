import type { MouseEvent } from "react";
import { useEditorState } from "@tiptap/react";
import { MessageSquarePlus } from "lucide-react";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useEditorContext } from "../../components/editor/editorContext";
import { useMessages } from "../../components/editor/messagesContext";
import { triggerAs } from "./primitives";

/** The comments add-on's command, typed here so the shell compiles without that add-on installed. */
type OptionalCommentCommand = { startComment?: () => boolean };

function keepSelection(event: MouseEvent) {
  event.preventDefault();
}

/**
 * Opens the comments add-on's composer for the selection. The toolbar shows
 * it only when that add-on is installed; it calls the add-on's command, so the
 * shell does not import the add-on.
 */
export function CommentButton() {
  const editor = useEditorContext();
  const label = useMessages(editor).toolbar.comment;
  const enabled = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      try {
        return (current.can() as unknown as OptionalCommentCommand).startComment?.() ?? false;
      } catch {
        return false;
      }
    },
  });
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          {...triggerAs(
    <Toggle
              size="sm"
              pressed={false}
              disabled={!enabled}
              aria-label={label}
              onMouseDown={keepSelection}
              onPressedChange={() => (editor.commands as unknown as OptionalCommentCommand).startComment?.()}
            >
              <MessageSquarePlus className="size-4" />
            </Toggle>
          )}
        />
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
