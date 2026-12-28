import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { formatPlaceTime } from "./place-time";

const originalTz = process.env.TZ;
const date = new Date("2026-12-29T02:12:00Z");

describe("formatPlaceTime", () => {
  beforeAll(() => {
    process.env.TZ = "America/New_York";
  });
  afterAll(() => {
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  });

  it("uses the place's clock and names the zone when it differs from the viewer's", () => {
    expect(formatPlaceTime(date, "America/Los_Angeles")).toMatch(/^6:12\sPM PST$/);
  });

  it("leaves the zone off when the viewer's clock reads the same", () => {
    expect(formatPlaceTime(date, "America/Toronto")).toMatch(/^9:12\sPM$/);
  });

  it("falls back to the viewer's clock when the zone is unknown", () => {
    expect(formatPlaceTime(date, undefined)).toMatch(/^9:12\sPM$/);
  });
});
