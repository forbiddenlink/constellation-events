import { beforeEach, describe, expect, it, vi } from "vitest";

const store = { get: vi.fn(), save: vi.fn() };
const sessionUser = vi.fn();
const validOrigin = vi.fn();
vi.mock("@/lib/sky-alerts-store", () => ({ createSkyAlertStore: () => store }));
vi.mock("@/lib/db", () => ({ getDbPool: () => ({}), isDatabaseConfigured: () => true }));
vi.mock("@/lib/marketplace-authz", () => ({ getMarketplaceSessionUser: sessionUser }));
vi.mock("@/lib/marketplace-auth", () => ({ validateOrigin: validOrigin }));
vi.mock("@/lib/rate-limit", () => ({
  checkSharedRateLimit: vi.fn().mockResolvedValue({ allowed: true, retryAfterSeconds: 0 }),
  getClientIp: () => "203.0.113.9",
  RATE_LIMITS: { write: { limit: 10, windowMs: 60000 } },
}));

const { GET, PUT } = await import("./route");

const put = (body: unknown) =>
  PUT(
    new Request("https://site.example/api/alerts", {
      method: "PUT",
      headers: { "content-type": "application/json", origin: "https://site.example" },
      body: JSON.stringify(body),
    })
  );

describe("/api/alerts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionUser.mockResolvedValue({ id: "u1" });
    validOrigin.mockReturnValue({ valid: true, origin: "https://site.example" });
  });

  it("requires a signed-in user", async () => {
    sessionUser.mockResolvedValue(null);
    expect((await GET(new Request("https://site.example/api/alerts"))).status).toBe(401);
    expect((await put({ lat: 1, lng: 2, aurora: true, iss: false })).status).toBe(401);
    expect(store.save).not.toHaveBeenCalled();
  });

  it("returns the user's settings", async () => {
    store.get.mockResolvedValue({ lat: 64.84, lng: -147.72, aurora: true, iss: false });
    const response = await GET(new Request("https://site.example/api/alerts"));
    expect(await response.json()).toEqual({ alerts: { lat: 64.84, lng: -147.72, aurora: true, iss: false } });
    expect(store.get).toHaveBeenCalledWith("u1");
  });

  it("rejects a cross-site write", async () => {
    validOrigin.mockReturnValue({ valid: false, origin: "https://evil.example" });
    expect((await put({ lat: 1, lng: 2, aurora: true, iss: false })).status).toBe(403);
    expect(store.save).not.toHaveBeenCalled();
  });

  it("rejects invalid settings", async () => {
    for (const body of [
      { lat: 91, lng: 0, aurora: true, iss: true },
      { lat: 0, lng: "x", aurora: true, iss: true },
      { lat: 0, lng: 0, aurora: "yes", iss: true },
      null,
    ]) {
      expect((await put(body)).status).toBe(400);
    }
    expect(store.save).not.toHaveBeenCalled();
  });

  it("stores the location rounded to about 1 km", async () => {
    const response = await put({ lat: 64.843721, lng: -147.723456, aurora: true, iss: true });
    expect(response.status).toBe(200);
    expect(store.save).toHaveBeenCalledWith("u1", { lat: 64.84, lng: -147.72, aurora: true, iss: true });
  });
});
