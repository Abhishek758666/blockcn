import { useEffect, useId, useRef, useState } from "react";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import {
  ReactSketchCanvas,
  type CanvasPath,
  type ReactSketchCanvasRef,
} from "react-sketch-canvas";
import { Eraser, Pencil, Redo2, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Toggle } from "@/components/ui/toggle";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type MediaAlign = "left" | "center" | "right";

const ALIGN_CLASS: Record<MediaAlign, string> = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

const STROKE_COLORS = [
  { value: "#171717", label: "Black" },
  { value: "#fafafa", label: "White" },
  { value: "#ef4444", label: "Red" },
  { value: "#f97316", label: "Orange" },
  { value: "#eab308", label: "Yellow" },
  { value: "#22c55e", label: "Green" },
  { value: "#3b82f6", label: "Blue" },
  { value: "#8b5cf6", label: "Purple" },
  { value: "#ec4899", label: "Pink" },
];

const STROKE_WIDTHS = [2, 4, 8];

function parsePaths(value: string): CanvasPath[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? (parsed as CanvasPath[]) : [];
  } catch {
    return [];
  }
}

/**
 * Sketch block NodeView: react-sketch-canvas surface, in-block drawing tools
 * when selected, and a click overlay so the first click selects the node.
 */
export function SketchBlockView({
  node,
  updateAttributes,
  selected,
  editor,
}: ReactNodeViewProps) {
  const pathsJson = (node.attrs.paths as string | null) ?? "[]";
  const strokeColor = (node.attrs.strokeColor as string | null) ?? "#171717";
  const strokeWidth = (node.attrs.strokeWidth as number | null) ?? 4;
  const align = (node.attrs.align as MediaAlign | null) ?? "center";
  const background = (node.attrs.background as string | null) ?? null;
  const canvasRef = useRef<ReactSketchCanvasRef>(null);
  const lastWritten = useRef(pathsJson);
  const loaded = useRef(false);
  const canvasId = useId();
  const [erasing, setErasing] = useState(false);
  const editable = editor.isEditable;

  useEffect(() => {
    canvasRef.current?.eraseMode(erasing);
  }, [erasing]);

  useEffect(() => {
    if (!loaded.current) {
      loaded.current = true;
      const initial = parsePaths(pathsJson);
      if (initial.length) canvasRef.current?.loadPaths(initial);
      return;
    }
    if (pathsJson === lastWritten.current) return;
    lastWritten.current = pathsJson;
    canvasRef.current?.resetCanvas();
    const paths = parsePaths(pathsJson);
    if (paths.length) canvasRef.current?.loadPaths(paths);
  }, [pathsJson]);

  const persistPaths = (paths: CanvasPath[]) => {
    const json = JSON.stringify(paths);
    if (json === lastWritten.current) return;
    lastWritten.current = json;
    updateAttributes({ paths: json });
  };

  return (
    <NodeViewWrapper
      as="div"
      contentEditable={false}
      draggable={false}
      className="sketch-block my-1 w-full max-w-full"
    >
      <div className={`flex w-full max-w-full ${ALIGN_CLASS[align]}`}>
        <div
          className={`w-full max-w-xl overflow-hidden rounded-md border border-border ${
            selected ? "ring-2 ring-ring ring-offset-2" : ""
          }`}
          style={{ backgroundColor: background ?? undefined }}
        >
          {editable ? (
            <div
              data-sketch-interactive=""
              className="flex flex-wrap items-center gap-0.5 border-b border-border bg-popover p-1"
            >
              <ToolToggle
                label="Pen"
                pressed={!erasing}
                onPressedChange={() => setErasing(false)}
              >
                <Pencil className="size-4" />
              </ToolToggle>
              <ToolToggle
                label="Eraser"
                pressed={erasing}
                onPressedChange={() => setErasing(true)}
              >
                <Eraser className="size-4" />
              </ToolToggle>

              <Separator orientation="vertical" className="mx-0.5 h-5" />

              {STROKE_COLORS.map((color) => {
                const active = strokeColor === color.value;
                return (
                  <button
                    key={color.value}
                    type="button"
                    title={color.label}
                    aria-label={color.label}
                    aria-pressed={active}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setErasing(false);
                      updateAttributes({ strokeColor: color.value });
                    }}
                    className={`size-5 rounded-full border border-border ${
                      active ? "ring-2 ring-ring ring-offset-1" : ""
                    }`}
                    style={{ backgroundColor: color.value }}
                  />
                );
              })}

              <Separator orientation="vertical" className="mx-0.5 h-5" />

              {STROKE_WIDTHS.map((width) => (
                <ToolToggle
                  key={width}
                  label={`${width}px stroke`}
                  pressed={strokeWidth === width}
                  onPressedChange={() => updateAttributes({ strokeWidth: width })}
                >
                  <span
                    className="rounded-full bg-foreground"
                    style={{ width: width + 2, height: width + 2 }}
                  />
                </ToolToggle>
              ))}

              <Separator orientation="vertical" className="mx-0.5 h-5" />

              <ToolButton
                label="Undo"
                onClick={() => canvasRef.current?.undo()}
              >
                <Undo2 className="size-4" />
              </ToolButton>
              <ToolButton
                label="Redo"
                onClick={() => canvasRef.current?.redo()}
              >
                <Redo2 className="size-4" />
              </ToolButton>
              <ToolButton
                label="Clear canvas"
                onClick={() => canvasRef.current?.clearCanvas()}
              >
                <Trash2 className="size-4" />
              </ToolButton>
            </div>
          ) : null}

          <div
            data-sketch-interactive=""
            className="relative h-72 w-full cursor-crosshair"
            draggable={false}
            onPointerDown={(event) => event.stopPropagation()}
            onMouseDown={(event) => event.stopPropagation()}
            onDragStart={(event) => event.preventDefault()}
          >
            <ReactSketchCanvas
              ref={canvasRef}
              id={canvasId}
              width="100%"
              height="100%"
              strokeColor={strokeColor}
              strokeWidth={strokeWidth}
              eraserWidth={Math.max(8, strokeWidth * 3)}
              canvasColor={background ?? "var(--background)"}
              readOnly={!editable}
              className="size-full"
              style={{
                border: "none",
                borderRadius: 0,
                pointerEvents: "auto",
              }}
              onChange={persistPaths}
            />
          </div>
        </div>
      </div>
    </NodeViewWrapper>
  );
}

function ToolToggle({
  label,
  pressed,
  onPressedChange,
  children,
}: {
  label: string;
  pressed: boolean;
  onPressedChange: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Toggle
          size="sm"
          pressed={pressed}
          aria-label={label}
          onMouseDown={(event) => event.preventDefault()}
          onPressedChange={() => onPressedChange()}
        >
          {children}
        </Toggle>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}

function ToolButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="size-8 p-0"
          aria-label={label}
          onMouseDown={(event) => event.preventDefault()}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}
