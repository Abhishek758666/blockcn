import { lazy, Suspense, useCallback, useEffect, useRef } from "react";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useTheme } from "next-themes";
import type {
  AppState,
  BinaryFileData,
  BinaryFiles,
  ExcalidrawImperativeAPI,
  ExcalidrawProps,
} from "@excalidraw/excalidraw/types";
import "@excalidraw/excalidraw/index.css";

type SceneElements = Parameters<NonNullable<ExcalidrawProps["onChange"]>>[0];

const Excalidraw = lazy(async () => {
  const mod = await import("@excalidraw/excalidraw");
  return { default: mod.Excalidraw };
});

type MediaAlign = "left" | "center" | "right";

const ALIGN_CLASS: Record<MediaAlign, string> = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

const EMPTY_SCENE = '{"elements":[],"appState":{},"files":{}}';

type PersistedScene = {
  elements: SceneElements;
  appState: Partial<AppState>;
  files: BinaryFiles;
};

function parseScene(value: string): PersistedScene {
  try {
    const parsed = JSON.parse(value) as Partial<PersistedScene>;
    return {
      elements: Array.isArray(parsed.elements) ? parsed.elements : [],
      appState:
        parsed.appState && typeof parsed.appState === "object"
          ? parsed.appState
          : {},
      files:
        parsed.files && typeof parsed.files === "object" ? parsed.files : {},
    };
  } catch {
    return { elements: [], appState: {}, files: {} };
  }
}

function pickAppState(appState: AppState): Partial<AppState> {
  return {
    viewBackgroundColor: appState.viewBackgroundColor,
    gridSize: appState.gridSize,
    gridModeEnabled: appState.gridModeEnabled,
    zoom: appState.zoom,
    scrollX: appState.scrollX,
    scrollY: appState.scrollY,
  };
}

/**
 * Excalidraw whiteboard NodeView. Scene JSON persists on the node; pointer
 * events are isolated so ProseMirror does not steal drawing.
 */
export function ExcalidrawBlockView({
  node,
  updateAttributes,
  selected,
  editor,
}: ReactNodeViewProps) {
  const sceneJson = (node.attrs.scene as string | null) ?? EMPTY_SCENE;
  const align = (node.attrs.align as MediaAlign | null) ?? "center";
  const background = (node.attrs.background as string | null) ?? null;
  const editable = editor.isEditable;
  const interactive = editable && selected;
  const { resolvedTheme } = useTheme();
  const lastWritten = useRef(sceneJson);
  const persistTimer = useRef<number | null>(null);
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const initialScene = useRef(parseScene(sceneJson));

  useEffect(() => {
    return () => {
      if (persistTimer.current) window.clearTimeout(persistTimer.current);
    };
  }, []);

  useEffect(() => {
    if (sceneJson === lastWritten.current) return;
    lastWritten.current = sceneJson;
    const api = apiRef.current;
    if (!api) return;
    const parsed = parseScene(sceneJson);
    api.updateScene({
      elements: parsed.elements,
      appState: parsed.appState as AppState,
    });
    const files = Object.values(parsed.files) as BinaryFileData[];
    if (files.length) api.addFiles(files);
  }, [sceneJson]);

  const persistScene = useCallback(
    (
      elements: SceneElements,
      appState: AppState,
      files: BinaryFiles,
    ) => {
      if (!interactive) return;
      const next = JSON.stringify({
        elements,
        appState: pickAppState(appState),
        files,
      });
      if (next === lastWritten.current) return;
      if (persistTimer.current) window.clearTimeout(persistTimer.current);
      persistTimer.current = window.setTimeout(() => {
        lastWritten.current = next;
        updateAttributes({ scene: next });
      }, 400);
    },
    [interactive, updateAttributes],
  );

  return (
    <NodeViewWrapper
      as="div"
      contentEditable={false}
      draggable={false}
      className="excalidraw-block my-1 w-full max-w-full"
    >
      <div className={`flex w-full max-w-full ${ALIGN_CLASS[align]}`}>
        <div
          className={`relative h-[28rem] w-full overflow-hidden rounded-md border border-border ${
            selected ? "ring-2 ring-ring ring-offset-2" : ""
          }`}
          style={{ backgroundColor: background ?? undefined }}
          draggable={false}
          onDragStart={(event) => event.preventDefault()}
        >
          <div
            data-excalidraw-interactive={interactive ? "" : undefined}
            className="absolute inset-0"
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
            <Suspense
              fallback={
                <div className="flex size-full items-center justify-center text-sm text-muted-foreground">
                  Loading Excalidraw…
                </div>
              }
            >
              <Excalidraw
                theme={resolvedTheme === "dark" ? "dark" : "light"}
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
                initialData={{
                  elements: initialScene.current.elements,
                  appState: initialScene.current.appState,
                  files: initialScene.current.files,
                }}
                excalidrawAPI={(api) => {
                  apiRef.current = api;
                }}
                onChange={persistScene}
              />
            </Suspense>
          </div>
          {editable && !selected ? (
            <div
              className="absolute inset-0 z-10"
              aria-label="Select Excalidraw"
            />
          ) : null}
        </div>
      </div>
    </NodeViewWrapper>
  );
}
