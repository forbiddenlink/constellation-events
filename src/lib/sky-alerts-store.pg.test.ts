import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createSkyAlertStore } from "@/lib/sky-alerts-store";

// Runs only against a migrated throwaway database: DATABASE_URL_TEST=... pnpm test.
// Never point this at production: it inserts and deletes users.
const url = process.env.DATABASE_URL_TEST;

describe.skipIf(!url)("Postgres sky alert store", () => {
  const pool = new Pool({ connectionString: url });
  const suffix = Date.now().toString(36);
  const verified = `sky-v-${suffix}`;
  const unverified = `sky-u-${suffix}`;
  const store = createSkyAlertStore(pool);

  beforeAll(async () => {
    await pool.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
       VALUES ($1, 'V', $2, true, now(), now()), ($3, 'U', $4, false, now(), now())`,
      [verified, `${verified}@example.com`, unverified, `${unverified}@example.com`]
    );
  });

  afterAll(async () => {
    await pool.query(`DELETE FROM "user" WHERE id = ANY($1)`, [[verified, unverified]]);
    await pool.end();
  });

  it("saves, reads back, and keeps the unsubscribe token across edits", async () => {
    expect(await store.get(verified)).toBeNull();
    await store.save(verified, { lat: 64.84, lng: -147.72, aurora: true, iss: false });
    const first = await store.get(verified);
    expect(first).toMatchObject({ lat: 64.84, lng: -147.72, aurora: true, iss: false });

    await store.save(verified, { lat: 64.84, lng: -147.72, aurora: true, iss: true });
    const active = await store.listActive();
    const row = active.find((alert) => alert.userId === verified);
    expect(row).toMatchObject({ email: `${verified}@example.com`, iss: true });
    expect(row?.unsubscribeToken).toHaveLength(32);
    const token = row?.unsubscribeToken;

    await store.save(verified, { lat: 1, lng: 2, aurora: true, iss: true });
    const again = (await store.listActive()).find((alert) => alert.userId === verified);
    expect(again?.unsubscribeToken).toBe(token);
  });

  it("never lists accounts whose email is unconfirmed", async () => {
    await store.save(unverified, { lat: 0, lng: 0, aurora: true, iss: true });
    expect((await store.listActive()).some((alert) => alert.userId === unverified)).toBe(false);
  });

  it("claims each alert once, even when two runs race", async () => {
    const row = (await store.listActive()).find((alert) => alert.userId === verified)!;
    const at = new Date("2026-12-22T02:30:00Z");
    const [first, second] = await Promise.all([store.claimAurora(row, at), store.claimAurora(row, at)]);
    expect([first, second].sort()).toEqual([false, true]);

    const passAt = new Date("2026-12-22T03:10:00Z");
    expect(await store.claimIss(row, passAt)).toBe(true);
    expect(await store.claimIss(row, passAt)).toBe(false);

    const after = (await store.listActive()).find((alert) => alert.userId === verified)!;
    expect(after.lastAuroraAt?.toISOString()).toBe(at.toISOString());
    expect(after.lastIssPassAt?.toISOString()).toBe(passAt.toISOString());
  });

  it("releasing a claim restores the previous value so the next run retries", async () => {
    const row = (await store.listActive()).find((alert) => alert.userId === verified)!;
    const at = new Date("2026-12-23T02:30:00Z");
    expect(await store.claimAurora(row, at)).toBe(true);
    await store.releaseAurora(row, at);
    const after = (await store.listActive()).find((alert) => alert.userId === verified)!;
    expect(after.lastAuroraAt?.toISOString()).toBe(row.lastAuroraAt?.toISOString());
    expect(await store.claimAurora(after, at)).toBe(true);
  });

  it("unsubscribing deletes the place and token, and a claim from a stale read then fails", async () => {
    const row = (await store.listActive()).find((alert) => alert.userId === verified)!;
    expect(await store.unsubscribe("not-a-token")).toBe(false);
    expect(await store.unsubscribe(row.unsubscribeToken)).toBe(true);
    expect(await store.get(verified)).toBeNull();
    expect(await store.claimIss(row, new Date("2026-12-24T03:10:00Z"))).toBe(false);
    expect(await store.unsubscribe(row.unsubscribeToken)).toBe(false);
  });

  it("saving with every alert off keeps no place, and re-enabling issues a new token", async () => {
    await store.save(verified, { lat: 10, lng: 20, aurora: true, iss: false });
    const token = (await store.listActive()).find((alert) => alert.userId === verified)!.unsubscribeToken;
    await store.save(verified, { lat: 10, lng: 20, aurora: false, iss: false });
    expect(await store.get(verified)).toBeNull();
    await store.save(verified, { lat: 10, lng: 20, aurora: false, iss: true });
    const fresh = (await store.listActive()).find((alert) => alert.userId === verified)!;
    expect(fresh.unsubscribeToken).not.toBe(token);
    expect(await store.unsubscribe(token)).toBe(false);
  });
});
