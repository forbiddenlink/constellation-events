// Reset and verification links carry one-time tokens. Keep them out of
// analytics, performance and error reports.
const TOKEN_PARAM = /((?:^|[?&])token=)[^&#]*/gi;
const RESET_PATH = /(\/reset-password\/)[^/?#]+/gi;

export function scrubUrl(url: string): string {
  return url.replace(TOKEN_PARAM, "$1REDACTED").replace(RESET_PATH, "$1REDACTED");
}

// Sentry events can hold circular references (request objects, errors with
// cause chains), so each object maps to its scrubbed copy and a cycle reuses it.
function scrubValue(value: unknown, seen: WeakMap<object, unknown> = new WeakMap()): unknown {
  if (typeof value === "string") return scrubUrl(value);
  if (!value || typeof value !== "object") return value;
  const done = seen.get(value);
  if (done !== undefined) return done;
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    seen.set(value, out);
    for (const item of value) out.push(scrubValue(item, seen));
    return out;
  }
  const out: Record<string, unknown> = {};
  seen.set(value, out);
  for (const [key, inner] of Object.entries(value)) {
    out[key] =
      key.toLowerCase() === "token" && typeof inner === "string" ? "REDACTED" : scrubValue(inner, seen);
  }
  return out;
}

/** Scrubs token-bearing URLs anywhere in a Sentry event, transaction or breadcrumb. */
export function scrubSentryEvent<T>(event: T): T {
  return scrubValue(event) as T;
}
