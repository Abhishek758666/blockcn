"use client";

import { lazy, Suspense, useSyncExternalStore } from "react";

const EditorBody = lazy(() => import("./block-editor-body"));
const subscribe = () => () => {};

// Keep DOM-dependent modules out of server rendering and the hydration pass.
export function BlockEditor() {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  return mounted ? (
    <Suspense fallback={<p>Loading editor…</p>}>
      <EditorBody />
    </Suspense>
  ) : null;
}
