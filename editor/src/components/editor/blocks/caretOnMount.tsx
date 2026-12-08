import { useLayoutEffect, type ComponentType } from "react";
import type { ReactNodeViewProps } from "@tiptap/react";

/**
 * A React node view attaches its editable content only after React renders it. A block inserted
 * with the caret inside (`/code`, `/callout`, `/toggle`) has the selection in the editor state, but
 * ProseMirror could not put the browser's caret into content that was not in the page yet, so the
 * next keystrokes went to the block after it. Once the view has mounted, put the caret back.
 */
export function withCaretOnMount<P extends ReactNodeViewProps>(View: ComponentType<P>) {
  function CaretOnMount(props: P) {
    const { editor, getPos, node } = props;
    useLayoutEffect(() => {
      if (editor.isDestroyed || !editor.view.hasFocus()) return;
      const pos = getPos();
      if (typeof pos !== "number") return;
      const { from, to } = editor.state.selection;
      // view.focus() writes the editor's selection to the DOM, now that the content is there.
      if (from > pos && to < pos + node.nodeSize) editor.view.focus();
      // Mount only: later renders already have their content in the page.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return <View {...props} />;
  }
  CaretOnMount.displayName = `CaretOnMount(${View.displayName || View.name || "NodeView"})`;
  return CaretOnMount;
}
