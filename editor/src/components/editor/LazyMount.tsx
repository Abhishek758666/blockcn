"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { observeLazyMount } from "../../editor-core/view/lazyMount";

export function useLazyMount(target: RefObject<Element | null>): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const element = target.current;
    if (!element) return;
    return observeLazyMount(element, setMounted);
  }, [target]);
  return mounted;
}

/** Sized box that renders `children` only after the box has been on screen. */
export function LazyMount({
  children,
  placeholder,
  className,
  style,
}: {
  children: ReactNode;
  placeholder: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mounted = useLazyMount(ref);
  return (
    <div ref={ref} className={className} style={style} data-lazy-mount={mounted ? "ready" : "placeholder"}>
      {mounted ? children : placeholder}
    </div>
  );
}
