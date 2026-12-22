import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getISSOrbitData, getISSPasses, isSunlit } from "./iss";
import * as tracker from "./satellite/iss";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => new Response("", { status: 503 }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("N2YO_API_KEY", "");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const insecureCalls = () =>
  fetchMock.mock.calls.map((c) => String(c[0])).filter((url) => url.startsWith("http://"));

describe("ISS data without TLE", () => {
  it("never falls back to plain http and reports no position", async () => {
    const data = await getISSOrbitData({ lat: 36, lng: -115 });
    await getISSPasses({ lat: 36, lng: -115 });
    expect(insecureCalls()).toEqual([]);
    expect(data.position).toBeNull();
  });

  it("applies the same rule to the satellite tracker", async () => {
    const data = await tracker.getISSOrbitData({ latitude: 36, longitude: -115 });
    expect(insecureCalls()).toEqual([]);
    expect(data.position).toBeNull();
    expect("getISSCrew" in tracker).toBe(false);
  });
});

describe("isSunlit", () => {
  const sun = { x: 1, y: 0, z: 0 };

  it("is lit on the day side", () => {
    expect(isSunlit({ x: 6800, y: 0, z: 0 }, sun)).toBe(true);
  });

  it("is dark directly behind the Earth", () => {
    expect(isSunlit({ x: -6800, y: 0, z: 0 }, sun)).toBe(false);
    expect(isSunlit({ x: -3000, y: 5000, z: 0 }, sun)).toBe(false);
  });

  it("is lit on the night side when outside the shadow cylinder", () => {
    expect(isSunlit({ x: -1000, y: 6700, z: 0 }, sun)).toBe(true);
  });

  it("normalizes the sun direction", () => {
    expect(isSunlit({ x: -6800, y: 0, z: 0 }, { x: 0.98, y: 0, z: 0 })).toBe(false);
  });
});
