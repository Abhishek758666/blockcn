import { useState } from "react";
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { Check, Copy } from "lucide-react";
import { CODE_LANGUAGES } from "@/components/editor/blocks/languages";

export function CodeBlockView({ node, updateAttributes }: NodeViewProps) {
  const language = typeof node.attrs.language === "string" ? node.attrs.language : "";
  const [copied, setCopied] = useState(false);

  return (
    <NodeViewWrapper className="code-block" data-language={language || undefined}>
      <div className="code-block-toolbar" contentEditable={false}>
        <select
          aria-label="Code language"
          value={language}
          onChange={(event) => updateAttributes({ language: event.target.value || null })}
        >
          <option value="">Plain text</option>
          {language && !CODE_LANGUAGES.includes(language as (typeof CODE_LANGUAGES)[number]) ? (
            <option value={language}>{language}</option>
          ) : null}
          {CODE_LANGUAGES.map((entry) => (
            <option key={entry} value={entry}>
              {entry}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-label="Copy code"
          onClick={() => {
            void navigator.clipboard?.writeText(node.textContent).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1200);
            });
          }}
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        </button>
      </div>
      <pre>
        <NodeViewContent />
      </pre>
    </NodeViewWrapper>
  );
}
