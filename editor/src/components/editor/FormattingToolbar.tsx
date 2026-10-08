import { useState } from "react";
import type { Editor } from "@tiptap/core";
import { BubbleMenu } from "@tiptap/react/menus";
import { NodeSelection } from "@tiptap/pm/state";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Italic,
  Link2,
  Sparkles,
  Strikethrough,
  Highlighter,
  Palette,
} from "lucide-react";
import { Toggle, toggleVariants } from "@/components/editor/ui/toggle";
import { Separator } from "@/components/editor/ui/separator";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/editor/ui/popover";
import { Input } from "@/components/editor/ui/input";
import { Button } from "@/components/editor/ui/button";
import { normalizeLinkHref } from "@/lib/mediaUrl";
import { isEditorLocked } from "@/editor-core/lock/EditorLock";

interface FormattingToolbarProps {
  editor: Editor;
  /** Renders the "Ask AI" button when provided — omit if ai-menu isn't installed. */
  onAskAI?: () => void;
}

function shouldShowTextToolbar({
  editor,
  state,
}: {
  editor: Editor;
  state: Editor["state"];
}) {
  if (!editor.isEditable || state.selection.empty) return false;
  if (isEditorLocked(state)) return false;
  // Node selections (image, etc.) get their own toolbars.
  if (state.selection instanceof NodeSelection) return false;
  if (
    editor.isActive("image") ||
    editor.isActive("videoBlock") ||
    editor.isActive("audioBlock") ||
    editor.isActive("fileBlock") ||
    editor.isActive("linkBlock") ||
    editor.isActive("excalidrawBlock") ||
    editor.isActive("codeBlock")
  )
    return false;
  return true;
}

/**
 * Floating toolbar shown on text selection, positioned by Tiptap's
 * BubbleMenu (it owns the floating-ui positioning/flip/shift logic
 * internally) — all we own here is the shadcn-styled contents.
 */
export function FormattingToolbar({ editor, onAskAI }: FormattingToolbarProps) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkDraft, setLinkDraft] = useState("");

  const applyLink = () => {
    const next = normalizeLinkHref(linkDraft);
    if (next) {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: next })
        .run();
    } else {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    }
    setLinkDraft("");
    setLinkOpen(false);
  };

  return (
    <BubbleMenu
      editor={editor}
      options={{ placement: "top" }}
      shouldShow={shouldShowTextToolbar}
      className="flex items-center gap-0.5 rounded-lg border border-border bg-popover p-1 shadow-md"
    >
      {onAskAI && (
        <>
          <Toggle
            size="sm"
            pressed={false}
            aria-label="Ask AI"
            onPressedChange={onAskAI}
          >
            <Sparkles className="size-4 text-primary" />
            Ask AI
          </Toggle>

          <Separator orientation="vertical" className="mx-0.5 h-5" />
        </>
      )}

      <Toggle
        size="sm"
        pressed={editor.isActive("bold")}
        onPressedChange={() => editor.chain().focus().toggleBold().run()}
        aria-label="Bold"
      >
        <Bold className="size-4" />
      </Toggle>
      <Toggle
        size="sm"
        pressed={editor.isActive("italic")}
        onPressedChange={() => editor.chain().focus().toggleItalic().run()}
        aria-label="Italic"
      >
        <Italic className="size-4" />
      </Toggle>
      <Toggle
        size="sm"
        pressed={editor.isActive("strike")}
        onPressedChange={() => editor.chain().focus().toggleStrike().run()}
        aria-label="Strikethrough"
      >
        <Strikethrough className="size-4" />
      </Toggle>
      <Toggle
        size="sm"
        pressed={editor.isActive("code")}
        onPressedChange={() => editor.chain().focus().toggleCode().run()}
        aria-label="Inline code"
      >
        <Code className="size-4" />
      </Toggle>

      <Separator orientation="vertical" className="mx-0.5 h-5" />

      <Toggle
        size="sm"
        pressed={editor.isActive({ textAlign: "left" })}
        onPressedChange={() =>
          editor.chain().focus().setTextAlign("left").run()
        }
      >
        <AlignLeft className="size-4" />
      </Toggle>

      <Toggle
        size="sm"
        pressed={editor.isActive({ textAlign: "center" })}
        onPressedChange={() =>
          editor.chain().focus().setTextAlign("center").run()
        }
      >
        <AlignCenter className="size-4" />
      </Toggle>

      <Toggle
        size="sm"
        pressed={editor.isActive({ textAlign: "right" })}
        onPressedChange={() =>
          editor.chain().focus().setTextAlign("right").run()
        }
      >
        <AlignRight className="size-4" />
      </Toggle>

      <Separator orientation="vertical" className="mx-0.5 h-5" />

      {/* text color popover */}
      <Popover>
        <PopoverTrigger
          className={toggleVariants({ size: "sm" })}
          aria-label="Text color"
          aria-pressed={!!editor.getAttributes("textStyle").color}
        >
          <Palette className="size-4" />
        </PopoverTrigger>

        <PopoverContent className="w-56 p-3">
          <div className="space-y-3">
            <div className="grid grid-cols-7 gap-2">
              {[
                "#000000",
                "#ef4444",
                "#f97316",
                "#eab308",
                "#22c55e",
                "#3b82f6",
                "#8b5cf6",
              ].map((color) => (
                <button
                  key={color}
                  type="button"
                  className="h-6 w-6 rounded-full border transition hover:scale-110"
                  style={{ backgroundColor: color }}
                  onClick={() => editor.chain().focus().setColor(color).run()}
                />
              ))}
            </div>

            <Separator />

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm">Custom</span>

              <input
                type="color"
                value={editor.getAttributes("textStyle").color ?? "#000000"}
                className="h-8 w-12 cursor-pointer rounded border bg-transparent p-0"
                onChange={(e) =>
                  editor.chain().focus().setColor(e.target.value).run()
                }
                onMouseDown={(e) => e.preventDefault()}
              />
            </div>

            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => editor.chain().focus().unsetColor().run()}
            >
              Clear color
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      <Separator orientation="vertical" className="mx-0.5 h-5" />

      {/* highlight popover */}
      <Popover>
        <PopoverTrigger
          className={toggleVariants({ size: "sm" })}
          aria-label="Highlight"
          onMouseDown={(e) => e.preventDefault()}
        >
          <Highlighter className="size-4" />
        </PopoverTrigger>

        <PopoverContent className="w-56 p-3">
          <div className="space-y-3">
            <div className="grid grid-cols-5 gap-2">
              {["#fef08a", "#86efac", "#93c5fd", "#f9a8d4", "#fde68a"].map(
                (color) => (
                  <button
                    key={color}
                    type="button"
                    className="h-6 w-6 rounded-full border transition hover:scale-110"
                    style={{ backgroundColor: color }}
                    onClick={() =>
                      editor.chain().focus().setHighlight({ color }).run()
                    }
                  />
                ),
              )}
            </div>

            <Separator />

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm">Custom</span>

              <input
                type="color"
                defaultValue="#ffff00"
                className="h-8 w-12 cursor-pointer rounded border bg-transparent p-0"
                onMouseDown={(e) => e.preventDefault()}
                onChange={(e) =>
                  editor
                    .chain()
                    .focus()
                    .setHighlight({ color: e.target.value })
                    .run()
                }
              />
            </div>

            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => editor.chain().focus().unsetHighlight().run()}
            >
              Clear highlight
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <Separator orientation="vertical" className="mx-0.5 h-5" />

      <Popover
        open={linkOpen}
        onOpenChange={(open) => {
          setLinkOpen(open);
          if (open) setLinkDraft(editor.getAttributes("link").href ?? "");
        }}
      >
        <PopoverTrigger
          className={toggleVariants({ size: "sm" })}
          aria-pressed={editor.isActive("link")}
          aria-label="Link"
        >
          <Link2 className="size-4" />
        </PopoverTrigger>
        <PopoverContent className="w-72" align="start">
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Link</p>
            <Input
              autoFocus
              placeholder="https://example.com"
              value={linkDraft}
              onChange={(e) => setLinkDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyLink();
                }
              }}
            />
            <Button size="sm" onClick={applyLink}>
              {linkDraft.trim() ? "Apply" : "Remove link"}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </BubbleMenu>
  );
}
