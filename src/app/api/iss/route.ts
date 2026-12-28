import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";
import tzLookup from "@photostructure/tz-lookup";
import { parseCoordinates } from "@/lib/geo";
import { config } from "@/lib/config";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/rate-limit";
import {
  getISSOrbitData,
  azimuthToDirection
} from "@/lib/iss";

/**
 * GET /api/iss
 *
 * Get ISS current position and upcoming visible passes using satellite.js TLE propagation
 * Query params:
 *   - lat, lng: Location coordinates (optional, defaults to config)
 *   - count: Number of passes to return (default 5, max 10)
 *   - track: Include ground track data (default false)
 */
export async function GET(request: Request) {
  const rateLimit = checkRateLimit(
    `iss:${getClientIp(request)}`,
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

  const countParam = searchParams.get("count");
  const count = Math.min(10, Math.max(1, parseInt(countParam ?? "5", 10) || 5));
  const includeTrack = searchParams.get("track") === "true";

  try {
    const orbitData = await getISSOrbitData(coords, { passCount: count });

    const formattedPasses = orbitData.nextPasses.map((pass) => ({
      ...pass,
      risetime: pass.risetime.toISOString(),
      formatted: {
        riseDirection: azimuthToDirection(pass.riseAzimuth),
        setDirection: azimuthToDirection(pass.setAzimuth),
        maxAltitude: `${Math.round(pass.maxAltitude)}°`
      }
    }));

    return NextResponse.json({
      position: orbitData.position && {
        ...orbitData.position,
        timestamp: orbitData.position.timestamp.toISOString()
      },
      passes: formattedPasses,
      groundTrack: includeTrack
        ? orbitData.groundTrack.map((point) => ({
            lat: point.lat,
            lng: point.lng,
            time: point.time.toISOString()
          }))
        : undefined,
      location: coords,
      timeZone: tzLookup(coords.lat, coords.lng),
      source: orbitData.source,
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("[api/iss] Error:", error);
    Sentry.captureException(error);
    return NextResponse.json(
      {
        error: "Failed to fetch ISS data",
        position: null,
        passes: [],
        location: coords,
        source: "error",
        generatedAt: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}
