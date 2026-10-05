"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

type RevealTag = "div" | "span" | "p" | "h1" | "h2" | "h3";

export function Reveal({
  children,
  className,
  delay = 0,
  as = "div",
  id,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  as?: RevealTag;
  id?: string;
}) {
  const observerRef = useRef<IntersectionObserver | null>(null);
  const [visible, setVisible] = useState(false);

  const setNode = useCallback((node: HTMLElement | null) => {
    observerRef.current?.disconnect();
    if (!node) return;
    observerRef.current = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observerRef.current?.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -10% 0px" }
    );
    observerRef.current.observe(node);
  }, []);

  useEffect(() => () => observerRef.current?.disconnect(), []);

  const style = visible ? { animationDelay: `${delay}ms` } : { opacity: 0 };
  const cls = cn(visible && "animate-blur-in", className);

  switch (as) {
    case "span":
      return (
        <span id={id} ref={setNode} style={style} className={cls}>
          {children}
        </span>
      );
    case "p":
      return (
        <p id={id} ref={setNode} style={style} className={cls}>
          {children}
        </p>
      );
    case "h1":
      return (
        <h1 id={id} ref={setNode} style={style} className={cls}>
          {children}
        </h1>
      );
    case "h2":
      return (
        <h2 id={id} ref={setNode} style={style} className={cls}>
          {children}
        </h2>
      );
    case "h3":
      return (
        <h3 id={id} ref={setNode} style={style} className={cls}>
          {children}
        </h3>
      );
    default:
      return (
        <div id={id} ref={setNode} style={style} className={cls}>
          {children}
        </div>
      );
  }
}
