import { useRef, useState } from "react";
import { useEditorContext } from "../../components/editor/editorContext";
import { useMessages } from "../../components/editor/messagesContext";
import { format } from "../../editor-core/i18n/messages";
import type { Editor } from "@tiptap/core";
import { Check, ClipboardPaste, Copy, Download, FileCode, FileText, FileType, FileUp, Printer } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { useExport, type UseExportOptions } from "./useExport";
import { triggerAs } from "./primitives";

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
    <DropdownMenuTrigger
      className={buttonVariants({ variant: "outline", size: iconOnly ? "icon-lg" : "default" })}
      disabled={pending !== null}
      aria-label={iconOnly ? triggerLabel : undefined}
    >
      <Download />
      {iconOnly ? <span className="sr-only">{triggerLabel}</span> : triggerLabel}
    </DropdownMenuTrigger>
  );

  return (
    <>
      <DropdownMenu>
        {iconOnly ? (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger {...triggerAs(trigger)} />
              <TooltipContent>{triggerLabel}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : (
          trigger
        )}
        <DropdownMenuContent align={iconOnly ? "start" : "end"} className="w-48">
          <DropdownMenuGroup>
            <DropdownMenuItem
              onClick={() => {
                window.setTimeout(() => fileInput.current?.click(), 0);
              }}
            >
              <FileUp />
              {messages.import}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void importClipboard()}>
              <ClipboardPaste />
              {messages.paste}
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>{messages.export}</DropdownMenuLabel>
            <DropdownMenuItem
              disabled={pending !== null}
              onClick={() => void exportAs("html")}
            >
              <FileCode />
              {messages.html}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={pending !== null}
              onClick={() => void exportAs("markdown")}
            >
              <FileText />
              {messages.markdown}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={pending !== null}
              onClick={() => void exportAs("docx")}
            >
              <FileType />
              {messages.word}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={pending !== null}
              onClick={() => void exportAs("pdf")}
            >
              <Printer />
              {messages.pdf}
            </DropdownMenuItem>
            {hooks?.formats?.map((format) => (
              <DropdownMenuItem
                key={format.id}
                disabled={pending !== null}
                onClick={() => void exportAs(format.id)}
              >
                <FileText />
                {format.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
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

      <Dialog
        open={importReport !== null}
        onOpenChange={(open) => {
          if (!open) closeImport();
        }}
      >
        <DialogContent>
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
        </DialogContent>
      </Dialog>

      <Dialog
        open={htmlPreview !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCopied(false);
            closeHtmlPreview();
          }
        }}
      >
        <DialogContent className="sm:max-w-3xl">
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
        </DialogContent>
      </Dialog>
    </>
  );
}

/** File menu: import Markdown, HTML, or Word after a report, and export or print the document. */
export const ExportMenu = FileMenu;
