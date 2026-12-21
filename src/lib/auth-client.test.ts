// @vitest-environment-options {"url":"https://constellationevents.app/marketplace"}
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { server } from '@/mocks/server'

describe('auth client', () => {
  it('calls the auth API on the page origin when no app URL is configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', undefined)
    vi.resetModules()
    const hosts: string[] = []
    server.use(
      http.post('*/api/auth/sign-in/email', ({ request }) => {
        hosts.push(new URL(request.url).host)
        return HttpResponse.json({ error: 'nope' }, { status: 401 })
      }),
    )
    const { signIn } = await import('./auth-client')

    await signIn.email({ email: 'ada@example.com', password: 'password123' })

    expect(hosts).toEqual(['constellationevents.app'])
    vi.unstubAllEnvs()
  })
})
