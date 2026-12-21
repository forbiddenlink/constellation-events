import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import Passes from "./Passes";

vi.mock("@/hooks/useGeolocation", () => ({
  default: () => ({ status: "ready", lat: 51.5, lng: -0.12, error: null })
}));

const risetime = "2026-12-22T02:23:00.000Z";

describe("Passes", () => {
  it("shows the next pass in the viewer's local time with the date", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      new Response(JSON.stringify(
        url.startsWith("/api/iss")
          ? {
              position: null,
              passes: [{
                risetime,
                duration: 300,
                brightness: "visible",
                formatted: { riseDirection: "W", setDirection: "E", maxAltitude: "45°" }
              }],
              source: "satellite.js"
            }
          : {
              current: { kp: 1, stormLevel: "Quiet", description: "" },
              forecast: [],
              visibility: { probability: "Low", minimumLatitude: 60, message: "" },
              source: "noaa"
            }
      ))
    ));
    const expected = new Date(risetime).toLocaleString(undefined, {
      weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit"
    });
    render(<Passes />);
    expect(await screen.findByText(expected)).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
