"use client"

import * as React from "react"

/** True while `ref` intersects the viewport, including a little off-screen margin. */
export function useOnScreen(ref: React.RefObject<Element | null>, rootMargin = "120px") {
  const [onScreen, setOnScreen] = React.useState(true)

  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => setOnScreen(entry.isIntersecting),
      { rootMargin },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref, rootMargin])

  return onScreen
}
