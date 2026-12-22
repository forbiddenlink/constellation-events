import { beforeEach, describe, expect, it, vi } from "vitest";

const store = { unsubscribe: vi.fn() };
vi.mock("@/lib/sky-alerts-store", () => ({ createSkyAlertStore: () => store }));
vi.mock("@/lib/db", () => ({ getDbPool: () => ({}), isDatabaseConfigured: () => true }));
vi.mock("@/lib/rate-limit", () => ({
  checkSharedRateLimit: vi.fn().mockResolvedValue({ allowed: true, retryAfterSeconds: 0 }),
  getClientIp: () => "203.0.113.9",
}));

const { POST } = await import("./route");

const post = (query: string) =>
  POST(new Request(`https://site.example/api/alerts/unsubscribe${query}`, {
    method: "POST",
    body: "List-Unsubscribe=One-Click",
  }));

describe("POST /api/alerts/unsubscribe", () => {
  beforeEach(() => vi.clearAllMocks());

  it("turns alerts off for a valid token (one-click, no sign-in)", async () => {
    store.unsubscribe.mockResolvedValue(true);
    const response = await post("?token=tok_123");
    expect(response.status).toBe(200);
    expect(store.unsubscribe).toHaveBeenCalledWith("tok_123");
  });

  it("returns 404 for an unknown token and 400 for none", async () => {
    store.unsubscribe.mockResolvedValue(false);
    expect((await post("?token=nope")).status).toBe(404);
    expect((await post("")).status).toBe(400);
  });
});
