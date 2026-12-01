"use client";

import { useMessages } from "../../../components/editor/messagesContext";
import {
  createContext,
  lazy,
  Suspense,
  useContext,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import type { ExcalidrawProps } from "@excalidraw/excalidraw/types";
import { cn } from "@/lib/utils";
import { LazyMount } from "../../../components/editor/LazyMount";
import {
  ALIGN_CLASS,
  useExcalidrawBlock,
  type ExcalidrawBlockValue,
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
        "relative h-[28rem] w-full overflow-hidden rounded-md border border-border",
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
} & Partial<ExcalidrawProps>;

function ExcalidrawBlockCanvas({
  className,
  fallback,
  excalidrawAPI,
  onChange,
  ...excalidrawProps
}: CanvasProps) {
  const { interactive, theme, scene } = useExcalidrawBlockContext();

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
        if (interactive) event.stopPropagation();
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
            elements: scene.initialScene.elements,
            appState: scene.initialScene.appState,
            files: scene.initialScene.files,
            ...excalidrawProps.initialData,
          }}
          excalidrawAPI={(api) => {
            scene.bindApi(api);
            excalidrawAPI?.(api);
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

function ExcalidrawBlockDefault() {
  return (
    <ExcalidrawBlockNodeView>
      <ExcalidrawBlockAlign>
        <ExcalidrawBlockFrame>
          <ExcalidrawBlockCanvas />
          <ExcalidrawBlockSelectOverlay />
        </ExcalidrawBlockFrame>
      </ExcalidrawBlockAlign>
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
