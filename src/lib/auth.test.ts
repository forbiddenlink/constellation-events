import { afterEach, describe, expect, it, vi } from 'vitest'

const sendEmail = vi.fn().mockResolvedValue(true)

async function loadAuth() {
  vi.resetModules()
  vi.doMock('@/lib/email', () => ({
    sendEmail,
    isEmailConfigured: () => Boolean(process.env.RESEND_API_KEY),
  }))
  vi.doMock('next/server', async (importOriginal) => ({
    ...(await importOriginal<typeof import('next/server')>()),
    after: (task: () => unknown) => {
      void task()
    },
  }))
  return (await import('./auth')).auth
}

const user = { id: 'u1', email: 'ada@example.com', name: 'Ada' }

describe('auth', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    sendEmail.mockClear()
  })

  it('trusts the production domain as well as the base URL', async () => {
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'constellationevents.app')
    const auth = await loadAuth()

    expect(auth.options.trustedOrigins).toContain('https://constellationevents.app')
  })

  it('emails a password reset link', async () => {
    const auth = await loadAuth()
    const url = 'https://constellationevents.app/api/auth/reset-password/tok'

    await auth.options.emailAndPassword?.sendResetPassword?.({ user, url, token: 'tok' } as never)

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'ada@example.com', text: expect.stringContaining(url) }),
    )
  })

  it('emails a verification link on sign-up', async () => {
    const auth = await loadAuth()
    const url = 'https://constellationevents.app/api/auth/verify-email?token=tok'

    await auth.options.emailVerification?.sendVerificationEmail?.({ user, url, token: 'tok' } as never)

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'ada@example.com', text: expect.stringContaining(url) }),
    )
    expect(auth.options.emailVerification?.sendOnSignUp).toBe(true)
  })

  it('requires a verified email only when email can be sent', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test')
    expect((await loadAuth()).options.emailAndPassword?.requireEmailVerification).toBe(true)

    vi.stubEnv('RESEND_API_KEY', '')
    expect((await loadAuth()).options.emailAndPassword?.requireEmailVerification).toBe(false)
  })
})
