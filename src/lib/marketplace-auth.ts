import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

const WRITE_TOKEN_HEADER = "x-marketplace-write-token";

type WriteAuthResult = {
  allowed: boolean;
  writeProtected: boolean;
};

function getConfiguredToken() {
  return process.env.MARKETPLACE_WRITE_TOKEN?.trim() || "";
}

/**
 * Timing-safe token comparison to prevent timing attacks.
 * Compares tokens in constant time regardless of where they differ.
 */
function tokensMatch(provided: string, configured: string): boolean {
  if (provided.length === 0 || configured.length === 0) {
    return false;
  }
  // Pad to same length to prevent length-based timing leaks
  const maxLen = Math.max(provided.length, configured.length);
  const providedBuf = Buffer.alloc(maxLen);
  const configuredBuf = Buffer.alloc(maxLen);
  providedBuf.write(provided);
  configuredBuf.write(configured);
  // timingSafeEqual requires equal length buffers
  return provided.length === configured.length && timingSafeEqual(providedBuf, configuredBuf);
}

export function getMarketplaceWriteAuth(request: Request): WriteAuthResult {
  const configuredToken = getConfiguredToken();
  if (!configuredToken) {
    // Fail CLOSED: no token configured means writes are unavailable, not
    // open to anyone. Callers return 503 when writeProtected is false,
    // never treat it as "no auth needed".
    return { allowed: false, writeProtected: false };
  }

  const providedToken = request.headers.get(WRITE_TOKEN_HEADER)?.trim() || "";
  return {
    allowed: tokensMatch(providedToken, configuredToken),
    writeProtected: true
  };
}

/**
 * Shared gate for marketplace write/moderation routes. Returns a response
 * to send back immediately (503 when writes aren't configured at all, 401
 * when the provided token doesn't match), or null when the request may
 * proceed. Centralized so every write route fails closed the same way.
 */
export function getMarketplaceWriteAuthResponse(request: Request): NextResponse | null {
  const auth = getMarketplaceWriteAuth(request);

  if (!auth.writeProtected) {
    return NextResponse.json(
      { error: "Marketplace writes are not configured" },
      { status: 503 }
    );
  }

  if (!auth.allowed) {
    return NextResponse.json(
      {
        error: "Write access denied",
        details: `Provide ${WRITE_TOKEN_HEADER} header`
      },
      { status: 401 }
    );
  }

  return null;
}

export function isMarketplaceWriteProtected() {
  return Boolean(getConfiguredToken());
}

export function getMarketplaceWriteTokenHeaderName() {
  return WRITE_TOKEN_HEADER;
}

/**
 * Validate Origin header for CSRF protection
 * Returns true if the origin is allowed, false otherwise
 */
export function validateOrigin(request: Request): { valid: boolean; origin: string | null } {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");

  // If no origin header, check referer as fallback
  // A Referer that does not parse is kept as-is so it fails the match below.
  const sourceUrl = origin || (referer ? (toOrigin(referer) ?? referer) : null);

  if (!sourceUrl) {
    // No origin info - could be same-origin request or server-to-server
    // Allow if there's a valid write token (API client)
    const auth = getMarketplaceWriteAuth(request);
    return { valid: auth.allowed && auth.writeProtected, origin: null };
  }

  // Get allowed origins from environment or use defaults
  const allowedOrigins = getAllowedOrigins();

  // Scheme, host and port must all match; subdomains have to be listed.
  const source = toOrigin(sourceUrl);
  const isAllowed = allowedOrigins.some(
    (allowed) => allowed === "*" || (source !== null && toOrigin(allowed) === source)
  );

  return { valid: isAllowed, origin: sourceUrl };
}

function toOrigin(value: string): string | null {
  try {
    const { origin } = new URL(value);
    // Opaque origins serialize as "null" and must never match each other.
    return origin === "null" ? null : origin;
  } catch {
    return null;
  }
}

function getAllowedOrigins(): string[] {
  const configured = process.env.MARKETPLACE_ALLOWED_ORIGINS?.trim();
  if (configured) {
    return configured.split(",").map((o) => o.trim()).filter(Boolean);
  }

  // Default to same-origin only in production, allow localhost in development
  if (process.env.NODE_ENV === "production") {
    // VERCEL_URL is the per-deployment host, so the public domains are listed too.
    const { VERCEL_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
    return [
      VERCEL_URL && `https://${VERCEL_URL}`,
      VERCEL_PROJECT_PRODUCTION_URL && `https://${VERCEL_PROJECT_PRODUCTION_URL}`,
      process.env.NEXT_PUBLIC_SITE_URL,
      process.env.NEXT_PUBLIC_APP_URL
    ].filter((value): value is string => Boolean(value));
  }

  return ["http://localhost:3000", "http://127.0.0.1:3000"];
}
