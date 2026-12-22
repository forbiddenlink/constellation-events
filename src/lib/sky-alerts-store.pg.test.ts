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

  it("records sends and unsubscribes by token", async () => {
    const at = new Date("2026-12-22T02:30:00Z");
    await store.markAuroraSent(verified, at);
    await store.markIssSent(verified, at);
    const row = (await store.listActive()).find((alert) => alert.userId === verified);
    expect(row?.lastAuroraAt?.toISOString()).toBe(at.toISOString());
    expect(row?.lastIssPassAt?.toISOString()).toBe(at.toISOString());

    expect(await store.unsubscribe("not-a-token")).toBe(false);
    expect(await store.unsubscribe(row!.unsubscribeToken)).toBe(true);
    expect((await store.listActive()).some((alert) => alert.userId === verified)).toBe(false);
    expect(await store.get(verified)).toMatchObject({ aurora: false, iss: false });
  });
});
