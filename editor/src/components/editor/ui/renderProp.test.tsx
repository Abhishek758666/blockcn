import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Tooltip, TooltipProvider, TooltipTrigger } from "./tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./dropdown-menu";

// `shadcn add` into a Base UI project rewrites `asChild` to `render`. Both forms must work.
describe("editor/ui triggers accept the Base UI `render` form", () => {
  afterEach(cleanup);

  it("TooltipTrigger render={<button />} renders that button with the children inside, not a nested button", () => {
    render(
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger render={<button type="button" aria-label="Bold" />}>
            <span>B</span>
          </TooltipTrigger>
        </Tooltip>
      </TooltipProvider>,
    );
    const button = screen.getByRole("button", { name: "Bold" });
    expect(button.getAttribute("data-slot")).toBe("tooltip-trigger");
    expect(button.textContent).toBe("B");
    expect(button.querySelector("button")).toBeNull();
  });

  it("TooltipTrigger render keeps the element's own children when the trigger has none", () => {
    render(
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger render={<button type="button">Italic</button>} />
        </Tooltip>
      </TooltipProvider>,
    );
    expect(screen.getByRole("button", { name: "Italic" }).getAttribute("data-slot")).toBe("tooltip-trigger");
  });

  it("asChild and render give the same trigger element", () => {
    const { container: a } = render(
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button">Same</button>
          </TooltipTrigger>
        </Tooltip>
      </TooltipProvider>,
    );
    const viaAsChild = a.innerHTML;
    cleanup();
    const { container: b } = render(
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger render={<button type="button" />}>Same</TooltipTrigger>
        </Tooltip>
      </TooltipProvider>,
    );
    expect(b.innerHTML).toBe(viaAsChild);
  });

  it("DropdownMenuTrigger render opens the menu from the rendered button", () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger render={<button type="button" aria-label="Row menu" />} />
        <DropdownMenuContent>
          <DropdownMenuItem>Insert above</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const trigger = screen.getByRole("button", { name: "Row menu" });
    expect(trigger.getAttribute("data-slot")).toBe("dropdown-menu-trigger");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("menuitem", { name: "Insert above" })).toBeTruthy();
  });
});
