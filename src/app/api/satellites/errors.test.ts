// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { GET as getIss } from "./iss/route";
import { GET as getPasses } from "./passes/route";

vi.mock("@/lib/satellite", () => {
  const fail = async () => {
    throw new Error("secret internals");
  };
  return { getISSOrbitData: fail, fetchTLE: fail, ISS_STATS: {}, POPULAR_SATELLITES: [] };
});

describe("satellite routes", () => {
  it.each([
    [getIss, "Failed to fetch ISS data"],
    [getPasses, "Failed to calculate passes"]
  ])("do not leak internal error messages", async (handler, message) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await handler(new Request("http://localhost/api/satellites"));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe(message);
  });
});
