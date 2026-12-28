import { describe, it, expect } from "vitest";
import { estimateDarkSkyScore, findNearestDarkSkyLocation } from "./locations";

const LONDON = { lat: 51.5, lng: -0.12 };
const NEW_YORK = { lat: 40.71, lng: -74.0 };

describe("estimateDarkSkyScore", () => {
  it("returns null outside the covered area", () => {
    expect(estimateDarkSkyScore(LONDON)).toBeNull();
    expect(estimateDarkSkyScore(NEW_YORK)).toBeNull();
  });

  it("still rates places near a covered city", () => {
    expect(estimateDarkSkyScore({ lat: 36.1147, lng: -115.1728 })).toBe(35);
  });
});

describe("findNearestDarkSkyLocation", () => {
  it("returns the closest site with its distance, however far", () => {
    const site = findNearestDarkSkyLocation(NEW_YORK);
    expect(site.id).toBe("great-basin-nv");
    expect(site.distance).toBeGreaterThan(3000);
    expect(site.distanceDisplay).toMatch(/^\d+ mi$/);
  });
});

describe("findNearestDarkSkyLocation viewing window", () => {
  it("includes ISO instants for the browser to format", () => {
    const site = findNearestDarkSkyLocation(LONDON);
    expect(site.bestWindowStart).toBe(new Date(site.bestWindowStart!).toISOString());
    expect(site.bestWindowEnd).toBe(new Date(site.bestWindowEnd!).toISOString());
    expect(site.timeZone).toBe("America/Los_Angeles");
  });
});
