import { afterEach, describe, expect, it, vi } from 'vitest'

const sendEmail = vi.fn().mockResolvedValue(true)
const pending: Promise<unknown>[] = []
const flush = () => Promise.all(pending.splice(0))
const checkSharedRateLimit = vi.fn().mockResolvedValue({ allowed: true })

async function loadAuth() {
  vi.resetModules()
  vi.doMock('@/lib/email', () => ({
    sendEmail,
    isEmailConfigured: () => Boolean(process.env.RESEND_API_KEY),
  }))
  vi.doMock('@/lib/rate-limit', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/rate-limit')>()),
    checkSharedRateLimit,
  }))
  vi.doMock('next/server', async (importOriginal) => ({
    ...(await importOriginal<typeof import('next/server')>()),
    after: (task: () => unknown) => {
      pending.push(Promise.resolve(task()))
    },
  }))
  return (await import('./auth')).auth
}

const user = { id: 'u1', email: 'ada@example.com', name: 'Ada' }

describe('auth', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    sendEmail.mockClear()
    checkSharedRateLimit.mockReset().mockResolvedValue({ allowed: true })
  })

  it('trusts the production domain as well as the base URL', async () => {
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'constellationevents.app')
    const auth = await loadAuth()

    expect(auth.options.trustedOrigins).toContain('https://constellationevents.app')
  })

  it('emails a password reset link', async () => {
    const auth = await loadAuth()
    const url = 'https://constellationevents.app/api/auth/reset-password/tok'

    await auth.options.emailAndPassword?.sendResetPassword?.({ user, url, token: 'tok' } as never, undefined)
    await flush()

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'ada@example.com', text: expect.stringContaining(url) }),
    )
  })

  it('emails a verification link on sign-up', async () => {
    const auth = await loadAuth()
    const url = 'https://constellationevents.app/api/auth/verify-email?token=tok'

    await auth.options.emailVerification?.sendVerificationEmail?.({ user, url, token: 'tok' } as never, undefined)
    await flush()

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

  it('signs out every session when the password is reset', async () => {
    const auth = await loadAuth()

    expect(auth.options.emailAndPassword?.revokeSessionsOnPasswordReset).toBe(true)
  })

  it('makes the person confirming an email sign in with the password', async () => {
    const auth = await loadAuth()

    expect(auth.options.emailVerification?.autoSignInAfterVerification).toBe(false)
  })

  it('says in the confirmation email that a password was already chosen', async () => {
    const auth = await loadAuth()

    await auth.options.emailVerification?.sendVerificationEmail?.({ user, url: 'https://x/v', token: 't' } as never, undefined)
    await flush()

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ text: expect.stringMatching(/password was chosen/i) }),
    )
  })

  it('limits account emails per recipient and per client', async () => {
    const auth = await loadAuth()
    const request = new Request('https://x/api/auth/request-password-reset', {
      headers: { 'x-real-ip': '203.0.113.9' },
    })

    await auth.options.emailAndPassword?.sendResetPassword?.({ user: { ...user, email: 'Ada@Example.com' }, url: 'https://x/r', token: 't' } as never, request)
    await flush()

    const keys = checkSharedRateLimit.mock.calls.map(([key]) => key)
    expect(keys).toEqual([
      'auth-email:ip:203.0.113.9',
      'auth-email:reset:to:ada@example.com:ip:203.0.113.9',
      'auth-email:reset:to:ada@example.com',
    ])
  })

  it('does not spend the recipient allowance when the client is over its limit', async () => {
    checkSharedRateLimit.mockResolvedValueOnce({ allowed: false })
    const auth = await loadAuth()
    const request = new Request('https://x/api/auth/request-password-reset', {
      headers: { 'x-real-ip': '203.0.113.9' },
    })

    await auth.options.emailAndPassword?.sendResetPassword?.({ user, url: 'https://x/r', token: 't' } as never, request)
    await flush()

    expect(checkSharedRateLimit).toHaveBeenCalledTimes(1)
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('counts reset and verification emails in separate buckets', async () => {
    const auth = await loadAuth()

    await auth.options.emailVerification?.sendVerificationEmail?.({ user, url: 'https://x/v', token: 't' } as never, undefined)
    await flush()

    const keys = checkSharedRateLimit.mock.calls.map(([key]) => key)
    expect(keys.every((key) => key.startsWith('auth-email:verify:'))).toBe(true)
  })

  it('does not send when a limit is exceeded', async () => {
    checkSharedRateLimit.mockResolvedValue({ allowed: false })
    const auth = await loadAuth()

    await auth.options.emailAndPassword?.sendResetPassword?.({ user, url: 'https://x/r', token: 't' } as never, undefined)
    await flush()

    expect(sendEmail).not.toHaveBeenCalled()
  })
})
