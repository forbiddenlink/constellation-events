import { describe, expect, it } from "vitest";
import { getMarketplaceImageCspHost, getTileCspHosts } from "./next.config.marketplace-csp.js";

describe("getMarketplaceImageCspHost", () => {
  it("returns nothing when no base is configured", () => {
    expect(getMarketplaceImageCspHost(undefined)).toBe("");
    expect(getMarketplaceImageCspHost("")).toBe("");
  });

  it("returns the origin for a clean URL", () => {
    expect(getMarketplaceImageCspHost("https://pub-xxxx.r2.dev")).toBe(
      " https://pub-xxxx.r2.dev"
    );
  });

  it("drops the path but keeps the origin for a URL with a path", () => {
    expect(getMarketplaceImageCspHost("https://pub-xxxx.r2.dev/marketplace/images")).toBe(
      " https://pub-xxxx.r2.dev"
    );
  });

  it("keeps a non-default port instead of silently dropping it", () => {
    // Regression: the previous implementation built the entry from
    // `https://${url.hostname}`, which discarded the port entirely.
    expect(getMarketplaceImageCspHost("https://cdn.example.com:8443/path")).toBe(
      " https://cdn.example.com:8443"
    );
  });

  it("returns nothing for a bare host with no scheme (fails to parse)", () => {
    expect(getMarketplaceImageCspHost("pub-xxxx.r2.dev")).toBe("");
  });

  it("returns nothing for garbage input", () => {
    expect(getMarketplaceImageCspHost("not a url at all")).toBe("");
  });

  it("returns nothing for a non-http(s) scheme instead of injecting a literal 'null' origin", () => {
    // Regression: URL.origin for an opaque-origin scheme like javascript:
    // is the literal string "null", which would have been appended into
    // the CSP img-src directive as-is.
    expect(getMarketplaceImageCspHost("javascript:alert(1)")).toBe("");
    expect(getMarketplaceImageCspHost("ftp://cdn.example.com")).toBe("");
  });
});

describe("getTileCspHosts", () => {
  it("reduces a tile template URL to its origin", () => {
    expect(getTileCspHosts("https://pub-xxxx.r2.dev/lightpollution/{z}/{x}/{y}.png")).toBe(
      " https://pub-xxxx.r2.dev"
    );
  });

  it("dedupes and skips unset or invalid bases", () => {
    expect(
      getTileCspHosts("https://pub-xxxx.r2.dev/a/{z}.png", undefined, "https://pub-xxxx.r2.dev", "nonsense")
    ).toBe(" https://pub-xxxx.r2.dev");
    expect(getTileCspHosts(undefined, "")).toBe("");
  });
});

describe("getMarketplaceImageCspHost with a pasted multi-line env value", () => {
  it("keeps only the first token instead of gluing the next line into the host", () => {
    expect(
      getMarketplaceImageCspHost("https://pub-xxxx.r2.dev\nMARKETPLACE_IMAGE_PREFIX=marketplace")
    ).toBe(" https://pub-xxxx.r2.dev");
  });

  it.each([
    ["zero-width space", "\u200b"],
    ["zero-width joiner", "\u200d"],
    ["soft hyphen", "\u00ad"],
    ["byte order mark", "\ufeff"],
  ])("splits on an invisible %s, which \\s misses and the URL parser deletes", (_name, sep) => {
    expect(
      getMarketplaceImageCspHost(`https://pub-xxxx.r2.dev${sep}MARKETPLACE_IMAGE_PREFIX=marketplace`)
    ).toBe(" https://pub-xxxx.r2.dev");
  });

  it("drops the entry when the line break was lost and the next line is inside the host", () => {
    expect(
      getMarketplaceImageCspHost("https://pub-xxxx.r2.devMARKETPLACE_IMAGE_PREFIX=marketplace")
    ).toBe("");
  });
});
