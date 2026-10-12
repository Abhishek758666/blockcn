import { beforeEach, describe, expect, it, vi } from "vitest";

// A fresh module per test, so KaTeX hasn't loaded yet.
let lazyKatex: typeof import("@/lib/lazyKatex").default;
let loadKatex: typeof import("@/lib/lazyKatex").loadKatex;
beforeEach(async () => {
  vi.resetModules();
  ({ default: lazyKatex, loadKatex } = await import("@/lib/lazyKatex"));
});

describe("Q2: lazy KaTeX", () => {
  it("shows the plain LaTeX first, then renders once KaTeX has loaded", async () => {
    const element = document.createElement("span");
    document.body.appendChild(element);
    lazyKatex.render("x^2", element, { throwOnError: false });
    expect(element.textContent).toBe("x^2");
    await loadKatex();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(element.querySelector(".katex")).not.toBeNull();
    expect(element.hasAttribute("data-katex-pending")).toBe(false);
  });

  it("does not overwrite a newer expression with a stale render", async () => {
    const element = document.createElement("span");
    lazyKatex.render("x", element);
    element.setAttribute("data-katex-pending", "newer");
    await loadKatex();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(element.textContent).toBe("x");
  });
});
