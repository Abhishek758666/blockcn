"use client";

import { useMessages } from "../../../components/editor/messagesContext";
import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { Maximize2, X } from "../icons";
import type { ExcalidrawImperativeAPI, ExcalidrawProps } from "@excalidraw/excalidraw/types";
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

/** Ancestor animations that end on their own (an infinite one never settles). */
function runningAncestorAnimations(element: Element): Animation[] {
  const doc = element.ownerDocument;
  if (typeof doc.getAnimations !== "function") return [];
  return doc.getAnimations().filter((animation) => {
    const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
    if (!target || target === element || !target.contains(element)) return false;
    if (animation.playState === "finished") return false;
    return Number.isFinite(animation.effect?.getComputedTiming().endTime ?? Infinity);
  });
}

/**
 * False while an ancestor is still animating in (the dialog's zoom-in).
 * Excalidraw sizes its canvas from getBoundingClientRect when it mounts, so
 * mounting inside a scaled-down ancestor leaves a gap on the right and bottom
 * that a later refresh cannot reliably undo (scene setup writes the stale size back).
 */
function useAncestorAnimationsSettled(ref: RefObject<HTMLElement | null>): boolean {
  const [settled, setSettled] = useState(false);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const running = runningAncestorAnimations(element);
    if (running.length === 0) {
      setSettled(true);
      return;
    }
    let active = true;
    const done = () => {
      if (active) setSettled(true);
    };
    void Promise.allSettled(running.map((animation) => animation.finished)).then(done);
    const fallback = window.setTimeout(done, 1000);
    return () => {
      active = false;
      window.clearTimeout(fallback);
    };
  }, [ref]);
  return settled;
}

/**
 * Excalidraw calls `excalidrawAPI` from its constructor, before mount.
 * `refresh()` then setStates that class component, which React reports as
 * "Can't call setState on a component that is not yet mounted" (`_App` in the bundle).
 * This sibling mounts in the same commit, so its layout effect runs after mount.
 */
function RefreshCanvasAfterMount({
  apiRef,
}: {
  apiRef: RefObject<ExcalidrawImperativeAPI | null>;
}) {
  useLayoutEffect(() => {
    apiRef.current?.refresh();
  }, [apiRef]);
  return null;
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
  const containerRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const settled = useAncestorAnimationsSettled(containerRef);

  return (
    <div
      ref={containerRef}
      data-excalidraw-interactive={interactive ? "" : undefined}
      className={cn("absolute inset-0", className)}
      onPointerDownCapture={() => {
        const api = apiRef.current;
        if (!interactive || !api) return;
        // A layout shift can move the inline canvas without a resize, and
        // Excalidraw debounces scroll updates. Correct stale offsets before
        // its pointer-down handler converts the first point to scene units.
        const canvas = containerRef.current?.querySelector(".excalidraw-container");
        if (!canvas) return;
        const { left, top } = canvas.getBoundingClientRect();
        const { offsetLeft, offsetTop } = api.getAppState();
        if (left !== offsetLeft || top !== offsetTop) flushSync(() => api.refresh());
      }}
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
          {settled ? <Excalidraw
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
            apiRef.current = api;
            scene.bindApi(api);
            excalidrawAPI?.(api);
          }}
          onChange={(elements, appState, files) => {
            scene.persistScene(elements, appState, files);
            onChange?.(elements, appState, files);
          }}
        /> : <div className="size-full" />}
          {settled ? <RefreshCanvasAfterMount apiRef={apiRef} /> : null}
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
        className="flex h-[min(92vh,56rem)] w-[min(90vw,120rem)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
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
