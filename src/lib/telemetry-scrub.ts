// Reset and verification links carry one-time tokens. Keep them out of
// analytics, performance and error reports.
const TOKEN_PARAM = /((?:^|[?&])token=)[^&#]*/gi;
const RESET_PATH = /(\/reset-password\/)[^/?#]+/gi;

export function scrubUrl(url: string): string {
  return url.replace(TOKEN_PARAM, "$1REDACTED").replace(RESET_PATH, "$1REDACTED");
}

function scrubValue(value: unknown): unknown {
  if (typeof value === "string") return scrubUrl(value);
  if (Array.isArray(value)) return value.map(scrubValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [
        key,
        key.toLowerCase() === "token" && typeof inner === "string" ? "REDACTED" : scrubValue(inner),
      ]),
    );
  }
  return value;
}

/** Scrubs token-bearing URLs anywhere in a Sentry event, transaction or breadcrumb. */
export function scrubSentryEvent<T>(event: T): T {
  return scrubValue(event) as T;
}
