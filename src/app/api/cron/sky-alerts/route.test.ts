import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const runSkyAlerts = vi.fn();
vi.mock("@/lib/sky-alerts-run", () => ({ runSkyAlerts }));
vi.mock("@/lib/db", () => ({ getDbPool: () => ({}), isDatabaseConfigured: () => true }));

const { GET } = await import("./route");

const call = (headers: Record<string, string> = {}, query = "") =>
  GET(new Request(`https://site.example/api/cron/sky-alerts${query}`, { headers }));

describe("GET /api/cron/sky-alerts", () => {
  beforeEach(() => {
    runSkyAlerts.mockReset().mockResolvedValue({ checked: 0, aurora: 0, iss: 0, failed: 0, dryRun: false });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("refuses to run when CRON_SECRET is not configured", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const response = await call({ authorization: "Bearer " });
    expect(response.status).toBe(503);
    expect(runSkyAlerts).not.toHaveBeenCalled();
  });

  it("refuses to run with a secret shorter than 16 characters", async () => {
    vi.stubEnv("CRON_SECRET", "short");
    const response = await call({ authorization: "Bearer short" });
    expect(response.status).toBe(503);
    expect(runSkyAlerts).not.toHaveBeenCalled();
  });

  it("rejects a missing or wrong secret", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret-value-0123456789");
    expect((await call()).status).toBe(401);
    expect((await call({ authorization: "Bearer wrong" })).status).toBe(401);
    expect(runSkyAlerts).not.toHaveBeenCalled();
  });

  it("runs with the right secret and passes dry=1 through", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret-value-0123456789");
    const response = await call({ authorization: "Bearer s3cret-value-0123456789" }, "?dry=1");
    expect(response.status).toBe(200);
    expect(runSkyAlerts).toHaveBeenCalledWith(expect.objectContaining({ dryRun: true }));
  });
});
