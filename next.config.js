const { withSentryConfig } = require("@sentry/nextjs");
/** @type {import('next').NextConfig} */
const { withAxiom } = require('next-axiom');
const withBundleAnalyzer = require("@next/bundle-analyzer")({ enabled: process.env.ANALYZE === "true" });
const { getMarketplaceImageCspHost, getTileCspHosts } = require("./next.config.marketplace-csp.js");

const nextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Remote next/image sources are rendered with `unoptimized`, so the
  // optimizer needs no remote hosts.
  images: {
    remotePatterns: []
  },
  async headers() {
    return [
      {
        // Apply security headers to all routes
        source: "/:path*",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY"
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff"
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block"
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin"
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)"
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload"
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; " +
              // 'unsafe-inline' is required for App Router hydration: Next.js
              // emits inline bootstrap/hydration scripts, and a per-request
              // nonce cannot be used here because the pages are statically
              // prerendered (build-time HTML has no runtime nonce). Without
              // this, the site stays stuck on "Loading...".
              "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com https://vitals.vercel-insights.com; " +
              // Without an explicit worker-src, the browser falls back to
              // script-src, which has no 'blob:' source — so Mapbox GL JS's
              // tile-processing Web Worker (loaded from a blob: URL) gets
              // silently blocked and the dark-sky map renders as an empty
              // box on every page that embeds it.
              "worker-src 'self' blob:; " +
              "style-src 'self' 'unsafe-inline'; " +
              `img-src 'self' data: blob: https://images.unsplash.com https://upload.wikimedia.org https://grainy-gradients.vercel.app https://apod.nasa.gov https://*.nasa.gov${marketplaceImageCspHost}${tileCspHosts}; ` +
              "font-src 'self' https://fonts.gstatic.com; " +
              `connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com https://api.n2yo.com https://api.nasa.gov https://api.mapbox.com https://events.mapbox.com https://*.tiles.mapbox.com https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io${tileCspHosts}${getMarketplaceImageCspHost(process.env.R2_ENDPOINT)}; ` +
              "frame-src 'self' https://www.youtube.com https://youtube.com https://player.vimeo.com; " +
              "frame-ancestors 'none'; " +
              "base-uri 'self'; " +
              "form-action 'self'"
          }
        ]
      }
    ];
  }
};

const tileCspHosts = getTileCspHosts(
  process.env.NEXT_PUBLIC_LIGHTPOLLUTION_TILES,
  process.env.R2_PUBLIC_BASE
);

const marketplaceImageCspHost = getMarketplaceImageCspHost(
  process.env.MARKETPLACE_IMAGE_PUBLIC_BASE || process.env.R2_PUBLIC_BASE
);

module.exports = withBundleAnalyzer(withSentryConfig(withAxiom(nextConfig), {
    org: process.env.SENTRY_ORG,
    project: process.env.SENTRY_PROJECT,
    silent: !process.env.CI,
    widenClientFileUpload: true,
    disableLogger: true,
    automaticVercelMonitors: true,
  }));