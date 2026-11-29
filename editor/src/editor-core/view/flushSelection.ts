/** Applies a pending DOM selection before a shortcut reads `editor.state.selection`. */
export function flushDomSelection(view: object | null | undefined) {
  const observer = (view as { domObserver?: { flush?: () => void } } | null | undefined)?.domObserver;
  observer?.flush?.();
}
