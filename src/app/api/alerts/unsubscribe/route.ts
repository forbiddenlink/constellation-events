import { NextResponse } from "next/server";
import { getDbPool, isDatabaseConfigured } from "@/lib/db";
import { checkSharedRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSkyAlertStore } from "@/lib/sky-alerts-store";

/**
 * POST /api/alerts/unsubscribe?token=...
 *
 * RFC 8058 one-click unsubscribe target (List-Unsubscribe-Post), also used by
 * the /alerts/unsubscribe page. The token is the credential, so no sign-in or
 * origin check: mail providers post here from their own servers. GET is not
 * supported, because link scanners would unsubscribe people by prefetching.
 */
export async function POST(request: Request) {
  // Generous: mail providers post one-click unsubscribes from shared servers.
  // Guessing a 192-bit token is not feasible at any rate.
  const limit = await checkSharedRateLimit(`alerts-unsub:${getClientIp(request)}`, {
    limit: 300,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const token = new URL(request.url).searchParams.get("token")?.trim();
  if (!token || token.length > 100) {
    return NextResponse.json({ error: "Missing token" }, { status: 400 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Alerts are not available right now" }, { status: 503 });
  }

  const found = await createSkyAlertStore(getDbPool()).unsubscribe(token);
  if (!found) return NextResponse.json({ error: "Unknown link" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
