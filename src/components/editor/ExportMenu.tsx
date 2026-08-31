import { useState } from "react";
import type { Editor } from "@tiptap/core";
import { Check, Copy, Download, FileCode, FileText, FileType } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { useExport, type UseExportOptions } from "@/components/editor/useExport";

type ExportMenuProps = {
  editor: Editor;
  hooks?: UseExportOptions;
};

export function ExportMenu({ editor, hooks }: ExportMenuProps) {
  const {
    exportAs,
    pending,
    htmlPreview,
    closeHtmlPreview,
    downloadHtmlPreview,
  } = useExport(editor, hooks);
  const [copied, setCopied] = useState(false);

  const copyHtml = async () => {
    if (!htmlPreview) return;
    await navigator.clipboard.writeText(htmlPreview.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" disabled={pending !== null}>
            <Download />
            {pending === "pdf" ? "Exporting PDF…" : "Export"}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Document</DropdownMenuLabel>
            <DropdownMenuItem
              disabled={pending !== null}
              onSelect={() => void exportAs("pdf")}
            >
              <FileType />
              PDF
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={pending !== null}
              onSelect={() => void exportAs("html")}
            >
              <FileCode />
              HTML
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>Markdown</DropdownMenuLabel>
            <DropdownMenuItem
              disabled={pending !== null}
              onSelect={() => void exportAs("markdown")}
            >
              <FileText />
              Markdown (.md)
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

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
            <DialogTitle>HTML export</DialogTitle>
            <DialogDescription>
              Inline-styled markup for {htmlPreview?.title ?? "this document"}.
              Copy it or download the file.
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
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button onClick={downloadHtmlPreview}>
              <Download />
              Download .html
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
