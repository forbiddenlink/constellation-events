// @vitest-environment node
import { createRequire } from 'node:module'
import { afterEach, describe, expect, it, vi } from 'vitest'

const require = createRequire(import.meta.url)

function loadConfig() {
  delete require.cache[require.resolve('./next.config.js')]
  return require('./next.config.js')
}

describe('next.config security settings', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('allows the R2 upload endpoint in connect-src', async () => {
    vi.stubEnv('R2_ENDPOINT', 'https://acct.r2.cloudflarestorage.com/bucket')
    const [rule] = await loadConfig().headers()
    const csp = rule.headers.find((header) => header.key === 'Content-Security-Policy').value
    const connectSrc = csp.split('; ').find((part) => part.startsWith('connect-src'))

    expect(connectSrc.split(' ')).toContain('https://acct.r2.cloudflarestorage.com')
  })

  it('gives the image optimizer no remote hosts', () => {
    expect(loadConfig().images?.remotePatterns ?? []).toEqual([])
  })

  it('allows the city-search geocoding host in connect-src', async () => {
    const [rule] = await loadConfig().headers()
    const csp = rule.headers.find((header) => header.key === 'Content-Security-Policy').value
    const connectSrc = csp.split('; ').find((part) => part.startsWith('connect-src'))

    expect(connectSrc.split(' ')).toContain('https://geocoding-api.open-meteo.com')
  })
})
