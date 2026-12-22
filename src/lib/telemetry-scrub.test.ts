import { describe, expect, it } from 'vitest'
import { scrubSentryEvent, scrubUrl } from './telemetry-scrub'

describe('telemetry scrub', () => {
  it('redacts reset tokens from URLs', () => {
    expect(scrubUrl('https://constellationevents.app/reset-password?token=abc123')).toBe(
      'https://constellationevents.app/reset-password?token=REDACTED',
    )
    expect(scrubUrl('/api/auth/reset-password/abc123?callbackURL=%2Freset-password')).toBe(
      '/api/auth/reset-password/REDACTED?callbackURL=%2Freset-password',
    )
    expect(scrubUrl('/api/auth/verify-email?token=xyz&callbackURL=/')).toBe(
      '/api/auth/verify-email?token=REDACTED&callbackURL=/',
    )
    expect(scrubUrl('/marketplace?q=telescope')).toBe('/marketplace?q=telescope')
  })

  it('scrubs the request URL, transaction name and breadcrumbs of a Sentry event', () => {
    const event = scrubSentryEvent({
      request: { url: 'https://x.app/reset-password?token=abc' },
      transaction: '/reset-password?token=abc',
      breadcrumbs: [{ data: { url: '/reset-password?token=abc', to: '/reset-password?token=abc' } }],
    })

    expect(JSON.stringify(event)).not.toContain('abc')
  })

  it('redacts a token at the start of a query string and under a token key', () => {
    const event = scrubSentryEvent({
      request: { query_string: 'token=abc&x=1', data: { token: 'def' } },
    })

    expect(JSON.stringify(event)).not.toMatch(/abc|def/)
  })

  it('handles circular references without overflowing the stack', () => {
    const inner: Record<string, unknown> = { url: '/reset-password?token=abc' }
    inner.self = inner
    const list: unknown[] = [inner]
    list.push(list)

    const event = scrubSentryEvent({ extra: { inner, list } }) as {
      extra: { inner: Record<string, unknown> }
    }

    expect(event.extra.inner.url).toBe('/reset-password?token=REDACTED')
    expect(event.extra.inner.self).toBe(event.extra.inner)
  })
})
