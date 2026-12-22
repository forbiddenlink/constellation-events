import { timingSafeEqual } from 'node:crypto'
import * as Astronomy from 'astronomy-engine'
import { NextResponse } from 'next/server'
import { fetchAuroraForecast } from '@/lib/aurora'
import { getBodyPosition } from '@/lib/celestial-engine'
import { getDbPool, isDatabaseConfigured } from '@/lib/db'
import { sendEmail } from '@/lib/email'
import { calculateISSPasses, fetchISSTLE } from '@/lib/iss'
import { createSkyAlertStore } from '@/lib/sky-alerts-store'
import { runSkyAlerts } from '@/lib/sky-alerts-run'
import { getSiteUrl } from '@/lib/site-url'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Matches the minimum in src/env.ts, which this route does not import. */
const MIN_SECRET_LENGTH = 16
/** Civil twilight ends when the sun is 6° below the horizon. */
const DARK_SUN_ALTITUDE = -6

function isAuthorized(request: Request, secret: string): boolean {
  const header = request.headers.get('authorization') ?? ''
  const expected = Buffer.from(`Bearer ${secret}`)
  const received = Buffer.from(header)
  return received.length === expected.length && timingSafeEqual(received, expected)
}

/**
 * GET /api/cron/sky-alerts
 *
 * Vercel cron every 15 minutes (vercel.json). Vercel sends `Authorization: Bearer
 * $CRON_SECRET`. `?dry=1` reports what would be sent without sending.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    return NextResponse.json({ error: 'Cron is not configured' }, { status: 503 })
  }
  if (!isAuthorized(request, secret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database is not configured' }, { status: 503 })
  }

  const store = createSkyAlertStore(getDbPool())
  const dryRun = new URL(request.url).searchParams.get('dry') === '1'

  const result = await runSkyAlerts({
    listActive: store.listActive,
    claimAurora: store.claimAurora,
    releaseAurora: store.releaseAurora,
    claimIss: store.claimIss,
    releaseIss: store.releaseIss,
    auroraAt: async (lat) => {
      const forecast = await fetchAuroraForecast(lat)
      // Never alert on the offline estimate: only on NOAA's live Kp.
      return {
        probability: forecast.source === 'noaa' ? forecast.visibility.probability : 'none',
        kp: forecast.current.kp,
        message: forecast.visibility.message,
      }
    },
    issPassesAt: async (lat, lng) => {
      const tle = await fetchISSTLE()
      if (!tle) return []
      return calculateISSPasses(tle, { lat, lng }, { count: 3, hoursAhead: 2 })
    },
    isDarkAt: (lat, lng, time) =>
      getBodyPosition(Astronomy.Body.Sun, lat, lng, time).altitude < DARK_SUN_ALTITUDE,
    send: sendEmail,
    siteUrl: getSiteUrl(),
    now: new Date(),
    dryRun,
  })

  console.info('[sky-alerts] run', result)
  return NextResponse.json(result)
}
