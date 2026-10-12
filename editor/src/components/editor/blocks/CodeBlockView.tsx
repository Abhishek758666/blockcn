import { useEffect, useState } from "react";
import { highlightWhenLoaded } from "./codeLanguages";
import { useMessages } from "../../../editor-core/i18n/context";
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { Check, Copy } from "lucide-react";
import { CODE_LANGUAGES } from "./languages";

export function CodeBlockView({ node, updateAttributes, editor, getPos }: NodeViewProps) {
  const messages = useMessages(editor).code;
  const language = typeof node.attrs.language === "string" ? node.attrs.language : "";
  const [copied, setCopied] = useState(false);
  // Grammars outside the built-in set load on first use.
  useEffect(() => {
    highlightWhenLoaded(editor, getPos, language);
  }, [editor, getPos, language]);

  return (
    <NodeViewWrapper className="code-block" data-language={language || undefined}>
      <div className="code-block-toolbar" contentEditable={false}>
        <select
          aria-label={messages.language}
          value={language}
          onChange={(event) => updateAttributes({ language: event.target.value || null })}
        >
          <option value="">{messages.plainText}</option>
          {language && !CODE_LANGUAGES.includes(language as (typeof CODE_LANGUAGES)[number]) ? (
            <option value={language} translate="no">
              {language}
            </option>
          ) : null}
          {CODE_LANGUAGES.map((entry) => (
            // Language identifiers, not prose: not translated.
            <option key={entry} value={entry} translate="no">
              {entry}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-label={messages.copy}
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
