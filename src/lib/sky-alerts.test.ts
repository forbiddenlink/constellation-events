import { describe, expect, it } from 'vitest'
import type { ISSPass } from '@/lib/iss'
import {
  auroraAlertEmail,
  issAlertEmail,
  pickIssPass,
  shouldSendAurora,
  type SkyAlertSubscription,
} from '@/lib/sky-alerts'

const NOW = new Date('2026-12-22T02:00:00Z')
const minutes = (n: number) => new Date(NOW.getTime() + n * 60_000)

function pass(overrides: Partial<ISSPass> = {}): ISSPass {
  return {
    risetime: minutes(30),
    duration: 360,
    riseAzimuth: 290,
    maxAltitude: 62,
    setAzimuth: 120,
    brightness: 'visible',
    sunlit: true,
    ...overrides,
  }
}

const alwaysDark = () => true

const subscription: SkyAlertSubscription = {
  userId: 'u1',
  email: 'ada@example.com',
  lat: 64.84,
  lng: -147.72,
  aurora: true,
  iss: true,
  unsubscribeToken: 'tok_123',
  lastAuroraAt: null,
  lastIssPassAt: null,
}

describe('shouldSendAurora', () => {
  it('sends when the forecast says likely or high and nothing went out recently', () => {
    expect(shouldSendAurora('likely', null, NOW)).toBe(true)
    expect(shouldSendAurora('high', minutes(-19 * 60), NOW)).toBe(true)
  })

  it('stays quiet below likely', () => {
    for (const probability of ['none', 'unlikely', 'possible'] as const) {
      expect(shouldSendAurora(probability, null, NOW)).toBe(false)
    }
  })

  it('sends at most one aurora email per night', () => {
    expect(shouldSendAurora('high', minutes(-17 * 60), NOW)).toBe(false)
  })
})

describe('pickIssPass', () => {
  it('picks a bright pass rising 15 to 75 minutes from now in darkness', () => {
    const chosen = pass({ risetime: minutes(40) })
    expect(pickIssPass([chosen], NOW, alwaysDark, null)).toBe(chosen)
  })

  it('skips passes outside the 10 to 75 minute window', () => {
    expect(pickIssPass([pass({ risetime: minutes(12) })], NOW, alwaysDark, null)).not.toBeNull()
    expect(pickIssPass([pass({ risetime: minutes(8) })], NOW, alwaysDark, null)).toBeNull()
    expect(pickIssPass([pass({ risetime: minutes(80) })], NOW, alwaysDark, null)).toBeNull()
  })

  it('skips dim passes and passes in daylight or twilight', () => {
    expect(
      pickIssPass([pass({ brightness: 'possibly-visible' })], NOW, alwaysDark, null)
    ).toBeNull()
    expect(pickIssPass([pass()], NOW, () => false, null)).toBeNull()
  })

  it('skips passes where the ISS stays in Earth\'s shadow', () => {
    expect(pickIssPass([pass({ sunlit: false })], NOW, alwaysDark, null)).toBeNull()
    expect(pickIssPass([pass({ sunlit: undefined })], NOW, alwaysDark, null)).toBeNull()
  })

  it('never alerts the same pass twice', () => {
    const repeat = pass({ risetime: minutes(30) })
    expect(pickIssPass([repeat], NOW, alwaysDark, minutes(31))).toBeNull()
    expect(pickIssPass([repeat], NOW, alwaysDark, minutes(-120))).toBe(repeat)
  })
})

describe('alert emails', () => {
  it('aurora email names the Kp and carries the unsubscribe link', () => {
    const email = auroraAlertEmail(
      subscription,
      { kp: 6.3, message: 'Aurora likely overhead' },
      'https://site.example'
    )
    expect(email.to).toBe('ada@example.com')
    expect(email.subject).toMatch(/aurora/i)
    expect(email.text).toContain('Kp 6.3')
    expect(email.text).toContain('https://site.example/alerts/unsubscribe?token=tok_123')
    expect(email.headers?.['List-Unsubscribe']).toBe(
      '<https://site.example/api/alerts/unsubscribe?token=tok_123>'
    )
    expect(email.headers?.['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click')
  })

  it("ISS email gives the rise time in the subscriber's sky directions", () => {
    const email = issAlertEmail(
      subscription,
      pass({ risetime: minutes(30) }),
      'https://site.example'
    )
    expect(email.subject).toMatch(/ISS/)
    expect(email.text).toContain('2026-12-22 02:30 UTC')
    expect(email.subject).toContain('5:30')
    expect(email.subject).toContain('AKST')
    expect(email.html).toContain('https://site.example/alerts/unsubscribe?token=tok_123')
    expect(email.text).toContain('from WNW')
    expect(email.text).toContain('62°')
    expect(email.text).toContain('https://site.example/alerts/unsubscribe?token=tok_123')
  })
})
