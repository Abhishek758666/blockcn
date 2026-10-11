import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { ChevronRight } from "lucide-react";

export function ToggleView({ node, updateAttributes }: NodeViewProps) {
  const open = node.attrs.open !== false;

  return (
    <NodeViewWrapper className="toggle" data-toggle="" data-open={open ? "true" : "false"}>
      <button
        type="button"
        className="toggle-chevron"
        contentEditable={false}
        aria-expanded={open}
        aria-label={open ? "Collapse toggle" : "Expand toggle"}
        onClick={() => updateAttributes({ open: !open })}
      >
        <ChevronRight className="size-4" />
      </button>
      <NodeViewContent className="toggle-body" />
    </NodeViewWrapper>
  );
}
