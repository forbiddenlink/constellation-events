import { afterEach, describe, expect, it, vi } from 'vitest'
import { getSiteUrl } from './site-url'

describe('getSiteUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('falls back to the production domain when no URL env is set', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', undefined)
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', undefined)

    expect(getSiteUrl()).toBe('https://constellationevents.app')
  })
})
