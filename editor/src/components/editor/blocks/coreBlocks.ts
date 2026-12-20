import { ReactNodeViewRenderer } from "@tiptap/react";
import { Callout } from "../../../editor-core/schema/callout";
import { codeBlockWithView } from "../../../editor-core/schema/codeBlock";
import { ToggleBlock } from "../../../editor-core/schema/toggleBlock";
import { withBlockBoundary } from "../../../components/editor/blockErrorBoundary";
import { withCaretOnMount } from "./caretOnMount";
import { CalloutView } from "./CalloutView";
import { CodeBlockView } from "./CodeBlockView";
import { ToggleView } from "./ToggleView";

/** React node views for the core blocks. The schema itself lives in editor-core. */
export const codeBlockExtension = codeBlockWithView(
  () => ReactNodeViewRenderer(withBlockBoundary(withCaretOnMount(CodeBlockView)), { selectedOnTextSelection: true }),
);

export const calloutExtension = Callout.extend({
  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(withCaretOnMount(CalloutView)), { selectedOnTextSelection: true });
  },
});

export const toggleExtension = ToggleBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(withCaretOnMount(ToggleView)));
  },
});
