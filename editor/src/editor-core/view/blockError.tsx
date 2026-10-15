import { Extension, type Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { Component, Fragment, type ComponentType, type ReactNode } from "react";
import { getMessages } from "../i18n/I18n";

/** Called when a React node view throws. The node's document data is left as it was. */
export type BlockErrorHandler = (error: Error, node: PMNode) => void;

export const BlockError = Extension.create<{ onBlockError?: BlockErrorHandler }>({
  name: "blockError",
  addOptions() {
    return { onBlockError: undefined };
  },
});

function reportBlockError(editor: Editor, error: unknown, node: PMNode): Error {
  const caught = error instanceof Error ? error : new Error(String(error));
  const extension = editor.extensionManager.extensions.find((item) => item.name === "blockError");
  const handler = extension?.options.onBlockError as BlockErrorHandler | undefined;
  handler?.(caught, node);
  return caught;
}

type BoundaryProps = { editor: Editor; node: PMNode; children: ReactNode };
type BoundaryState = { error: Error | null; attempt: number };

const buttonClass =
  "rounded-md border border-border bg-background px-2 py-1 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

class BlockErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null, attempt: 0 };

  static getDerivedStateFromError(error: Error): Partial<BoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error) {
    reportBlockError(this.props.editor, error, this.props.node);
  }

  retry = () => {
    this.setState((state) => ({ error: null, attempt: state.attempt + 1 }));
  };

  copy = () => {
    const json = JSON.stringify(this.props.node.toJSON(), null, 2);
    const write = navigator.clipboard?.writeText.bind(navigator.clipboard);
    if (write) void write(json).catch(() => {});
  };

  render() {
    if (!this.state.error) {
      return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
    }
    const messages = getMessages(this.props.editor).blockError;
    return (
      <NodeViewWrapper
        className="block-error my-1 rounded-md border border-border p-2 text-sm"
        data-block-error=""
      >
        <p>{messages.failed}</p>
        <div className="mt-2 flex gap-2">
          <button type="button" className={buttonClass} onClick={this.retry}>
            {messages.retry}
          </button>
          <button type="button" className={buttonClass} onClick={this.copy}>
            {messages.copy}
          </button>
        </div>
      </NodeViewWrapper>
    );
  }
}

/** Catches a throw from a React node view and leaves the rest of the editor mounted. */
export function withBlockBoundary<P extends ReactNodeViewProps>(View: ComponentType<P>) {
  function Boundaried(props: P) {
    return (
      <BlockErrorBoundary editor={props.editor} node={props.node}>
        <View {...props} />
      </BlockErrorBoundary>
    );
  }
  Boundaried.displayName = `BlockBoundary(${View.displayName || View.name || "NodeView"})`;
  return Boundaried;
}
