import { describe, it, expect } from "vitest";
import * as Astronomy from "astronomy-engine";
import { polarPoint, bearingDegrees, buildSkyPlot, plotMoment } from "./sky-plot";

const LAS_VEGAS = { lat: 36.1147, lng: -115.1728 };
const WHEN = new Date("2026-12-02T05:00:00.000Z");

describe("polarPoint", () => {
  it("puts the zenith at the centre", () => {
    const p = polarPoint(90, 123, 100);
    expect(p.x).toBeCloseTo(0, 6);
    expect(p.y).toBeCloseTo(0, 6);
  });

  it("puts the horizon on the outer ring, north up and east on the left (looking up)", () => {
    const n = polarPoint(0, 0, 100);
    const e = polarPoint(0, 90, 100);
    const s = polarPoint(0, 180, 100);
    const w = polarPoint(0, 270, 100);
    expect([n.x, n.y]).toEqual([expect.closeTo(0, 6), expect.closeTo(-100, 6)]);
    expect([e.x, e.y]).toEqual([expect.closeTo(-100, 6), expect.closeTo(0, 6)]);
    expect([s.x, s.y]).toEqual([expect.closeTo(0, 6), expect.closeTo(100, 6)]);
    expect([w.x, w.y]).toEqual([expect.closeTo(100, 6), expect.closeTo(0, 6)]);
  });

  it("puts 45 degrees altitude at half the radius", () => {
    const p = polarPoint(45, 0, 100);
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(50, 6);
  });
});

describe("bearingDegrees", () => {
  it("gives cardinal bearings", () => {
    expect(bearingDegrees({ lat: 0, lng: 0 }, { lat: 10, lng: 0 })).toBeCloseTo(0, 3);
    expect(bearingDegrees({ lat: 0, lng: 0 }, { lat: 0, lng: 10 })).toBeCloseTo(90, 3);
    expect(bearingDegrees({ lat: 0, lng: 0 }, { lat: -10, lng: 0 })).toBeCloseTo(180, 3);
    expect(bearingDegrees({ lat: 0, lng: 0 }, { lat: 0, lng: -10 })).toBeCloseTo(270, 3);
  });
});

describe("buildSkyPlot", () => {
  it("places the moon where astronomy-engine puts it", () => {
    const plot = buildSkyPlot(LAS_VEGAS, WHEN);
    const observer = new Astronomy.Observer(LAS_VEGAS.lat, LAS_VEGAS.lng, 0);
    const time = Astronomy.MakeTime(WHEN);
    const eq = Astronomy.Equator(Astronomy.Body.Moon, time, observer, true, true);
    const hor = Astronomy.Horizon(time, observer, eq.ra, eq.dec, "normal");
    const moon = plot.bodies.find((b) => b.id === "moon");
    expect(moon).toBeDefined();
    expect(moon!.altitude).toBeCloseTo(hor.altitude, 4);
    expect(moon!.azimuth).toBeCloseTo(hor.azimuth, 4);
  });

  it("marks every body up or down by altitude and keeps up bodies inside the ring", () => {
    const plot = buildSkyPlot(LAS_VEGAS, WHEN);
    expect(plot.bodies.length).toBe(8);
    for (const b of plot.bodies) {
      expect(b.up).toBe(b.altitude > 0);
      if (b.up) expect(Math.hypot(b.x, b.y)).toBeLessThanOrEqual(100.0001);
    }
  });

  it("points at the best nearby dark-sky site with a bearing and distance", () => {
    const plot = buildSkyPlot(LAS_VEGAS, WHEN);
    expect(plot.site).not.toBeNull();
    expect(plot.site!.bearing).toBeGreaterThanOrEqual(0);
    expect(plot.site!.bearing).toBeLessThan(360);
    expect(plot.site!.distanceMi).toBeGreaterThan(0);
  });

  it("returns no site when nothing is within range", () => {
    const plot = buildSkyPlot({ lat: -33.9, lng: 151.2 }, WHEN);
    expect(plot.site).toBeNull();
  });
});

describe("plotMoment", () => {
  it("keeps the current time after dark", () => {
    const m = plotMoment(LAS_VEGAS, WHEN);
    expect(m.mode).toBe("now");
    expect(m.at.getTime()).toBe(WHEN.getTime());
  });

  it("moves a daytime request to dusk, when the Sun is below the horizon", () => {
    const noon = new Date("2026-12-01T20:00:00.000Z");
    const m = plotMoment(LAS_VEGAS, noon);
    expect(m.mode).toBe("dusk");
    expect(m.at.getTime()).toBeGreaterThan(noon.getTime());
    const observer = new Astronomy.Observer(LAS_VEGAS.lat, LAS_VEGAS.lng, 0);
    const t = Astronomy.MakeTime(m.at);
    const eq = Astronomy.Equator(Astronomy.Body.Sun, t, observer, true, true);
    expect(Astronomy.Horizon(t, observer, eq.ra, eq.dec, "normal").altitude).toBeLessThan(-3);
  });
});
