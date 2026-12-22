import type { AuroraForecast } from '@/lib/aurora'
import type { OutgoingEmail } from '@/lib/email'
import type { ISSPass } from '@/lib/iss'
import {
  auroraAlertEmail,
  issAlertEmail,
  pickIssPass,
  shouldSendAurora,
  type SkyAlertSubscription,
} from '@/lib/sky-alerts'

export type AuroraReading = {
  probability: AuroraForecast['visibility']['probability']
  kp: number
  message: string
}

export type SkyAlertRunDeps = {
  listActive: () => Promise<SkyAlertSubscription[]>
  /** Records the send before it happens; false when another run or an unsubscribe got there first. */
  claimAurora: (subscription: SkyAlertSubscription, at: Date) => Promise<boolean>
  releaseAurora: (subscription: SkyAlertSubscription, at: Date) => Promise<void>
  claimIss: (subscription: SkyAlertSubscription, passAt: Date) => Promise<boolean>
  releaseIss: (subscription: SkyAlertSubscription, passAt: Date) => Promise<void>
  auroraAt: (lat: number) => Promise<AuroraReading>
  issPassesAt: (lat: number, lng: number) => Promise<ISSPass[]>
  isDarkAt: (lat: number, lng: number, time: Date) => boolean
  send: (email: OutgoingEmail) => Promise<boolean>
  siteUrl: string
  now: Date
  dryRun?: boolean
}

export type SkyAlertRunResult = {
  checked: number
  aurora: number
  iss: number
  failed: number
  dryRun: boolean
}

/**
 * One pass over every active subscription. Each alert is claimed in the
 * database before it is sent, so overlapping runs never send it twice; a
 * failed send releases the claim so the next run retries it. One
 * subscriber's failure never stops the others.
 */
export async function runSkyAlerts(deps: SkyAlertRunDeps): Promise<SkyAlertRunResult> {
  const dryRun = deps.dryRun ?? false
  const result: SkyAlertRunResult = { checked: 0, aurora: 0, iss: 0, failed: 0, dryRun }
  const subscriptions = await deps.listActive()

  for (const subscription of subscriptions) {
    result.checked += 1

    if (subscription.aurora) {
      try {
        const reading = await deps.auroraAt(subscription.lat)
        if (
          shouldSendAurora(reading.probability, subscription.lastAuroraAt, deps.now) &&
          deps.isDarkAt(subscription.lat, subscription.lng, deps.now)
        ) {
          if (dryRun) {
            result.aurora += 1
          } else if (await deps.claimAurora(subscription, deps.now)) {
            if (await deps.send(auroraAlertEmail(subscription, reading, deps.siteUrl))) {
              result.aurora += 1
            } else {
              await deps.releaseAurora(subscription, deps.now)
              result.failed += 1
            }
          }
        }
      } catch (error) {
        console.error(
          '[sky-alerts] aurora check failed',
          error instanceof Error ? error.message : error
        )
        result.failed += 1
      }
    }

    if (subscription.iss) {
      try {
        const passes = await deps.issPassesAt(subscription.lat, subscription.lng)
        const issPass = pickIssPass(
          passes,
          deps.now,
          (time) => deps.isDarkAt(subscription.lat, subscription.lng, time),
          subscription.lastIssPassAt
        )
        if (issPass) {
          if (dryRun) {
            result.iss += 1
          } else if (await deps.claimIss(subscription, issPass.risetime)) {
            if (await deps.send(issAlertEmail(subscription, issPass, deps.siteUrl))) {
              result.iss += 1
            } else {
              await deps.releaseIss(subscription, issPass.risetime)
              result.failed += 1
            }
          }
        }
      } catch (error) {
        console.error(
          '[sky-alerts] ISS check failed',
          error instanceof Error ? error.message : error
        )
        result.failed += 1
      }
    }
  }

  return result
}
