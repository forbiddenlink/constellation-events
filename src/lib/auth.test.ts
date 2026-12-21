import { afterEach, describe, expect, it, vi } from 'vitest'

describe('auth trusted origins', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('trusts the production domain as well as the base URL', async () => {
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'constellationevents.app')
    vi.resetModules()
    const { auth } = await import('./auth')

    expect(auth.options.trustedOrigins).toContain('https://constellationevents.app')
  })
})
