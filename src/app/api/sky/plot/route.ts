import { NextResponse } from "next/server";
import tzLookup from "@photostructure/tz-lookup";
import { parseCoordinates } from "@/lib/geo";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/rate-limit";
import { buildSkyPlot } from "@/lib/sky-plot";

const fallbackLocation = { lat: 36.1147, lng: -115.1728 };

/** Live alt-azimuth positions for the home page plate. Computed locally, no upstream calls. */
export async function GET(request: Request) {
  const rateLimit = checkRateLimit(`sky-plot:${getClientIp(request)}`, RATE_LIMITS.externalApi);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded", retryAfterSeconds: rateLimit.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } }
    );
  }
  const { searchParams } = new URL(request.url);
  const coords = parseCoordinates(searchParams.get("lat"), searchParams.get("lng")) ?? fallbackLocation;
  return NextResponse.json({ ...buildSkyPlot(coords), timeZone: tzLookup(coords.lat, coords.lng) });
}
