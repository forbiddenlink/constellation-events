import * as Astronomy from "astronomy-engine";
import { PLANETS, getBodyPosition, getMoonInfo } from "@/lib/celestial-engine";
import { findNearbyDarkSkyLocations } from "@/lib/locations";
import type { Coordinates } from "@/lib/geo";

/** Plate radius in SVG user units. The horizon is the outer ring, the zenith the centre. */
export const PLATE_RADIUS = 100;
const SITE_RANGE_KM = 500;
const KM_TO_MI = 0.621371;

/**
 * Altitude and azimuth to a point on the plate. North is up and east is on the
 * left, the way a chart reads when you hold it overhead and face south.
 */
export function polarPoint(altitude: number, azimuth: number, radius = PLATE_RADIUS): { x: number; y: number } {
  const r = (radius * (90 - altitude)) / 90;
  const a = (azimuth * Math.PI) / 180;
  return { x: -r * Math.sin(a), y: -r * Math.cos(a) };
}

/** Initial great-circle bearing from one place to another, degrees clockwise from north. */
export function bearingDegrees(from: Coordinates, to: Coordinates): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLng = rad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(rad(to.lat));
  const x =
    Math.cos(rad(from.lat)) * Math.sin(rad(to.lat)) - Math.sin(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/**
 * The moment the plate shows. After dark that is now; in daylight it is the
 * hour after civil dusk, because a plate of planets under a noon Sun would
 * answer the wrong question.
 */
export function plotMoment(coords: Coordinates, now: Date = new Date()): { at: Date; mode: "now" | "dusk" } {
  const sun = getBodyPosition(Astronomy.Body.Sun, coords.lat, coords.lng, now);
  if (sun.altitude < -6) return { at: now, mode: "now" };
  // Search forward from the instant itself. getSunTimes starts at server-local midnight,
  // which lands on the wrong evening when the server clock is UTC.
  const observer = new Astronomy.Observer(coords.lat, coords.lng, 0);
  const dusk = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, Astronomy.MakeTime(now), 1, -6);
  if (!dusk) return { at: now, mode: "now" };
  return { at: new Date(dusk.date.getTime() + 60 * 60 * 1000), mode: "dusk" };
}

export type PlotBody = {
  id: string;
  name: string;
  symbol: string;
  altitude: number;
  azimuth: number;
  up: boolean;
  x: number;
  y: number;
};

export type PlotSite = { name: string; bearing: number; distanceMi: number; score: number };

export type SkyPlot = {
  at: string;
  mode: "now" | "dusk";
  bodies: PlotBody[];
  moon: { phase: number; illumination: number; name: string };
  site: PlotSite | null;
};

/** Moon, Sun-side planets and the best dark-sky site, all placed from astronomy-engine. */
export function buildSkyPlot(coords: Coordinates, now: Date = new Date()): SkyPlot {
  const { at: date, mode } = plotMoment(coords, now);
  const place = (id: string, name: string, symbol: string, body: Astronomy.Body): PlotBody => {
    const pos = getBodyPosition(body, coords.lat, coords.lng, date);
    return {
      id,
      name,
      symbol,
      altitude: pos.altitude,
      azimuth: pos.azimuth,
      up: pos.altitude > 0,
      ...polarPoint(Math.max(pos.altitude, 0), pos.azimuth)
    };
  };

  const bodies = [
    place("moon", "Moon", "☾", Astronomy.Body.Moon),
    ...PLANETS.map((p) => place(p.name.toLowerCase(), p.name, p.symbol, p.body))
  ];
  const moon = getMoonInfo(coords.lat, coords.lng, date);

  const sites = findNearbyDarkSkyLocations(coords, SITE_RANGE_KM, 10);
  const best = sites.reduce<(typeof sites)[number] | null>(
    (top, s) => (top === null || s.darkSkyScore > top.darkSkyScore ? s : top),
    null
  );

  return {
    at: date.toISOString(),
    mode,
    bodies,
    moon: { phase: moon.phase, illumination: moon.illumination, name: moon.name },
    site: best
      ? {
          name: best.name,
          bearing: bearingDegrees(coords, best.coordinates),
          distanceMi: Math.round(best.distance * KM_TO_MI),
          score: best.darkSkyScore
        }
      : null
  };
}
