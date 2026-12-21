import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import HomeNav from "./HomeNav";

let pathname = "/events";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("@/components/NightModeToggle", () => ({ default: () => null }));

describe("HomeNav", () => {
  it("marks the current page and closes the menu on navigation", () => {
    pathname = "/events";
    const { container, rerender } = render(<HomeNav />);
    for (const link of screen.getAllByRole("link", { name: "Events", hidden: true })) {
      expect(link).toHaveAttribute("aria-current", "page");
    }
    expect(screen.getAllByRole("link", { name: "Planner", hidden: true })[0]).not.toHaveAttribute("aria-current");

    const menu = container.querySelector("details")!;
    menu.open = true;
    pathname = "/planner";
    rerender(<HomeNav />);
    expect(menu.open).toBe(false);
  });
});
