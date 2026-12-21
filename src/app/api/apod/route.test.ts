// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { getAPOD } from "@/lib/nasa";
import { __resetRateLimitForTests } from "@/lib/rate-limit";
import { GET } from "./route";

vi.mock("@/lib/nasa", () => ({ getAPOD: vi.fn() }));

const call = (query = "") => GET(new NextRequest(`http://localhost/api/apod${query}`));

beforeEach(() => {
  __resetRateLimitForTests();
  vi.mocked(getAPOD).mockReset();
  vi.mocked(getAPOD).mockResolvedValue({ title: "ok" } as never);
});

describe("GET /api/apod", () => {
  it.each(["not-a-date", "1995-06-15", "2999-01-01", "2026-02-30", "2026-1-5"])(
    "rejects date=%s with 400",
    async (date) => {
      const res = await call(`?date=${date}`);
      expect(res.status).toBe(400);
      expect(getAPOD).not.toHaveBeenCalled();
    }
  );

  it("accepts the first APOD date and no date", async () => {
    expect((await call("?date=1995-06-16")).status).toBe(200);
    expect((await call()).status).toBe(200);
  });

  it("rate limits after 60 requests a minute", async () => {
    for (let i = 0; i < 60; i++) await call();
    expect((await call()).status).toBe(429);
  });
});
