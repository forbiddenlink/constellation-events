import { describe, expect, it } from 'vitest'
import { scrubTelemetryEvent } from './Telemetry'

describe('Telemetry', () => {
  it('strips reset tokens before analytics and speed events leave the browser', () => {
    const event = scrubTelemetryEvent({ type: 'pageview', url: 'https://x.app/reset-password?token=abc' })

    expect(event.url).toBe('https://x.app/reset-password?token=REDACTED')
  })
})
