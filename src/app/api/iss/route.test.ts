// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { getISSOrbitData } from "@/lib/iss";
import { GET } from "./route";

vi.mock("@/lib/iss", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/iss")>()),
  getISSOrbitData: vi.fn()
}));

const call = () => GET(new Request("http://localhost/api/iss?lat=51.5&lng=-0.12"));

beforeEach(() => { vi.mocked(getISSOrbitData).mockReset(); });

describe("GET /api/iss", () => {
  it("sends the raw pass timestamp without a server-formatted time", async () => {
    vi.mocked(getISSOrbitData).mockResolvedValue({
      position: null,
      groundTrack: [],
      nextPasses: [
        {
          risetime: new Date("2026-12-22T02:23:00Z"),
          duration: 300,
          riseAzimuth: 0,
          maxAltitude: 45,
          setAzimuth: 90,
          brightness: "visible"
        }
      ],
      tle: null,
      source: "estimated"
    });
    const body = await (await call()).json();
    expect(body.position).toBeNull();
    expect(body.passes[0].risetime).toBe("2026-12-22T02:23:00.000Z");
    expect(body.passes[0].formatted.time).toBeUndefined();
    expect(body.timeZone).toMatch(/^[A-Z][a-z]+\/\w+/);
  });

  it("does not leak internal error messages", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getISSOrbitData).mockRejectedValue(new Error("secret internals"));
    expect((await (await call()).json()).error).toBe("Failed to fetch ISS data");
  });
});
