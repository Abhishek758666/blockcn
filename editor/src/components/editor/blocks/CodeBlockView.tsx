"use client";

import { useEffect, useState } from "react";
import { highlightWhenLoaded } from "./codeLanguages";
import { cleanFilename, cleanHighlight, parseHighlightLines } from "./codeAttrs";
import { useMessages } from "../../../components/editor/messagesContext";
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { Check, Copy, Hash, WrapText } from "lucide-react";
import { CODE_LANGUAGES } from "./languages";

function attrString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function CodeBlockView({ node, updateAttributes, editor, getPos, selected }: NodeViewProps) {
  const messages = useMessages(editor).code;
  const language = attrString(node.attrs.language);
  const filename = attrString(node.attrs.filename);
  const highlight = attrString(node.attrs.highlightLines);
  const lineNumbers = node.attrs.lineNumbers === true;
  const wordWrap = node.attrs.wordWrap === true;
  const lines = node.textContent.split("\n");
  const highlighted = parseHighlightLines(highlight, lines.length);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    highlightWhenLoaded(editor, getPos, language);
  }, [editor, getPos, language]);

  return (
    <NodeViewWrapper
      className="code-block"
      data-language={language || undefined}
      data-line-numbers={lineNumbers || undefined}
      data-word-wrap={wordWrap || undefined}
      data-highlight={highlight || undefined}
    >
      <div className="code-block-toolbar" contentEditable={false} data-export="hide">
        {selected ? (
          <input
            aria-label={messages.filename}
            value={filename}
            translate="no"
            spellCheck={false}
            onChange={(event) => updateAttributes({ filename: cleanFilename(event.target.value) })}
          />
        ) : null}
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
            <option key={entry} value={entry} translate="no">
              {entry}
            </option>
          ))}
        </select>
        {selected ? (
          <>
            <button
              type="button"
              aria-label={messages.lineNumbers}
              aria-pressed={lineNumbers}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => updateAttributes({ lineNumbers: !lineNumbers })}
            >
              <Hash className="size-3.5" />
            </button>
            <button
              type="button"
              aria-label={messages.wrap}
              aria-pressed={wordWrap}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => updateAttributes({ wordWrap: !wordWrap })}
            >
              <WrapText className="size-3.5" />
            </button>
            <input
              aria-label={messages.highlight}
              value={highlight}
              placeholder={messages.highlightPlaceholder}
              translate="no"
              spellCheck={false}
              onChange={(event) => updateAttributes({ highlightLines: cleanHighlight(event.target.value) })}
            />
          </>
        ) : null}
        <button
          type="button"
          aria-label={messages.copy}
          onMouseDown={(event) => event.preventDefault()}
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
      <div className="code-block-body">
        {lineNumbers || highlighted.size > 0 ? (
          <div className="code-gutter" aria-hidden="true">
            {lines.map((_, index) => (
              <span key={index} className={highlighted.has(index + 1) ? "is-highlighted" : undefined}>
                {lineNumbers ? index + 1 : ""}
              </span>
            ))}
          </div>
        ) : null}
        <pre>
          <NodeViewContent />
        </pre>
      </div>
    </NodeViewWrapper>
  );
}
