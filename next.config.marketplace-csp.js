// Marketplace listing images can be served from the configured R2/CDN public
// base (see src/lib/marketplace-images.ts). Without this, uploaded listing
// images render broken in the browser because the CSP img-src directive
// silently blocks them — the domain allowlist for uploads and the CSP
// allowlist for rendering must agree.
//
// Split out of next.config.js (which Node loads directly, not through the
// TypeScript/Vitest pipeline) so this parsing logic has a real unit test
// instead of only being exercised indirectly through a build.
function getMarketplaceImageCspHost(base) {
  if (!base) return "";
  // A pasted env value can carry a newline plus the next line
  // ("https://pub-x.r2.dev\nMARKETPLACE_IMAGE_PREFIX=..."). The URL parser
  // drops newlines rather than failing, which glued the second line into the
  // hostname and produced an img-src entry matching nothing. Keep only the
  // first whitespace-separated token. Invisible format characters (zero-width
  // space/joiners, soft hyphen, word joiner) count as separators too: \s does
  // not match them, and the URL parser's IDNA mapping deletes them from the
  // host, which glued the next line in just like a raw newline did.
  const first = String(base)
    .trim()
    .split(/[\s\u00ad\u180e\u200b-\u200f\u2060]+/)[0];
  try {
    const url = new URL(first);
    // Hardcoding "https://" + hostname silently dropped a non-default port
    // (e.g. a base with :8443), producing a CSP entry that doesn't match
    // where images are actually served. It also let a non-http(s) scheme
    // (e.g. "javascript:") through: URL.origin for an opaque-origin scheme
    // is the literal string "null", which got appended into img-src as-is.
    // url.origin carries the real protocol, host, and port together, and
    // we skip the entry entirely for anything that isn't http(s).
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    // A value that lost its line break entirely ("...r2.devMARKETPLACE_IMAGE_
    // PREFIX=marketplace") still parses, with the next line inside the
    // hostname. Browsers reject such a source and log a CSP error on every
    // page, so only emit hostnames made of DNS characters (or an IPv6
    // literal).
    if (!/^([a-z0-9-]+\.)*[a-z0-9-]+$/.test(url.hostname) && !url.hostname.startsWith("[")) {
      return "";
    }
    return ` ${url.origin}`;
  } catch {
    return "";
  }
}

// Light-pollution tiles are served from the R2 public host named in
// NEXT_PUBLIC_LIGHTPOLLUTION_TILES (a {z}/{x}/{y} template URL) or, as a
// fallback, R2_PUBLIC_BASE. Mapbox GL fetches raster tiles with fetch/XHR, so
// the host must be in connect-src as well as img-src. Returns the unique,
// space-prefixed origins (never a path or template) to append to a directive.
function getTileCspHosts(...bases) {
  const seen = [];
  for (const base of bases) {
    if (!base) continue;
    // The template contains {z}/{x}/{y}; URL() tolerates it, and we only use
    // the origin, so no placeholder text can leak into the CSP.
    const host = getMarketplaceImageCspHost(String(base).trim());
    if (host && !seen.includes(host)) seen.push(host);
  }
  return seen.join("");
}

module.exports = { getMarketplaceImageCspHost, getTileCspHosts };
