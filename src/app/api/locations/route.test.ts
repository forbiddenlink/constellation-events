// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fetchSkyQuality } from "@/lib/weather";
import { calculateMoonPhase } from "@/lib/astronomy";
import { __resetRateLimitForTests } from "@/lib/rate-limit";
import { GET } from "./route";

vi.mock("@/lib/weather", () => ({ fetchSkyQuality: vi.fn() }));
vi.mock("@/lib/astronomy", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/astronomy")>();
  return { ...actual, calculateMoonPhase: vi.fn(actual.calculateMoonPhase) };
});

const call = (query = "") => GET(new Request(`http://localhost/api/locations${query}`));

beforeEach(() => {
  __resetRateLimitForTests();
  vi.mocked(fetchSkyQuality).mockResolvedValue(null as never);
});

describe("GET /api/locations", () => {
  it("returns a null score and the nearest site outside coverage", async () => {
    const body = await (await call("?lat=51.5&lng=-0.12")).json();
    expect(body.userDarkSkyScore).toBeNull();
    expect(body.locations).toEqual([]);
    expect(body.nearest.name).toBeTruthy();
    expect(body.nearest.distanceDisplay).toMatch(/ mi$/);
  });

  it("clamps maxDistance and limit", async () => {
    const far = await (await call("?lat=51.5&lng=-0.12&maxDistance=999999")).json();
    expect(far.locations).toEqual([]);
    const negative = await (await call("?limit=-1")).json();
    expect(negative.locations).toHaveLength(1);
  });

  it("rate limits after 60 requests a minute", async () => {
    for (let i = 0; i < 60; i++) await call();
    expect((await call()).status).toBe(429);
  });

  it("does not leak internal error messages", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(calculateMoonPhase).mockImplementationOnce(() => {
      throw new Error("secret internals");
    });
    const res = await call();
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("Failed to fetch locations");
  });

  it("does not score a distant nearest site with the requester's weather", async () => {
    const score = async (quality: number) => {
      vi.mocked(fetchSkyQuality).mockResolvedValue({ quality } as never);
      return (await (await call("?lat=51.5&lng=-0.12")).json()).nearest.darkSkyScore;
    };
    expect(await score(100)).toBe(await score(0));
  });

  it("clamps a zero maxDistance or limit to the minimum", async () => {
    expect((await (await call("?limit=0")).json()).locations).toHaveLength(1);
    expect((await (await call("?maxDistance=0")).json()).locations).toEqual([]);
  });
});
