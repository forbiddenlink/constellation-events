import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/lib/horizons", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/horizons")>()),
  fetchObserverTable: vi.fn(),
}));
vi.mock("@/lib/weather", () => ({ fetchSkyQuality: vi.fn() }));
vi.mock("@/lib/iss", () => ({ getISSPasses: vi.fn(async () => []), formatPassTime: vi.fn() }));
vi.mock("@/lib/astronomy", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/astronomy")>();
  return { ...actual, calculateMoonPhase: vi.fn(actual.calculateMoonPhase) };
});
vi.mock("@/lib/cache", () => ({ getCache: vi.fn(() => null), setCache: vi.fn() }));

import { fetchObserverTable } from "@/lib/horizons";
import { fetchSkyQuality } from "@/lib/weather";
import { calculateMoonPhase } from "@/lib/astronomy";
import { getISSPasses } from "@/lib/iss";
import { GET } from "./route";

const request = () => new Request("http://localhost/api/planner/tonight?lat=36.11&lng=-115.17");
const WEATHER_LINE = "Weather supports deep-sky viewing";

function sky(seeing: "good" | "poor") {
  vi.mocked(fetchSkyQuality).mockResolvedValue({
    cloudCover: 10,
    seeing,
    transparency: 80,
    humidity: 20,
    windSpeed: 5,
    quality: 80,
    source: "openmeteo",
  } as Awaited<ReturnType<typeof fetchSkyQuality>>);
}

function moon(illumination: number) {
  vi.mocked(calculateMoonPhase).mockReturnValue({ phase: 0.4, illumination, age: 12, name: "Waxing Gibbous" });
}

async function titles() {
  const body = await (await GET(request())).json();
  return body.recommendations.map((r: { title: string }) => r.title);
}

describe("GET /api/planner/tonight", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-21T20:00:00Z"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(fetchObserverTable).mockReset().mockRejectedValue(new Error("Horizons request failed: 503"));
    sky("good");
    moon(10);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("returns the time zone of the place the plan is for", async () => {
    const body = await (await GET(request())).json();

    expect(body.timeZone).toBe("America/Los_Angeles");
  });

  it("falls back to celestial-engine planets when Horizons fails", async () => {
    const body = await (await GET(request())).json();

    const jupiter = body.visiblePlanets.find((p: { name: string }) => p.name === "Jupiter");
    expect(jupiter.bestAltitude).toBeGreaterThan(15);
    expect(Number.isNaN(Date.parse(jupiter.bestTime))).toBe(false);
  });

  it("recommends deep-sky viewing with good seeing and a dim moon", async () => {
    expect(await titles()).toContain(WEATHER_LINE);
  });

  it("does not recommend deep-sky viewing with poor seeing", async () => {
    sky("poor");
    expect(await titles()).not.toContain(WEATHER_LINE);
  });

  it("makes no deep-sky recommendation of any kind with poor seeing", async () => {
    const deepSky = async () => {
      const body = await (await GET(request())).json();
      return body.recommendations.filter(
        (r: { category?: string; title: string; description: string }) =>
          r.category === "deep-sky" || /deep-sky|galax/i.test(`${r.title} ${r.description}`),
      );
    };
    expect((await deepSky()).map((r: { category?: string }) => r.category)).toEqual(["deep-sky", "deep-sky"]);
    sky("poor");
    expect(await deepSky()).toEqual([]);
  });

  it("does not recommend deep-sky viewing under a bright moon", async () => {
    moon(93);
    expect(await titles()).not.toContain(WEATHER_LINE);
  });

  it("returns a fixed message when planning throws", async () => {
    vi.mocked(calculateMoonPhase).mockImplementation(() => {
      throw new Error("internal detail");
    });

    const response = await GET(request());

    expect(response.status).toBe(500);
    expect((await response.json()).error).toBe("Failed to generate tonight plan");
    expect(console.error).toHaveBeenCalled();
  });
  it("takes the Horizons planet peak from the dark window, not daylight", async () => {
    // Noon in Las Vegas: the higher sample is in daylight.
    const point = (timeISO: string, elevation: number) => ({ timeLabel: timeISO, timeISO, azimuth: 180, elevation });
    vi.mocked(fetchObserverTable).mockResolvedValue([
      point("2026-12-21T21:00:00.000Z", 80),
      point("2026-12-22T06:00:00.000Z", 50),
    ]);

    const body = await (await GET(request())).json();

    expect(body.visiblePlanets[0]).toMatchObject({ bestAltitude: 50, bestTime: "2026-12-22T06:00:00.000Z" });
    const windowHours = vi.mocked(fetchObserverTable).mock.calls[0][2]!;
    expect(windowHours).toBeGreaterThan(10);
  });

  it("returns ISS times as ISO instants, with no server-formatted clock time", async () => {
    vi.mocked(getISSPasses).mockResolvedValueOnce([
      { risetime: new Date("2026-12-22T02:00:00Z"), duration: 300, maxAltitude: 60, brightness: "visible", riseAzimuth: 270, setAzimuth: 90 },
    ]);

    const body = await (await GET(request())).json();

    expect(body.issPasses[0].risetime).toBe("2026-12-22T02:00:00.000Z");
    expect(body.issPasses[0]).not.toHaveProperty("formatted");
    const iss = body.recommendations.find((r: { title: string }) => r.title === "ISS pass tonight");
    expect(iss).toMatchObject({ timing: "5 min pass", startsAt: "2026-12-22T02:00:00.000Z" });
  });

  it("reports no dark window and no targets in polar summer", async () => {
    vi.setSystemTime(new Date("2026-06-21T11:00:00Z"));

    const response = await GET(new Request("http://localhost/api/planner/tonight?lat=69.65&lng=18.96"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.optimalWindow).toBeNull();
    expect(body.visiblePlanets).toEqual([]);
    expect(body.recommendations).toEqual([]);
    expect(body.overallQuality).toMatchObject({ score: 0, rating: "No dark window" });
    expect(fetchObserverTable).not.toHaveBeenCalled();
  });
});
