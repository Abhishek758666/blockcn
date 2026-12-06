"use client";

import { useMessages } from "../../../components/editor/messagesContext";
import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { Maximize2, X } from "lucide-react";
import type { ExcalidrawProps } from "@excalidraw/excalidraw/types";
import { cn } from "@/lib/utils";
import { LazyMount } from "../../../components/editor/LazyMount";
import { buttonVariants, DialogDescription, DialogTitle, EditorDialog, TriggerButton } from "../kit";
import { useDirection } from "../useDirection";
import {
  ALIGN_CLASS,
  parseScene,
  useExcalidrawBlock,
  type ExcalidrawBlockValue,
  type PersistedScene,
  type UseExcalidrawBlockConfig,
} from "./hooks";
import "@excalidraw/excalidraw/index.css";

const Excalidraw = lazy(async () => {
  const mod = await import("@excalidraw/excalidraw");
  return { default: mod.Excalidraw };
});

const ExcalidrawBlockContext = createContext<ExcalidrawBlockValue | null>(null);

export function useExcalidrawBlockContext(): ExcalidrawBlockValue {
  const value = useContext(ExcalidrawBlockContext);
  if (!value) {
    throw new Error(
      "ExcalidrawBlock parts must be rendered inside ExcalidrawBlock.Root",
    );
  }
  return value;
}

type RootProps = {
  value: ExcalidrawBlockValue;
  children?: ReactNode;
};

function ExcalidrawBlockRoot({ value, children }: RootProps) {
  return (
    <ExcalidrawBlockContext.Provider value={value}>
      {children}
    </ExcalidrawBlockContext.Provider>
  );
}

type NodeViewProps = {
  className?: string;
  children?: ReactNode;
};

function ExcalidrawBlockNodeView({ className, children }: NodeViewProps) {
  return (
    <NodeViewWrapper
      as="div"
      contentEditable={false}
      draggable={false}
      className={cn("excalidraw-block my-1 w-full max-w-full", className)}
    >
      {children}
    </NodeViewWrapper>
  );
}

type AlignProps = {
  className?: string;
  children?: ReactNode;
};

function ExcalidrawBlockAlign({ className, children }: AlignProps) {
  const { align } = useExcalidrawBlockContext();
  return (
    <div className={cn("flex w-full max-w-full", ALIGN_CLASS[align], className)}>
      {children}
    </div>
  );
}

type FrameProps = {
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
};

function ExcalidrawBlockFrame({ className, style, children }: FrameProps) {
  const { selected, background } = useExcalidrawBlockContext();
  return (
    <div
      className={cn(
        "group relative h-[28rem] w-full overflow-hidden rounded-md border border-border",
        selected ? "ring-2 ring-ring ring-offset-2" : "",
        className,
      )}
      style={{ backgroundColor: background ?? undefined, ...style }}
      draggable={false}
      onDragStart={(event) => event.preventDefault()}
    >
      {children}
    </div>
  );
}

type FallbackProps = {
  className?: string;
  children?: ReactNode;
};

function ExcalidrawBlockFallback({ className, children }: FallbackProps) {
  return (
    <div
      className={cn(
        "flex size-full items-center justify-center text-sm text-muted-foreground",
        className,
      )}
    >
      {children ?? "Loading Excalidraw…"}
    </div>
  );
}

type CanvasProps = {
  className?: string;
  fallback?: ReactNode;
  /** Scene to mount with. Set when swapping into the dialog so the new canvas is not the first-opened scene. */
  seed?: PersistedScene;
} & Partial<ExcalidrawProps>;

function ExcalidrawBlockCanvas({
  className,
  fallback,
  seed,
  excalidrawAPI,
  onChange,
  ...excalidrawProps
}: CanvasProps) {
  const { interactive, theme, scene } = useExcalidrawBlockContext();
  const seeded = seed ?? scene.initialScene;

  return (
    <div
      data-excalidraw-interactive={interactive ? "" : undefined}
      className={cn("absolute inset-0", className)}
      onPointerDown={(event) => {
        if (interactive) event.stopPropagation();
      }}
      onMouseDown={(event) => {
        if (interactive) event.stopPropagation();
      }}
      onKeyDown={(event) => {
        // Escape still reaches the full-screen dialog so it can close.
        if (interactive && event.key !== "Escape") event.stopPropagation();
      }}
    >
      <LazyMount className="size-full" placeholder={<div className="size-full bg-muted/40" />}>
        <Suspense fallback={fallback ?? <ExcalidrawBlockFallback />}>
          <Excalidraw
          theme={theme}
          viewModeEnabled={!interactive}
          handleKeyboardGlobally={false}
          aiEnabled={false}
          UIOptions={{
            canvasActions: {
              loadScene: false,
              saveToActiveFile: false,
              toggleTheme: false,
            },
          }}
          {...excalidrawProps}
          initialData={{
            elements: seeded.elements,
            appState: seeded.appState,
            files: seeded.files,
            ...excalidrawProps.initialData,
          }}
          excalidrawAPI={(api) => {
            scene.bindApi(api);
            excalidrawAPI?.(api);
            requestAnimationFrame(() => api.refresh());
          }}
          onChange={(elements, appState, files) => {
            scene.persistScene(elements, appState, files);
            onChange?.(elements, appState, files);
          }}
        />
        </Suspense>
      </LazyMount>
    </div>
  );
}

type SelectOverlayProps = {
  className?: string;
} & Omit<ComponentPropsWithoutRef<"div">, "className">;

function ExcalidrawBlockSelectOverlay({
  className,
  ...props
}: SelectOverlayProps) {
  const { editable, selected } = useExcalidrawBlockContext();
  const label = useMessages().excalidraw.select;
  if (!editable || selected) return null;
  return (
    <div
      className={cn("absolute inset-0 z-10", className)}
      aria-label={label}
      {...props}
    />
  );
}

function holdEditor(event: { preventDefault(): void; stopPropagation(): void }) {
  event.preventDefault();
  event.stopPropagation();
}

function ExcalidrawBlockDefault() {
  const { scene, expanded, setExpanded, selected } = useExcalidrawBlockContext();
  const messages = useMessages().excalidraw;
  const dir = useDirection();
  const [seed, setSeed] = useState<PersistedScene | null>(null);

  const open = () => {
    setSeed(parseScene(scene.flush()));
    setExpanded(true);
  };

  const onOpenChange = (next: boolean) => {
    if (!next) setSeed(parseScene(scene.flush()));
    setExpanded(next);
  };

  return (
    <ExcalidrawBlockNodeView>
      <ExcalidrawBlockAlign>
        <ExcalidrawBlockFrame>
          {expanded ? null : <ExcalidrawBlockCanvas seed={seed ?? undefined} />}
          <ExcalidrawBlockSelectOverlay />
          <TriggerButton
            type="button"
            data-export="hide"
            aria-label={messages.expand}
            title={messages.expand}
            className={cn(
              buttonVariants({ variant: "secondary", size: "icon-xs" }),
              "absolute end-2 top-2 z-20 shadow-sm",
              selected
                ? "opacity-100"
                : "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100",
            )}
            onMouseDown={holdEditor}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              open();
            }}
          >
            <Maximize2 />
          </TriggerButton>
        </ExcalidrawBlockFrame>
      </ExcalidrawBlockAlign>
      <EditorDialog
        open={expanded}
        onOpenChange={onOpenChange}
        dir={dir}
        showCloseButton={false}
        keepFocusOnClose
        className="flex h-[min(92vh,56rem)] w-[min(96vw,90rem)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">{messages.expand}</DialogTitle>
        <DialogDescription className="sr-only">{messages.expand}</DialogDescription>
        <div className="relative z-0 min-h-0 flex-1 isolate">
          {expanded && seed ? <ExcalidrawBlockCanvas seed={seed} handleKeyboardGlobally /> : null}
        </div>
        <TriggerButton
          type="button"
          className={cn(buttonVariants({ variant: "secondary", size: "icon-xs" }), "absolute top-2 right-2 z-30 shadow-sm")}
          aria-label={messages.close}
          title={messages.close}
          onMouseDown={holdEditor}
          onClick={() => onOpenChange(false)}
        >
          <X />
        </TriggerButton>
      </EditorDialog>
    </ExcalidrawBlockNodeView>
  );
}

/**
 * TipTap node view factory. Configure hooks at module scope, and optionally
 * pass a custom composition instead of the default tree.
 *
 * @example
 * const useScene = createExcalidrawSceneHook({ debounceMs: 800 });
 * const ExcalidrawBlockView = createExcalidrawBlockView(
 *   { useScene, useTheme: () => "dark" },
 *   () => (
 *     <ExcalidrawBlock.NodeView>
 *       <ExcalidrawBlock.Canvas />
 *     </ExcalidrawBlock.NodeView>
 *   ),
 * );
 */
export function createExcalidrawBlockView(
  config: UseExcalidrawBlockConfig = {},
  Composition: () => ReactNode = ExcalidrawBlockDefault,
) {
  return function ConfiguredExcalidrawBlockView(props: ReactNodeViewProps) {
    const block = useExcalidrawBlock(props, config);
    return (
      <ExcalidrawBlockRoot value={block}>
        <Composition />
      </ExcalidrawBlockRoot>
    );
  };
}

export const ExcalidrawBlock = Object.assign(ExcalidrawBlockRoot, {
  Root: ExcalidrawBlockRoot,
  NodeView: ExcalidrawBlockNodeView,
  Align: ExcalidrawBlockAlign,
  Frame: ExcalidrawBlockFrame,
  Canvas: ExcalidrawBlockCanvas,
  SelectOverlay: ExcalidrawBlockSelectOverlay,
  Fallback: ExcalidrawBlockFallback,
  Default: ExcalidrawBlockDefault,
});
