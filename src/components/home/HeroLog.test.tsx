import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import HeroLog from "./HeroLog";

vi.mock("@/hooks/useGeolocation", () => ({
  default: () => ({ status: "ready", lat: 51.5, lng: -0.12, error: null }),
  requestGeolocation: vi.fn(),
  setManualLocation: vi.fn()
}));

describe("HeroLog", () => {
  it("says Not rated here when the dark-sky score is unknown", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      new Response(JSON.stringify(
        url.startsWith("/api/planner")
          ? {
              overallQuality: { score: 50, rating: "Fair" },
              visiblePlanets: [],
              optimalWindow: { start: "2026-12-22T02:00:00Z", end: "2026-12-22T05:00:00Z" },
              localDarkSkyScore: null
            }
          : { cloudCover: 10, seeing: "good", quality: 80 }
      ))
    ));
    render(<HeroLog />);
    expect(await screen.findByText("Not rated here")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
