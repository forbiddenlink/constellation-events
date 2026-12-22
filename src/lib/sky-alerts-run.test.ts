import { describe, expect, it, vi } from "vitest";
import type { ISSPass } from "@/lib/iss";
import type { SkyAlertSubscription } from "@/lib/sky-alerts";
import { runSkyAlerts, type SkyAlertRunDeps } from "@/lib/sky-alerts-run";

const NOW = new Date("2026-12-22T02:00:00Z");

function sub(overrides: Partial<SkyAlertSubscription> = {}): SkyAlertSubscription {
  return {
    userId: "u1",
    email: "ada@example.com",
    lat: 64.84,
    lng: -147.72,
    aurora: true,
    iss: true,
    unsubscribeToken: "tok",
    lastAuroraAt: null,
    lastIssPassAt: null,
    ...overrides,
  };
}

const goodPass: ISSPass = {
  risetime: new Date(NOW.getTime() + 30 * 60_000),
  duration: 360,
  riseAzimuth: 290,
  maxAltitude: 62,
  setAzimuth: 120,
  brightness: "visible",
  sunlit: true,
};

function deps(subs: SkyAlertSubscription[], overrides: Partial<SkyAlertRunDeps> = {}): SkyAlertRunDeps {
  return {
    listActive: vi.fn().mockResolvedValue(subs),
    claimAurora: vi.fn().mockResolvedValue(true),
    releaseAurora: vi.fn().mockResolvedValue(undefined),
    claimIss: vi.fn().mockResolvedValue(true),
    releaseIss: vi.fn().mockResolvedValue(undefined),
    auroraAt: vi.fn().mockResolvedValue({ probability: "high", kp: 6.3, message: "Aurora likely" }),
    issPassesAt: vi.fn().mockResolvedValue([goodPass]),
    isDarkAt: () => true,
    send: vi.fn().mockResolvedValue(true),
    siteUrl: "https://site.example",
    now: NOW,
    ...overrides,
  };
}

describe("runSkyAlerts", () => {
  it("claims each alert before sending it", async () => {
    const d = deps([sub()]);
    const result = await runSkyAlerts(d);
    expect(result).toEqual({ checked: 1, aurora: 1, iss: 1, failed: 0, dryRun: false });
    expect(d.send).toHaveBeenCalledTimes(2);
    expect(d.claimAurora).toHaveBeenCalledWith(sub(), NOW);
    expect(d.claimIss).toHaveBeenCalledWith(sub(), goodPass.risetime);
    expect(vi.mocked(d.claimAurora).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(d.send).mock.invocationCallOrder[0]
    );
  });

  it("sends nothing when another run, or an unsubscribe, won the claim", async () => {
    const d = deps([sub()], {
      claimAurora: vi.fn().mockResolvedValue(false),
      claimIss: vi.fn().mockResolvedValue(false),
    });
    expect(await runSkyAlerts(d)).toMatchObject({ aurora: 0, iss: 0, failed: 0 });
    expect(d.send).not.toHaveBeenCalled();
  });

  it("honors each subscriber's choices", async () => {
    const d = deps([sub({ aurora: false }), sub({ userId: "u2", iss: false })]);
    await runSkyAlerts(d);
    expect(d.claimIss).toHaveBeenCalledTimes(1);
    expect(d.claimIss).toHaveBeenCalledWith(expect.objectContaining({ userId: "u1" }), goodPass.risetime);
    expect(d.claimAurora).toHaveBeenCalledTimes(1);
    expect(d.claimAurora).toHaveBeenCalledWith(expect.objectContaining({ userId: "u2" }), NOW);
  });

  it("sends no aurora alert while it is light at the subscriber's place", async () => {
    const d = deps([sub({ iss: false })], { isDarkAt: () => false });
    expect(await runSkyAlerts(d)).toMatchObject({ aurora: 0 });
    expect(d.claimAurora).not.toHaveBeenCalled();
    expect(d.send).not.toHaveBeenCalled();
  });

  it("dry run counts what it would send and claims and sends nothing", async () => {
    const d = deps([sub()], { dryRun: true });
    expect(await runSkyAlerts(d)).toMatchObject({ aurora: 1, iss: 1, dryRun: true });
    expect(d.send).not.toHaveBeenCalled();
    expect(d.claimAurora).not.toHaveBeenCalled();
    expect(d.claimIss).not.toHaveBeenCalled();
  });

  it("releases the claim when a send fails, so the next run retries it", async () => {
    const d = deps([sub()], { send: vi.fn().mockResolvedValue(false) });
    expect(await runSkyAlerts(d)).toMatchObject({ aurora: 0, iss: 0, failed: 2 });
    expect(d.releaseAurora).toHaveBeenCalledWith(sub(), NOW);
    expect(d.releaseIss).toHaveBeenCalledWith(sub(), goodPass.risetime);
  });

  it("keeps going when one subscriber's data lookup throws", async () => {
    const issPassesAt = vi.fn().mockRejectedValueOnce(new Error("TLE down")).mockResolvedValue([goodPass]);
    const d = deps([sub({ aurora: false }), sub({ userId: "u2", aurora: false })], { issPassesAt });
    expect(await runSkyAlerts(d)).toMatchObject({ iss: 1, failed: 1 });
  });
});
