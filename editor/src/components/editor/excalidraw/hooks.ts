import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { useEditorState, type ReactNodeViewProps } from "@tiptap/react";
import { safeUrl } from "../../../lib/mediaUrl";
import type {
  AppState,
  BinaryFileData,
  BinaryFiles,
  ExcalidrawImperativeAPI,
  ExcalidrawProps,
} from "@excalidraw/excalidraw/types";

export type SceneElements = Parameters<
  NonNullable<ExcalidrawProps["onChange"]>
>[0];

export type MediaAlign = "left" | "center" | "right";

export type ExcalidrawTheme = "light" | "dark";

export type PersistedScene = {
  elements: SceneElements;
  appState: Partial<AppState>;
  files: BinaryFiles;
};

export const EMPTY_SCENE = '{"elements":[],"appState":{},"files":{}}';

export const ALIGN_CLASS: Record<MediaAlign, string> = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

const SCENE_APP_STATE = [
  "viewBackgroundColor",
  "gridSize",
  "gridModeEnabled",
  "zoom",
  "scrollX",
  "scrollY",
] as const;

function sceneAppState(value: unknown): Partial<AppState> {
  if (!value || typeof value !== "object") return {};
  const source = value as Record<string, unknown>;
  const kept: Partial<AppState> = {};
  for (const key of SCENE_APP_STATE) {
    if (key in source) (kept as Record<string, unknown>)[key] = source[key];
  }
  return kept;
}

/** Drops file entries whose data URL is not an image the editor already allows. */
function sceneFiles(value: unknown): BinaryFiles {
  if (!value || typeof value !== "object") return {};
  const files: BinaryFiles = {};
  for (const [id, file] of Object.entries(value as Record<string, unknown>)) {
    if (!file || typeof file !== "object") continue;
    const dataURL = (file as { dataURL?: unknown }).dataURL;
    if (typeof dataURL !== "string" || safeUrl(dataURL) === null) continue;
    files[id] = file as BinaryFileData;
  }
  return files;
}

export function parseScene(value: string): PersistedScene {
  try {
    const parsed = JSON.parse(value) as Partial<PersistedScene>;
    return {
      elements: Array.isArray(parsed.elements)
        ? parsed.elements.filter((element) => element !== null && typeof element === "object")
        : [],
      appState: sceneAppState(parsed.appState),
      files: sceneFiles(parsed.files),
    };
  } catch {
    return { elements: [], appState: {}, files: {} };
  }
}

export function pickAppState(appState: AppState): Partial<AppState> {
  return {
    viewBackgroundColor: appState.viewBackgroundColor,
    gridSize: appState.gridSize,
    gridModeEnabled: appState.gridModeEnabled,
    zoom: appState.zoom,
    scrollX: appState.scrollX,
    scrollY: appState.scrollY,
  };
}

export function serializeScene(
  elements: SceneElements,
  appState: AppState,
  files: BinaryFiles,
  pick: (appState: AppState) => Partial<AppState> = pickAppState,
): string {
  return JSON.stringify({
    elements,
    appState: pick(appState),
    files,
  });
}

/** addFiles only merges, and will not update data for an id already in the cache. */
export function replaceSceneFiles(
  api: ExcalidrawImperativeAPI,
  files: BinaryFiles,
) {
  const current = api.getFiles();
  for (const id of Object.keys(current)) {
    delete current[id];
  }
  const incoming = Object.values(files) as BinaryFileData[];
  if (incoming.length) api.addFiles(incoming);
}

export function applySceneToApi(
  api: ExcalidrawImperativeAPI,
  scene: PersistedScene,
) {
  replaceSceneFiles(api, scene.files);
  api.updateScene({
    elements: scene.elements,
    appState: scene.appState as AppState,
    captureUpdate: "NEVER",
  });
}

export type ExcalidrawSceneController = {
  initialScene: PersistedScene;
  persistScene: NonNullable<ExcalidrawProps["onChange"]>;
  bindApi: (api: ExcalidrawImperativeAPI) => void;
  /** Writes the live canvas immediately and returns that scene JSON. */
  flush: () => string;
};

export type UseExcalidrawSceneOptions = {
  sceneJson: string;
  onPersist: (sceneJson: string) => void;
  enabled?: boolean;
  debounceMs?: number;
  parse?: (value: string) => PersistedScene;
  serialize?: (
    elements: SceneElements,
    appState: AppState,
    files: BinaryFiles,
  ) => string;
  pickAppState?: (appState: AppState) => Partial<AppState>;
};

/**
 * Scene persistence for an Excalidraw canvas. Call this outside the UI (or
 * pass a custom implementation with the same return shape) so debounce,
 * serialize, and persist can be swapped per consumer.
 */
export function useExcalidrawScene({
  sceneJson,
  onPersist,
  enabled = true,
  debounceMs = 400,
  parse = parseScene,
  serialize,
  pickAppState: pick = pickAppState,
}: UseExcalidrawSceneOptions): ExcalidrawSceneController {
  /* eslint-disable react-hooks/refs -- latest-value refs: written each render, read only in callbacks and effects */
  const sceneJsonRef = useRef(sceneJson);
  sceneJsonRef.current = sceneJson;
  const lastWritten = useRef(sceneJson);
  const persistTimer = useRef<number | null>(null);
  const pendingPersist = useRef<string | null>(null);
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  // A flush can be newer than the node attribute until React re-renders.
  // A canvas that mounts in that gap must load the flush, not the attribute.
  const savedAhead = useRef(false);
  // Excalidraw calls bindApi from its constructor, before the canvas is mounted.
  // updateScene there setStates and React warns "not yet mounted". Apply after commit.
  const pendingBindScene = useRef<string | null>(null);
  const onPersistRef = useRef(onPersist);
  onPersistRef.current = onPersist;
  const parseRef = useRef(parse);
  parseRef.current = parse;
  const serializeRef = useRef(serialize);
  serializeRef.current = serialize;
  const pickRef = useRef(pick);
  pickRef.current = pick;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const debounceMsRef = useRef(debounceMs);
  debounceMsRef.current = debounceMs;
  /* eslint-enable react-hooks/refs */
  const initialScene = useRef(parse(sceneJson));

  const toJson = useCallback(
    (elements: SceneElements, appState: AppState, files: BinaryFiles) => {
      const custom = serializeRef.current;
      if (custom) return custom(elements, appState, files);
      return serializeScene(elements, appState, files, pickRef.current);
    },
    [],
  );

  const cancelPendingPersist = useCallback(() => {
    if (persistTimer.current) {
      window.clearTimeout(persistTimer.current);
      persistTimer.current = null;
    }
    pendingPersist.current = null;
  }, []);

  const flushPendingPersist = useCallback(() => {
    if (persistTimer.current) {
      window.clearTimeout(persistTimer.current);
      persistTimer.current = null;
    }
    const next = pendingPersist.current;
    if (next == null) return;
    pendingPersist.current = null;
    lastWritten.current = next;
    onPersistRef.current(next);
  }, []);

  useEffect(() => {
    return () => {
      flushPendingPersist();
    };
  }, [flushPendingPersist]);

  const applyExternalScene = useCallback(
    (api: ExcalidrawImperativeAPI, json: string) => {
      cancelPendingPersist();
      lastWritten.current = json;
      applySceneToApi(api, parseRef.current(json));
    },
    [cancelPendingPersist],
  );

  useLayoutEffect(() => {
    const api = apiRef.current;
    const json = pendingBindScene.current;
    if (!api || json == null) return;
    pendingBindScene.current = null;
    applyExternalScene(api, json);
  });

  useEffect(() => {
    if (sceneJson === lastWritten.current) {
      savedAhead.current = false;
      return;
    }
    if (savedAhead.current) return;
    const api = apiRef.current;
    if (!api) return;
    applyExternalScene(api, sceneJson);
  }, [sceneJson, applyExternalScene]);

  const persistScene = useCallback<ExcalidrawSceneController["persistScene"]>(
    (elements, appState, files) => {
      if (!enabledRef.current) return;
      const next = toJson(elements, appState, files);
      cancelPendingPersist();
      if (next === lastWritten.current) return;
      pendingPersist.current = next;
      persistTimer.current = window.setTimeout(() => {
        persistTimer.current = null;
        pendingPersist.current = null;
        lastWritten.current = next;
        onPersistRef.current(next);
      }, debounceMsRef.current);
    },
    [cancelPendingPersist, toJson],
  );

  const bindApi = useCallback((api: ExcalidrawImperativeAPI) => {
    apiRef.current = api;
    if (savedAhead.current) {
      pendingBindScene.current = lastWritten.current;
      return;
    }
    const latest = sceneJsonRef.current;
    pendingBindScene.current = latest !== lastWritten.current ? latest : null;
  }, []);

  const flush = useCallback(() => {
    const api = apiRef.current;
    const next = api
      ? toJson(api.getSceneElementsIncludingDeleted() as SceneElements, api.getAppState(), api.getFiles())
      : pendingPersist.current ?? lastWritten.current;
    cancelPendingPersist();
    savedAhead.current = true;
    if (next !== lastWritten.current) {
      lastWritten.current = next;
      onPersistRef.current(next);
    }
    return lastWritten.current;
  }, [cancelPendingPersist, toJson]);

  // eslint-disable-next-line react-hooks/refs -- initialScene is the scene the canvas mounts with; later changes go through the API
  return {
    // eslint-disable-next-line react-hooks/refs -- see above
    initialScene: initialScene.current,
    persistScene,
    bindApi,
    flush,
  };
}

/**
 * Bind defaults (debounce, serialize, parse) once at module scope, then use
 * the returned hook in any component.
 */
export function createExcalidrawSceneHook(
  preset: Partial<
    Omit<UseExcalidrawSceneOptions, "sceneJson" | "onPersist">
  > = {},
) {
  return function useConfiguredExcalidrawScene(
    options: UseExcalidrawSceneOptions,
  ): ExcalidrawSceneController {
    return useExcalidrawScene({ ...preset, ...options });
  };
}

export type UseExcalidrawTheme = () => ExcalidrawTheme;

export function useExcalidrawTheme(): ExcalidrawTheme {
  const { resolvedTheme } = useTheme();
  return resolvedTheme === "dark" ? "dark" : "light";
}

export type ExcalidrawBlockMeta = {
  sceneJson: string;
  align: MediaAlign;
  background: string | null;
  selected: boolean;
  editable: boolean;
  interactive: boolean;
};

export function getExcalidrawBlockMeta(
  props: Pick<ReactNodeViewProps, "node" | "selected" | "editor">,
  editable = props.editor.isEditable,
): ExcalidrawBlockMeta {
  const sceneJson = (props.node.attrs.scene as string | null) ?? EMPTY_SCENE;
  const align = (props.node.attrs.align as MediaAlign | null) ?? "center";
  const background = (props.node.attrs.background as string | null) ?? null;
  return {
    sceneJson,
    align,
    background,
    selected: props.selected,
    editable,
    interactive: editable && props.selected,
  };
}

export type UseExcalidrawBlockConfig = {
  debounceMs?: number;
  parse?: UseExcalidrawSceneOptions["parse"];
  serialize?: UseExcalidrawSceneOptions["serialize"];
  pickAppState?: UseExcalidrawSceneOptions["pickAppState"];
  useScene?: (options: UseExcalidrawSceneOptions) => ExcalidrawSceneController;
  useTheme?: UseExcalidrawTheme;
};

export type ExcalidrawBlockValue = ExcalidrawBlockMeta & {
  theme: ExcalidrawTheme;
  scene: ExcalidrawSceneController;
  /** The drawing is open in the large dialog. */
  expanded: boolean;
  setExpanded: (expanded: boolean) => void;
};

/**
 * Default composer: node attrs + theme + scene persistence. Pass `useScene` /
 * `useTheme` (stable, module-level) to swap implementations.
 */
export function useExcalidrawBlock(
  props: ReactNodeViewProps,
  config: UseExcalidrawBlockConfig = {},
): ExcalidrawBlockValue {
  const useScene = config.useScene ?? useExcalidrawScene;
  const useTheme = config.useTheme ?? useExcalidrawTheme;
  const editable = useEditorState({
    editor: props.editor,
    selector: ({ editor: current }) => current.isEditable,
  });
  const meta = getExcalidrawBlockMeta(props, editable);
  const [expanded, setExpanded] = useState(false);
  // The dialog takes focus, which can drop the node selection. Keep drawing
  // and saving on while it is open.
  const interactive = editable && (props.selected || expanded);
  const updateAttributesRef = useRef(props.updateAttributes);
  // eslint-disable-next-line react-hooks/refs -- latest-value ref: written each render, read only in effects and event handlers
  updateAttributesRef.current = props.updateAttributes;

  const theme = useTheme();
  const scene = useScene({
    sceneJson: meta.sceneJson,
    onPersist: (next) => updateAttributesRef.current({ scene: next }),
    enabled: interactive,
    ...(config.debounceMs != null ? { debounceMs: config.debounceMs } : {}),
    ...(config.parse ? { parse: config.parse } : {}),
    ...(config.serialize ? { serialize: config.serialize } : {}),
    ...(config.pickAppState ? { pickAppState: config.pickAppState } : {}),
  });

  return { ...meta, editable, interactive, theme, scene, expanded, setExpanded };
}
