import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import SiteChrome from "./SiteChrome";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("@/components/NightModeToggle", () => ({ default: () => null }));
vi.mock("@/components/home/BackPage", () => ({ default: () => null }));

describe("SiteChrome", () => {
  // "/index" is what the server sees when Vercel regenerates the prerendered home page.
  it.each(["/", "/index"])("leaves the home page to bring its own nav for %s", (path) => {
    pathname = path;
    const { container } = render(<SiteChrome><p>home</p></SiteChrome>);
    expect(screen.getByText("home")).toBeInTheDocument();
    expect(container.querySelector(".sub-root")).toBeNull();
  });

  it("wraps other routes in the shared nav", () => {
    pathname = "/events";
    const { container } = render(<SiteChrome><p>events</p></SiteChrome>);
    expect(container.querySelector(".sub-root .log-nav")).not.toBeNull();
  });
});
