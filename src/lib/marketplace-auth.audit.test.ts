import { afterEach, describe, expect, it, vi } from 'vitest'
import { validateOrigin } from './marketplace-auth'

function check(headers: Record<string, string>) {
  return validateOrigin(
    new Request('http://localhost/api/marketplace', { method: 'POST', headers })
  )
}

describe('validateOrigin audit fixes', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each(['https://evil.example.com', 'http://example.com', 'https://example.com:8443'])(
    'rejects %s when only https://example.com is allowed',
    (origin) => {
      vi.stubEnv('MARKETPLACE_ALLOWED_ORIGINS', 'https://example.com')
      expect(check({ origin }).valid).toBe(false)
    }
  )

  it('treats a malformed Referer as invalid instead of throwing', () => {
    expect(check({ referer: 'not a url' }).valid).toBe(false)
  })

  it.each([
    'https://deploy-abc.vercel.app',
    'https://site.example',
    'https://app.example',
    'https://prod.vercel.app',
  ])('allows %s by default in production', (origin) => {
    vi.stubEnv('MARKETPLACE_ALLOWED_ORIGINS', '')
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('VERCEL_URL', 'deploy-abc.vercel.app')
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://site.example/')
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://app.example')
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'prod.vercel.app')
    expect(check({ origin }).valid).toBe(true)
  })
})
