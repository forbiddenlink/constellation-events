import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/lib/horizons", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/horizons")>()),
  fetchObserverTable: vi.fn(),
}));

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

import * as Sentry from "@sentry/nextjs";
import * as Astronomy from "astronomy-engine";
import { fetchObserverTable, type HorizonsPoint } from "@/lib/horizons";
import { getBodyPosition } from "@/lib/celestial-engine";
import { GET } from "./route";

const mockTable = vi.mocked(fetchObserverTable);
// Noon in Las Vegas; the coming night runs roughly 01:00-14:00 UTC.
const NOW = new Date("2026-12-21T20:00:00Z");
const request = () => new Request("http://localhost/api/sky/tonight?lat=36.11&lng=-115.17");

const point = (timeISO: string, elevation: number): HorizonsPoint => ({
  timeLabel: timeISO,
  timeISO,
  azimuth: 180,
  elevation,
});

describe("GET /api/sky/tonight", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockTable.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("lists only objects above the horizon during the observing night", async () => {
    mockTable.mockImplementation(async (target) => {
      const day = "2026-12-21T21:00:00.000Z";
      const night = "2026-12-22T05:00:00.000Z";
      if (target.id === "saturn") return [point(day, -20), point(night, 30)];
      if (target.id === "venus") return [point(day, 40), point(night, -10)];
      return [point(day, -5), point(night, -1)];
    });

    const body = await (await GET(request())).json();

    expect(body.highlights.map((h: { id: string }) => h.id)).toEqual(["saturn"]);
    expect(body.highlights[0].bestTime).toBe("2026-12-22T05:00:00.000Z");
    expect(body.timeZone).toMatch(/^[A-Z][a-z]+\/\w+/);
  });

  it("reports the outage to Sentry when it serves fallback data", async () => {
    const outage = new Error("Horizons request failed: 503");
    mockTable.mockRejectedValue(outage);

    expect((await GET(request())).status).toBe(200);

    expect(Sentry.captureException).toHaveBeenCalledWith(outage);
  });

  it("evaluates the fallback at the observing time, not at the request time", async () => {
    mockTable.mockRejectedValue(new Error("Horizons request failed: 503"));

    const body = await (await GET(request())).json();

    expect(body.source).toBe("astronomy-engine");
    expect(body.highlights.length).toBeGreaterThan(0);
    for (const item of body.highlights) {
      const when = new Date(item.bestTime);
      const sun = getBodyPosition(Astronomy.Body.Sun, 36.11, -115.17, when);
      const id = `${item.id[0].toUpperCase()}${item.id.slice(1)}` as keyof typeof Astronomy.Body;
      const object = getBodyPosition(Astronomy.Body[id], 36.11, -115.17, when);
      expect(sun.altitude).toBeLessThan(-6);
      expect(object.altitude).toBeGreaterThan(0);
    }
  });

  it("does not return the raw upstream error message", async () => {
    mockTable.mockRejectedValue(new Error("internal upstream detail"));

    const body = await (await GET(request())).json();

    expect(body.error).toBe("Horizons unavailable");
    expect(console.error).toHaveBeenCalled();
  });

  it("reports no dark window, not daytime objects, in polar summer", async () => {
    vi.setSystemTime(new Date("2026-06-21T11:00:00Z"));
    mockTable.mockResolvedValue([point("2026-06-21T11:00:00.000Z", 30)]);

    const response = await GET(new Request("http://localhost/api/sky/tonight?lat=69.65&lng=18.96"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({ highlights: [], darkWindow: false });
    expect(body.source).not.toBe("mock");
  });

  it("uses local positions when no Horizons row falls inside a short dark window", async () => {
    // Oulu: the only dark sample is 22:30 UTC, between the hourly rows.
    vi.setSystemTime(new Date("2026-07-30T12:00:00Z"));
    mockTable.mockResolvedValue([
      point("2026-07-30T22:00:00.000Z", 20),
      point("2026-07-30T23:00:00.000Z", 20),
    ]);

    const body = await (await GET(new Request("http://localhost/api/sky/tonight?lat=65.01&lng=25.47"))).json();

    expect(body.source).toBe("astronomy-engine");
    expect(body.highlights.length).toBeGreaterThan(0);
    for (const item of body.highlights) expect(item.bestTime).toBe("2026-07-30T22:30:00.000Z");
  });
});
