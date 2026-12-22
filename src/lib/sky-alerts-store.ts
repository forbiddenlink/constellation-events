import { randomBytes } from 'node:crypto'
import type { Pool } from 'pg'
import type { SkyAlertSubscription } from '@/lib/sky-alerts'

export type SkyAlertSettings = {
  lat: number
  lng: number
  aurora: boolean
  iss: boolean
}

type ActiveRow = {
  user_id: string
  email: string
  lat: number
  lng: number
  aurora: boolean
  iss: boolean
  unsubscribe_token: string
  last_aurora_at: Date | null
  last_iss_pass_at: Date | null
}

export function createSkyAlertStore(pool: Pool) {
  return {
    async get(userId: string): Promise<SkyAlertSettings | null> {
      const { rows } = await pool.query<SkyAlertSettings>(
        'SELECT lat, lng, aurora, iss FROM sky_alert WHERE user_id = $1',
        [userId]
      )
      return rows[0] ?? null
    },

    /**
     * Upserts settings. Turning every alert off deletes the row, so no place is
     * kept and old unsubscribe links stop working. The token is set once per
     * opt-in and never rotated by an edit.
     */
    async save(userId: string, settings: SkyAlertSettings): Promise<void> {
      if (!settings.aurora && !settings.iss) {
        await pool.query('DELETE FROM sky_alert WHERE user_id = $1', [userId])
        return
      }
      await pool.query(
        `INSERT INTO sky_alert (user_id, lat, lng, aurora, iss, unsubscribe_token)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id) DO UPDATE
           SET lat = EXCLUDED.lat, lng = EXCLUDED.lng, aurora = EXCLUDED.aurora,
               iss = EXCLUDED.iss, updated_at = now()`,
        [
          userId,
          settings.lat,
          settings.lng,
          settings.aurora,
          settings.iss,
          randomBytes(24).toString('base64url'),
        ]
      )
    },

    /** Subscriptions with at least one alert on, for accounts with a confirmed email only. */
    async listActive(): Promise<SkyAlertSubscription[]> {
      const { rows } = await pool.query<ActiveRow>(
        `SELECT a.user_id, u.email, a.lat, a.lng, a.aurora, a.iss, a.unsubscribe_token,
                a.last_aurora_at, a.last_iss_pass_at
           FROM sky_alert a JOIN "user" u ON u.id = a.user_id
          WHERE (a.aurora OR a.iss) AND u."emailVerified" = true`
      )
      return rows.map((row) => ({
        userId: row.user_id,
        email: row.email,
        lat: row.lat,
        lng: row.lng,
        aurora: row.aurora,
        iss: row.iss,
        unsubscribeToken: row.unsubscribe_token,
        lastAuroraAt: row.last_aurora_at,
        lastIssPassAt: row.last_iss_pass_at,
      }))
    },

    /**
     * Compare-and-set on the value `listActive` returned: only one of two
     * overlapping runs wins, and a row deleted or switched off since then
     * fails the claim.
     */
    async claimAurora(subscription: SkyAlertSubscription, at: Date): Promise<boolean> {
      const result = await pool.query(
        `UPDATE sky_alert SET last_aurora_at = $2
          WHERE user_id = $1 AND aurora AND last_aurora_at IS NOT DISTINCT FROM $3`,
        [subscription.userId, at, subscription.lastAuroraAt]
      )
      return (result.rowCount ?? 0) > 0
    },

    async releaseAurora(subscription: SkyAlertSubscription, at: Date): Promise<void> {
      await pool.query(
        'UPDATE sky_alert SET last_aurora_at = $3 WHERE user_id = $1 AND last_aurora_at = $2',
        [subscription.userId, at, subscription.lastAuroraAt]
      )
    },

    async claimIss(subscription: SkyAlertSubscription, passAt: Date): Promise<boolean> {
      const result = await pool.query(
        `UPDATE sky_alert SET last_iss_pass_at = $2
          WHERE user_id = $1 AND iss AND last_iss_pass_at IS NOT DISTINCT FROM $3`,
        [subscription.userId, passAt, subscription.lastIssPassAt]
      )
      return (result.rowCount ?? 0) > 0
    },

    async releaseIss(subscription: SkyAlertSubscription, passAt: Date): Promise<void> {
      await pool.query(
        'UPDATE sky_alert SET last_iss_pass_at = $3 WHERE user_id = $1 AND last_iss_pass_at = $2',
        [subscription.userId, passAt, subscription.lastIssPassAt]
      )
    },

    /** Deletes the token owner's alerts and saved place. Returns false for an unknown token. */
    async unsubscribe(token: string): Promise<boolean> {
      const result = await pool.query('DELETE FROM sky_alert WHERE unsubscribe_token = $1', [token])
      return (result.rowCount ?? 0) > 0
    },
  }
}

export type SkyAlertStore = ReturnType<typeof createSkyAlertStore>
