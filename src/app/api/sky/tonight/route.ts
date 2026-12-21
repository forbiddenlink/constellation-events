import { NextResponse } from "next/server";
import { tonightHighlights, type TonightObject } from "@/lib/mock";
import { parseCoordinates } from "@/lib/geo";
import { fetchObserverTable, getDefaultTargets, type HorizonsPoint } from "@/lib/horizons";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/rate-limit";
import * as Astronomy from "astronomy-engine";
import { PLANETS, getMoonInfo } from "@/lib/celestial-engine";
import { getObservingTimes, peakDuring } from "../observing";

const fallbackLocation = { lat: 36.1147, lng: -115.1728 };

type TableMap = Map<string, HorizonsPoint[]>;

function buildHighlightsFromHorizons(
  targets: ReturnType<typeof getDefaultTargets>,
  tables: TableMap,
  times: Date[]
) {
  const highlights: TonightObject[] = [];
  // Horizons steps hourly from the request minute, so allow a minute of slack.
  const from = times[0].getTime() - 60_000;
  const to = times[times.length - 1].getTime();

  targets.forEach((target) => {
    const points = (tables.get(target.id) ?? []).filter((point) => {
      if (!point.timeISO) return true;
      const time = Date.parse(point.timeISO);
      return time >= from && time <= to;
    });
    if (!points.length) return;

    const best = points.reduce((max, point) => (point.elevation > max.elevation ? point : max), points[0]);
    if (best.elevation <= 0) return;
    highlights.push({
      id: target.id,
      name: target.name,
      type: target.type,
      // ISO UTC instant; the client formats it in the viewer's local
      // timezone instead of showing a raw JPL "UT" timestamp.
      bestTime: best.timeISO ?? `${best.timeLabel} UT`,
      magnitude: `${Math.round(best.elevation)}°`,
      metricLabel: "Alt",
      highlight: `Peak elevation ${Math.round(best.elevation)}°`
    });
  });

  return highlights;
}

/**
 * Build highlights from celestial-engine when Horizons is unavailable.
 * Positions are evaluated over the coming night, not at the request time.
 */
function buildHighlightsFromCelestialEngine(
  lat: number,
  lon: number,
  times: Date[]
): TonightObject[] {
  const highlights: TonightObject[] = [];

  // Get moon info
  const moonInfo = getMoonInfo(lat, lon, times[0]);
  const moonPeak = peakDuring(Astronomy.Body.Moon, lat, lon, times);
  if (moonPeak.altitude > 0) {
    highlights.push({
      id: "moon",
      name: moonInfo.name,
      type: "Moon Phase",
      bestTime: moonPeak.time.toISOString(),
      magnitude: `${Math.round(moonInfo.illumination)}%`,
      metricLabel: "Illum",
      highlight:
        moonInfo.illumination < 25
          ? "Low glare tonight, ideal for deep sky"
          : moonInfo.illumination > 75
            ? "Bright moon - great for lunar features"
            : "Moderate moonlight",
    });
  }

  // Get visible planets
  PLANETS.forEach((planet) => {
    const peak = peakDuring(planet.body, lat, lon, times);
    if (peak.altitude > 15) {
      highlights.push({
        id: planet.name.toLowerCase(),
        name: `${planet.name} ${planet.symbol}`,
        type: "Planet",
        bestTime: peak.time.toISOString(),
        magnitude: `${Math.round(peak.altitude)}°`,
        metricLabel: "Alt",
        highlight: `Peak elevation ${Math.round(peak.altitude)}°`,
      });
    }
  });

  return highlights;
}

export async function GET(request: Request) {
  const rateLimit = checkRateLimit(
    `sky-tonight:${getClientIp(request)}`,
    RATE_LIMITS.externalApi
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded", retryAfterSeconds: rateLimit.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const coords = parseCoordinates(searchParams.get("lat"), searchParams.get("lng")) ?? fallbackLocation;
  const times = getObservingTimes(coords.lat, coords.lng);

  try {
    const targets = getDefaultTargets();
    const tables = await Promise.all(
      targets.map(async (target) => [target.id, await fetchObserverTable(target, coords, 24)] as const)
    );

    const tableMap: TableMap = new Map(tables);
    const highlights = buildHighlightsFromHorizons(targets, tableMap, times);

    // An empty list with data means nothing is up, which is a real answer.
    if (tables.some(([, points]) => points.length > 0)) {
      return NextResponse.json({
        highlights,
        source: "JPL Horizons",
        generatedAt: new Date().toISOString(),
      });
    }

    // Horizons returned no data - use celestial-engine
    const celestialHighlights = buildHighlightsFromCelestialEngine(
      coords.lat,
      coords.lng,
      times
    );

    return NextResponse.json({
      highlights:
        celestialHighlights.length > 0 ? celestialHighlights : tonightHighlights,
      source: celestialHighlights.length > 0 ? "astronomy-engine" : "mock",
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("sky/tonight: Horizons unavailable", error);
    // Use celestial-engine for real calculations when Horizons is unavailable
    const celestialHighlights = buildHighlightsFromCelestialEngine(
      coords.lat,
      coords.lng,
      times
    );

    return NextResponse.json({
      highlights:
        celestialHighlights.length > 0 ? celestialHighlights : tonightHighlights,
      source: celestialHighlights.length > 0 ? "astronomy-engine" : "mock",
      generatedAt: new Date().toISOString(),
      error: "Horizons unavailable",
    });
  }
}
