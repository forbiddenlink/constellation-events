import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";
import { clamp } from "@/lib/geo";
import { parseCoordinates } from "@/lib/geo";
import {
  findNearbyDarkSkyLocations,
  findNearestDarkSkyLocation,
  estimateDarkSkyScore
} from "@/lib/locations";
import { config } from "@/lib/config";
import { calculateMoonPhase } from "@/lib/astronomy";
import { fetchSkyQuality } from "@/lib/weather";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/rate-limit";

const DEFAULT_MAX_DISTANCE_KM = 200;
const DEFAULT_LIMIT = 10;

/** A parsed 0 is a real value to clamp; only non-numbers take the default. */
function parseBounded(value: string | null, fallback: number, max: number) {
  const parsed = parseInt(value ?? "", 10);
  return clamp(Number.isFinite(parsed) ? parsed : fallback, 1, max);
}

/**
 * GET /api/locations
 * 
 * Find dark-sky observation locations near user
 * Query params: lat, lng, maxDistance (km), limit
 */
export async function GET(request: Request) {
  const rateLimit = checkRateLimit(
    `locations:${getClientIp(request)}`,
    RATE_LIMITS.externalApi
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded", retryAfterSeconds: rateLimit.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const coords = parseCoordinates(
    searchParams.get("lat"),
    searchParams.get("lng")
  ) ?? config.defaultLocation;

  const maxDistance = parseBounded(searchParams.get("maxDistance"), DEFAULT_MAX_DISTANCE_KM, 1000);
  const limit = parseBounded(searchParams.get("limit"), DEFAULT_LIMIT, 50);

  try {
    const [skyQuality, moonPhase] = await Promise.all([
      fetchSkyQuality(coords.lat, coords.lng).catch(() => null),
      Promise.resolve(calculateMoonPhase())
    ]);

    const moonPenalty = Math.round(moonPhase.illumination * 0.1);
    const weatherAdjustment = skyQuality ? Math.round((skyQuality.quality - 60) * 0.2) : 0;

    const locations = findNearbyDarkSkyLocations(coords, maxDistance, limit)
      .map((location, index) => ({
        ...location,
        darkSkyScore: clamp(
          location.darkSkyScore - moonPenalty + weatherAdjustment - index,
          25,
          99
        )
      }))
      .sort((a, b) => b.darkSkyScore - a.darkSkyScore);

    const estimate = estimateDarkSkyScore(coords);
    const userDarkSkyScore = estimate === null
      ? null
      : clamp(estimate - moonPenalty + weatherAdjustment, 20, 99);

    let nearest = null;
    if (locations.length === 0) {
      const site = findNearestDarkSkyLocation(coords);
      // The requester's weather says nothing about a site far away.
      const sharesWeather = (site.distance ?? Infinity) <= DEFAULT_MAX_DISTANCE_KM;
      nearest = {
        ...site,
        darkSkyScore: clamp(
          site.darkSkyScore - moonPenalty + (sharesWeather ? weatherAdjustment : 0),
          25,
          99
        )
      };
    }

    return NextResponse.json({
      location: coords,
      userDarkSkyScore,
      conditions: {
        moonIllumination: moonPhase.illumination,
        weatherQuality: skyQuality?.quality ?? null,
        cloudCover: skyQuality?.cloudCover ?? null,
        weatherSource: skyQuality?.source ?? null
      },
      locations,
      nearest,
      count: locations.length,
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("[api/locations] Error:", error);
    Sentry.captureException(error);
    return NextResponse.json(
      {
        error: "Failed to fetch locations",
        location: coords
      },
      { status: 500 }
    );
  }
}
