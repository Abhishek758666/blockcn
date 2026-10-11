import { useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import { Check, Copy, Download, FileCode, FileText, FileUp } from "lucide-react";
import { Button, buttonVariants } from "@/components/editor/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/editor/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/editor/ui/dropdown-menu";
import { Textarea } from "@/components/editor/ui/textarea";
import { useExport, type UseExportOptions } from "@/components/editor/useExport";

type ExportMenuProps = {
  editor: Editor;
  hooks?: UseExportOptions;
};

export function FileMenu({ editor, hooks }: ExportMenuProps) {
  const {
    exportAs,
    importFile,
    pending,
    htmlPreview,
    closeHtmlPreview,
    downloadHtmlPreview,
  } = useExport(editor, hooks);
  const [copied, setCopied] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const copyHtml = async () => {
    if (!htmlPreview) return;
    await navigator.clipboard.writeText(htmlPreview.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          className={buttonVariants({ variant: "outline" })}
          disabled={pending !== null}
        >
          <Download />
          {pending ? "Exporting…" : "File"}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuGroup>
            <DropdownMenuItem
              onSelect={() => {
                window.setTimeout(() => fileInput.current?.click(), 0);
              }}
            >
              <FileUp />
              Import…
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>Export</DropdownMenuLabel>
            <DropdownMenuItem
              disabled={pending !== null}
              onSelect={() => void exportAs("html")}
            >
              <FileCode />
              HTML
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={pending !== null}
              onSelect={() => void exportAs("markdown")}
            >
              <FileText />
              Markdown (.md)
            </DropdownMenuItem>
            {hooks?.formats?.map((format) => (
              <DropdownMenuItem
                key={format.id}
                disabled={pending !== null}
                onSelect={() => void exportAs(format.id)}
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
        accept=".md,.markdown,.html,.htm,text/markdown,text/html"
        className="hidden"
        aria-label="Import a Markdown or HTML file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void importFile(file);
        }}
      />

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

/** File menu: import Markdown or HTML, and export the document. */
export const ExportMenu = FileMenu;
