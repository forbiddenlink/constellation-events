import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import DarkSky from "./DarkSky";

vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("@/hooks/useGeolocation", () => ({
  default: () => ({ status: "idle", lat: null, lng: null })
}));

describe("DarkSky", () => {
  it("says Not rated here outside the covered area", async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ userDarkSkyScore: null, conditions: { moonIllumination: 40, cloudCover: 10 } }))
    );
    render(<DarkSky />);
    expect(await screen.findByText(/Your sky: Not rated here\./)).toBeInTheDocument();
    expect(screen.queryByText(/Bortle n\/a/)).not.toBeInTheDocument();
  });
});
