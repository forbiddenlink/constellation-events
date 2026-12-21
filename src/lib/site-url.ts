/**
 * Resolves the canonical production URL used for metadata (metadataBase,
 * canonical) and the sitemap. Order: explicit NEXT_PUBLIC_SITE_URL (set in
 * Vercel), then Vercel's own production-domain system env, then the known
 * production URL as a last-resort literal. Never falls back to localhost
 * or another product's domain.
 */
export function getSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL;
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return "https://constellation-events.vercel.app";
}

/**
 * Origins this deployment is served from in production: the per-deployment
 * host, the production domain and any explicitly configured public URLs.
 */
export function getProductionOrigins(): string[] {
  const { VERCEL_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
  return [
    VERCEL_URL && `https://${VERCEL_URL}`,
    VERCEL_PROJECT_PRODUCTION_URL && `https://${VERCEL_PROJECT_PRODUCTION_URL}`,
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.NEXT_PUBLIC_APP_URL,
  ].filter((value): value is string => Boolean(value));
}
