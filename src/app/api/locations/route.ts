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

  const maxDistance = clamp(parseInt(searchParams.get("maxDistance") || "200", 10) || 200, 1, 1000);
  const limit = clamp(parseInt(searchParams.get("limit") || "10", 10) || 10, 1, 50);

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
      nearest = {
        ...site,
        darkSkyScore: clamp(site.darkSkyScore - moonPenalty + weatherAdjustment, 25, 99)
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
    return NextResponse.json(
      {
        error: "Failed to fetch locations",
        location: coords
      },
      { status: 500 }
    );
  }
}
