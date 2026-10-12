import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTypewriter } from "@/components/editor/ai/useTypewriter";

beforeEach(() => vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] }));
afterEach(() => vi.useRealTimers());

describe("useTypewriter", () => {
  it("finishes on text whose length isn't a multiple of the step, and stays finished", () => {
    // 17 characters: the last step used to overshoot to 18, which looked like
    // a new (shorter) run and restarted the reveal forever.
    const { result } = renderHook(() => useTypewriter("A partial rewrite"));
    for (let frame = 0; frame < 40; frame += 1) act(() => vi.advanceTimersToNextFrame());
    expect(result.current.visible).toBe("A partial rewrite");
    expect(result.current.caughtUp).toBe(true);
  });

  it("starts over when a new, shorter text replaces the old one", () => {
    const { result, rerender } = renderHook(({ text }) => useTypewriter(text), { initialProps: { text: "first answer" } });
    for (let frame = 0; frame < 40; frame += 1) act(() => vi.advanceTimersToNextFrame());
    expect(result.current.caughtUp).toBe(true);
    rerender({ text: "" });
    rerender({ text: "next" });
    expect(result.current.visible.length).toBeLessThan(4);
    for (let frame = 0; frame < 10; frame += 1) act(() => vi.advanceTimersToNextFrame());
    expect(result.current.visible).toBe("next");
  });
});
