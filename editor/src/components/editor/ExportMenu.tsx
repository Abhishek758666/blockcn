"use client";

import { useRef, useState } from "react";
import { useEditorContext } from "../../components/editor/editorContext";
import { useMessages } from "../../components/editor/messagesContext";
import { format } from "../../editor-core/i18n/messages";
import type { Editor } from "@tiptap/core";
import { Check, ClipboardPaste, Copy, Download, FileCode, FileText, FileType, FileUp, Printer } from "lucide-react";
import { useExport, type UseExportOptions } from "./useExport";
import {
  Button,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EditorDialog,
  Menu,
  MenuGroup,
  MenuItem,
  MenuSeparator,
  Textarea,
} from "./kit";

type ExportMenuProps = {
  /** Defaults to the editor from the surrounding `Editor`. */
  editor?: Editor;
  hooks?: UseExportOptions;
  /** Icon button with a tooltip, instead of the labeled trigger. */
  iconOnly?: boolean;
};

function FileMenu({ editor: editorProp, hooks, iconOnly = false }: ExportMenuProps) {
  const editor = useEditorContext(editorProp);
  const {
    exportAs,
    importFile,
    importClipboard,
    importReport,
    closeImport,
    confirmImport,
    pending,
    htmlPreview,
    closeHtmlPreview,
    downloadHtmlPreview,
  } = useExport(editor, hooks);
  const messages = useMessages(editor).exportMenu;
  const [copied, setCopied] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const copyHtml = async () => {
    if (!htmlPreview) return;
    await navigator.clipboard.writeText(htmlPreview.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const triggerLabel = pending ? messages.exporting : messages.trigger;
  const trigger = (
    <Button
      variant="outline"
      size={iconOnly ? "icon-lg" : "default"}
      disabled={pending !== null}
      aria-label={iconOnly ? triggerLabel : undefined}
    >
      <Download />
      {iconOnly ? <span className="sr-only">{triggerLabel}</span> : triggerLabel}
    </Button>
  );

  return (
    <>
      <Menu trigger={trigger} tooltip={iconOnly ? triggerLabel : undefined} align={iconOnly ? "start" : "end"} className="w-48">
        <MenuGroup>
          <MenuItem
            onSelect={() => {
              window.setTimeout(() => fileInput.current?.click(), 0);
            }}
          >
            <FileUp />
            {messages.import}
          </MenuItem>
          <MenuItem onSelect={() => void importClipboard()}>
            <ClipboardPaste />
            {messages.paste}
          </MenuItem>
        </MenuGroup>
        <MenuSeparator />
        <MenuGroup label={messages.export}>
          <MenuItem disabled={pending !== null} onSelect={() => void exportAs("html")}>
            <FileCode />
            {messages.html}
          </MenuItem>
          <MenuItem disabled={pending !== null} onSelect={() => void exportAs("markdown")}>
            <FileText />
            {messages.markdown}
          </MenuItem>
          <MenuItem disabled={pending !== null} onSelect={() => void exportAs("docx")}>
            <FileType />
            {messages.word}
          </MenuItem>
          <MenuItem disabled={pending !== null} onSelect={() => void exportAs("pdf")}>
            <Printer />
            {messages.pdf}
          </MenuItem>
          {hooks?.formats?.map((format) => (
            <MenuItem key={format.id} disabled={pending !== null} onSelect={() => void exportAs(format.id)}>
              <FileText />
              {format.label}
            </MenuItem>
          ))}
        </MenuGroup>
      </Menu>
      <input
        ref={fileInput}
        type="file"
        accept=".md,.markdown,.html,.htm,.docx,text/markdown,text/html,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        aria-label={messages.importLabel}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void importFile(file);
        }}
      />

      <EditorDialog
        open={importReport !== null}
        onOpenChange={(open) => {
          if (!open) closeImport();
        }}
      >
        <DialogHeader>
          <DialogTitle>{messages.importTitle}</DialogTitle>
          <DialogDescription>
            {format(messages.importDescription, {
              blocks: importReport?.blocks ?? 0,
              unknown: importReport?.unknown ?? 0,
              images: importReport?.images ?? 0,
            })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={closeImport}>
            {messages.cancel}
          </Button>
          <Button variant="outline" onClick={() => void confirmImport("insert")}>
            {messages.insert}
          </Button>
          <Button onClick={() => void confirmImport("replace")}>
            {messages.replace}
          </Button>
        </DialogFooter>
      </EditorDialog>

      <EditorDialog
        open={htmlPreview !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCopied(false);
            closeHtmlPreview();
          }
        }}
        className="sm:max-w-3xl"
      >
        <DialogHeader>
          <DialogTitle>{messages.htmlTitle}</DialogTitle>
          <DialogDescription>
            {format(messages.htmlDescription, { title: htmlPreview?.title ?? messages.thisDocument })}
          </DialogDescription>
        </DialogHeader>
        <Textarea
          readOnly
          value={htmlPreview?.content ?? ""}
          spellCheck={false}
          className="field-sizing-fixed min-h-80 max-h-[min(60vh,32rem)] resize-y overflow-auto font-mono text-xs leading-relaxed"
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => void copyHtml()}>
            {copied ? <Check /> : <Copy />}
            {copied ? messages.copied : messages.copy}
          </Button>
          <Button onClick={downloadHtmlPreview}>
            <Download />
            {messages.download}
          </Button>
        </DialogFooter>
      </EditorDialog>
    </>
  );
}

/** File menu: import Markdown, HTML, or Word after a report, and export or print the document. */
export const ExportMenu = FileMenu;
