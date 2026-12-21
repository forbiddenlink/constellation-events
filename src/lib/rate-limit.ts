type RateLimitState = {
  count: number;
  resetAt: number;
};

type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
};

const RATE_LIMIT_BUCKETS = new Map<string, RateLimitState>();

// Cleanup expired entries periodically to prevent memory leak
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
let lastCleanup = Date.now();

function cleanupExpiredBuckets() {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;

  for (const [key, state] of RATE_LIMIT_BUCKETS) {
    if (state.resetAt <= now) {
      RATE_LIMIT_BUCKETS.delete(key);
    }
  }
  lastCleanup = now;
}

export function checkRateLimit(key: string, options: { limit: number; windowMs: number }): RateLimitResult {
  // Clean up expired entries periodically
  cleanupExpiredBuckets();
  // A non-numeric env value parses to NaN, which would switch the limit off.
  const limit = Number.isFinite(options.limit) ? options.limit : RATE_LIMITS.write.limit;
  const windowMs = Number.isFinite(options.windowMs) ? options.windowMs : RATE_LIMITS.write.windowMs;
  const now = Date.now();
  const existing = RATE_LIMIT_BUCKETS.get(key);

  let state: RateLimitState;
  if (!existing || existing.resetAt <= now) {
    state = { count: 0, resetAt: now + windowMs };
  } else {
    state = existing;
  }

  if (state.count >= limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((state.resetAt - now) / 1000));
    RATE_LIMIT_BUCKETS.set(key, state);
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAt: state.resetAt,
      retryAfterSeconds
    };
  }

  state.count += 1;
  RATE_LIMIT_BUCKETS.set(key, state);

  const remaining = Math.max(0, limit - state.count);
  return {
    allowed: true,
    limit,
    remaining,
    resetAt: state.resetAt,
    retryAfterSeconds: Math.max(1, Math.ceil((state.resetAt - now) / 1000))
  };
}

/**
 * Rate limit shared by every server instance: one atomic upsert per call in
 * Postgres when DATABASE_URL is set. An in-memory limit is per instance, so on
 * serverless it caps nothing. Falls back to the in-memory limiter (never to no
 * limit) when there is no database or the query fails.
 */
export async function checkSharedRateLimit(
  key: string,
  options: { limit: number; windowMs: number }
): Promise<RateLimitResult> {
  if (!process.env.DATABASE_URL) return checkRateLimit(key, options);
  const limit = Number.isFinite(options.limit) ? options.limit : RATE_LIMITS.write.limit;
  const windowMs = Number.isFinite(options.windowMs) ? options.windowMs : RATE_LIMITS.write.windowMs;
  try {
    const { getDbPool } = await import("@/lib/db");
    const pool = getDbPool();
    const result = await pool.query<{ count: number; reset_at_ms: string; retry_after_s: string }>(
      `INSERT INTO rate_limit_bucket (key, window_start, count) VALUES ($1, now(), 1)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN rate_limit_bucket.window_start <= now() - make_interval(secs => $2)
                      THEN 1 ELSE rate_limit_bucket.count + 1 END,
         window_start = CASE WHEN rate_limit_bucket.window_start <= now() - make_interval(secs => $2)
                             THEN now() ELSE rate_limit_bucket.window_start END
       RETURNING count,
         (extract(epoch from window_start) * 1000 + $2 * 1000)::bigint AS reset_at_ms,
         greatest(1, ceil(extract(epoch from (window_start + make_interval(secs => $2) - now())))) AS retry_after_s`,
      [key, windowMs / 1000]
    );
    // Drop buckets idle for a day so client IPs are not kept indefinitely.
    if (Math.random() < 0.01) {
      pool
        .query("DELETE FROM rate_limit_bucket WHERE window_start < now() - interval '1 day'")
        .catch(() => undefined);
    }
    const row = result.rows[0];
    const count = Number(row.count);
    return {
      allowed: count <= limit,
      limit,
      remaining: Math.max(0, limit - count),
      resetAt: Number(row.reset_at_ms),
      retryAfterSeconds: Number(row.retry_after_s)
    };
  } catch (error) {
    console.warn("[rate-limit] shared store unavailable, using in-memory limit:", (error as Error).message);
    return checkRateLimit(key, options);
  }
}

export function getClientIp(request: Request) {
  // Prefer Vercel's trusted x-real-ip header (set by platform, not spoofable)
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();

  // Fallback to x-forwarded-for, but use rightmost IP
  // The rightmost IP is the one added by the first trusted proxy,
  // while leftmost can be spoofed by the client
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const ips = forwarded.split(",").map((ip) => ip.trim()).filter(Boolean);
    if (ips.length > 0) {
      // Use rightmost IP (closest to server, added by trusted proxy)
      return ips[ips.length - 1];
    }
  }

  return "unknown";
}

export function __resetRateLimitForTests() {
  RATE_LIMIT_BUCKETS.clear();
}

// Default rate limits for different endpoint types
export const RATE_LIMITS = {
  // Read endpoints that call external APIs (protect quota)
  externalApi: { limit: 60, windowMs: 60000 }, // 60/min
  // Write endpoints (more restrictive)
  write: { limit: 10, windowMs: 60000 } // 10/min
} as const;
