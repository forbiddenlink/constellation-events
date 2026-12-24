import tzLookup from '@photostructure/tz-lookup'
import type { AuroraForecast } from '@/lib/aurora'
import type { OutgoingEmail } from '@/lib/email'
import { renderEmailHtml, type EmailContent } from '@/lib/email-layout'
import { azimuthToDirection, type ISSPass } from '@/lib/iss'

export type SkyAlertSubscription = {
  userId: string
  email: string
  lat: number
  lng: number
  aurora: boolean
  iss: boolean
  unsubscribeToken: string
  lastAuroraAt: Date | null
  lastIssPassAt: Date | null
}

type AuroraProbability = AuroraForecast['visibility']['probability']

const MINUTE = 60_000
const HOUR = 60 * MINUTE
/** A storm stays "likely" for hours; one email per night is enough. */
const AURORA_QUIET_PERIOD = 18 * HOUR
/**
 * The cron runs every 15 minutes, so each pass is seen rising 10 to 75 minutes
 * ahead by several runs: a failed send is retried, and the claim stops repeats.
 */
const ISS_WINDOW_START = 10 * MINUTE
const ISS_WINDOW_END = 75 * MINUTE
/** Pass times from successive predictions drift by a step or two. */
const SAME_PASS_TOLERANCE = 10 * MINUTE

export function shouldSendAurora(
  probability: AuroraProbability,
  lastSentAt: Date | null,
  now: Date
): boolean {
  if (probability !== 'likely' && probability !== 'high') return false
  return !lastSentAt || now.getTime() - lastSentAt.getTime() >= AURORA_QUIET_PERIOD
}

export function pickIssPass(
  passes: ISSPass[],
  now: Date,
  isDarkAt: (time: Date) => boolean,
  lastPassAt: Date | null
): ISSPass | null {
  return (
    passes.find((candidate) => {
      const lead = candidate.risetime.getTime() - now.getTime()
      if (lead < ISS_WINDOW_START || lead > ISS_WINDOW_END) return false
      if (candidate.brightness !== 'visible' || candidate.sunlit !== true) return false
      if (
        lastPassAt &&
        Math.abs(candidate.risetime.getTime() - lastPassAt.getTime()) <= SAME_PASS_TOLERANCE
      ) {
        return false
      }
      return isDarkAt(candidate.risetime)
    }) ?? null
  )
}

function unsubscribeLinks(token: string, siteUrl: string) {
  const query = `token=${encodeURIComponent(token)}`
  return {
    page: `${siteUrl}/alerts/unsubscribe?${query}`,
    oneClick: `${siteUrl}/api/alerts/unsubscribe?${query}`,
  }
}

function withFooter(
  subscription: SkyAlertSubscription,
  subject: string,
  content: Omit<EmailContent, 'footer'>,
  siteUrl: string
): OutgoingEmail {
  const links = unsubscribeLinks(subscription.unsubscribeToken, siteUrl)
  const body = [
    ...content.paragraphs,
    ...(content.readings ? [content.readings.map(([label, value]) => `${label}: ${value}`).join('\n')] : []),
    ...(content.after ?? []),
  ].join('\n\n')
  return {
    to: subscription.email,
    subject,
    text: `${body}\n\nChange alerts: ${siteUrl}/planner\nStop all sky alerts: ${links.page}\n`,
    html: renderEmailHtml({
      ...content,
      footer: [
        { label: 'Change alerts', url: `${siteUrl}/planner` },
        { label: 'Stop all sky alerts', url: links.page },
      ],
    }),
    headers: {
      'List-Unsubscribe': `<${links.oneClick}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  }
}

function formatUtc(time: Date): string {
  return `${time.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

/** Clock time at the alert location, which may not be where the reader's phone is set. */
function formatLocal(time: Date, lat: number, lng: number): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: tzLookup(lat, lng),
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(time)
}

export function auroraAlertEmail(
  subscription: SkyAlertSubscription,
  forecast: { kp: number; message: string },
  siteUrl: string
): OutgoingEmail {
  const kp = forecast.kp.toFixed(1)
  return withFooter(
    subscription,
    'Aurora alert: strong chance tonight',
    {
      preheader: `Kp ${kp} at your alert location. ${forecast.message}`,
      heading: 'Strong chance of aurora tonight',
      paragraphs: [
        `The aurora forecast for your alert location is strong tonight (Kp ${kp}).`,
        forecast.message,
      ],
      after: [
        'Find a dark spot with a clear view north, let your eyes adjust for 20 minutes, and check your phone camera: it often sees the aurora before your eyes do.',
      ],
    },
    siteUrl
  )
}

export function issAlertEmail(
  subscription: SkyAlertSubscription,
  issPass: ISSPass,
  siteUrl: string
): OutgoingEmail {
  const minutesUp = Math.max(1, Math.round(issPass.duration / 60))
  const localTime = formatLocal(issPass.risetime, subscription.lat, subscription.lng)
  return withFooter(
    subscription,
    `ISS pass overhead at ${localTime}`,
    {
      preheader: `Look ${azimuthToDirection(issPass.riseAzimuth)} for a bright, steady light.`,
      heading: `The Space Station rises at ${localTime}`,
      paragraphs: ['The International Space Station passes over your alert location soon.'],
      readings: [
        ['Rises', `${localTime} (${formatUtc(issPass.risetime)}), from ${azimuthToDirection(issPass.riseAzimuth)}`],
        ['Highest point', `${Math.round(issPass.maxAltitude)}°`],
        ['Sets', `toward ${azimuthToDirection(issPass.setAzimuth)}`],
        ['In view', minutesUp === 1 ? 'about 1 minute' : `about ${minutesUp} minutes`],
      ],
      after: ['Look for a bright, steady light moving faster than a plane, with no blinking.'],
    },
    siteUrl
  )
}
