import * as Sentry from "@sentry/nextjs";
import { NextRequest, NextResponse } from "next/server";
import { getAPOD } from "@/lib/nasa";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const FIRST_APOD_DATE = "1995-06-16";

function isValidApodDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  // Round-trip rejects impossible days such as 2026-02-30
  if (Number.isNaN(parsed.getTime()) || !parsed.toISOString().startsWith(date)) return false;
  return date >= FIRST_APOD_DATE && date <= new Date().toISOString().slice(0, 10);
}

/**
 * GET /api/apod
 *
 * Fetch NASA Astronomy Picture of the Day
 *
 * Query params:
 * - date: Optional date in YYYY-MM-DD format
 */
export async function GET(request: NextRequest) {
  const rateLimit = checkRateLimit(
    `apod:${getClientIp(request)}`,
    RATE_LIMITS.externalApi
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded", retryAfterSeconds: rateLimit.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } }
    );
  }

  try {
    const searchParams = request.nextUrl.searchParams;
    const date = searchParams.get("date") || undefined;

    if (date && !isValidApodDate(date)) {
      return NextResponse.json(
        { error: `date must be YYYY-MM-DD between ${FIRST_APOD_DATE} and today` },
        { status: 400 }
      );
    }

    const apod = await getAPOD(date);

    return NextResponse.json(apod, {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200"
      }
    });
  } catch (error) {
    console.error("[api/apod] Error:", error);
    Sentry.captureException(error);
    return NextResponse.json(
      { error: "Failed to fetch APOD" },
      { status: 500 }
    );
  }
}
