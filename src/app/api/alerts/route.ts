import { NextResponse } from "next/server";
import { getDbPool, isDatabaseConfigured } from "@/lib/db";
import { validateOrigin } from "@/lib/marketplace-auth";
import { getMarketplaceSessionUser } from "@/lib/marketplace-authz";
import { checkSharedRateLimit, getClientIp, RATE_LIMITS } from "@/lib/rate-limit";
import { createSkyAlertStore, type SkyAlertSettings } from "@/lib/sky-alerts-store";

/** Two decimals is about 1 km: plenty for sky alerts, and no precise home address. */
const coarsen = (value: number) => Math.round(value * 100) / 100;

function parseSettings(body: unknown): SkyAlertSettings | null {
  if (!body || typeof body !== "object") return null;
  const { lat, lng, aurora, iss } = body as Record<string, unknown>;
  if (typeof lat !== "number" || !Number.isFinite(lat) || lat < -90 || lat > 90) return null;
  if (typeof lng !== "number" || !Number.isFinite(lng) || lng < -180 || lng > 180) return null;
  if (typeof aurora !== "boolean" || typeof iss !== "boolean") return null;
  return { lat: coarsen(lat), lng: coarsen(lng), aurora, iss };
}

function unavailable() {
  return NextResponse.json({ error: "Alerts are not available right now" }, { status: 503 });
}

/** GET /api/alerts: the signed-in user's alert settings, or null. */
export async function GET(request: Request) {
  if (!isDatabaseConfigured()) return unavailable();
  const user = await getMarketplaceSessionUser(request);
  if (!user) return NextResponse.json({ error: "Sign in to manage alerts" }, { status: 401 });
  const alerts = await createSkyAlertStore(getDbPool()).get(user.id);
  return NextResponse.json({ alerts });
}

/** PUT /api/alerts: save the signed-in user's alert settings. */
export async function PUT(request: Request) {
  if (!validateOrigin(request).valid) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  if (!isDatabaseConfigured()) return unavailable();
  const user = await getMarketplaceSessionUser(request);
  if (!user) return NextResponse.json({ error: "Sign in to manage alerts" }, { status: 401 });

  const limit = await checkSharedRateLimit(`alerts:${user.id}:${getClientIp(request)}`, RATE_LIMITS.write);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many changes. Try again shortly." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const settings = parseSettings(await request.json().catch(() => null));
  if (!settings) return NextResponse.json({ error: "Invalid alert settings" }, { status: 400 });

  await createSkyAlertStore(getDbPool()).save(user.id, settings);
  return NextResponse.json({ alerts: settings });
}
