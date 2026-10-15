const HEAP_RATIO = 0.9;

type HeapMemory = { usedJSHeapSize: number; jsHeapSizeLimit: number };

/**
 * Chromium exposes `performance.memory`. At 90% of the heap limit, a heavy
 * view that has scrolled out of sight drops back to its placeholder. Firefox
 * and Safari do not report the heap, so a view stays mounted after its first
 * intersection. Unmounting on every scroll-out would throw away a whiteboard
 * session and flash the placeholder.
 */
export function underMemoryPressure(): boolean {
  const memory = (performance as Performance & { memory?: HeapMemory }).memory;
  if (!memory || memory.jsHeapSizeLimit <= 0) return false;
  return memory.usedJSHeapSize / memory.jsHeapSizeLimit >= HEAP_RATIO;
}

/**
 * Calls `onChange(true)` the first time `element` meets the viewport, and
 * `onChange(false)` later only while {@link underMemoryPressure} is true.
 * Without `IntersectionObserver`, mounts immediately.
 */
export function observeLazyMount(element: Element, onChange: (mounted: boolean) => void): () => void {
  if (typeof IntersectionObserver === "undefined") {
    onChange(true);
    return () => {};
  }
  let mounted = false;
  const observer = new IntersectionObserver((entries) => {
    const hit = entries.some((entry) => entry.isIntersecting);
    if (hit) {
      if (mounted) return;
      mounted = true;
      onChange(true);
      return;
    }
    if (!mounted || !underMemoryPressure()) return;
    mounted = false;
    onChange(false);
  });
  observer.observe(element);
  return () => observer.disconnect();
}
