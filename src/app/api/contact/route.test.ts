import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/mocks/server'
import { __resetRateLimitForTests } from '@/lib/rate-limit'

const RESEND_URL = 'https://api.resend.com/emails'

type SentEmail = {
  from: string
  to: string[]
  reply_to: string
  subject: string
  text: string
}

function captureResend(status = 200) {
  const sent: SentEmail[] = []
  server.use(
    http.post(RESEND_URL, async ({ request }) => {
      sent.push((await request.json()) as SentEmail)
      return HttpResponse.json(status === 200 ? { id: 'email_1' } : { message: 'fail' }, { status })
    })
  )
  return sent
}

function contactRequest(body: unknown, origin = 'http://localhost:3000') {
  return new Request('http://localhost:3000/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', origin, 'x-real-ip': '203.0.113.7' },
    body: JSON.stringify(body),
  })
}

const valid = {
  name: 'Ada',
  email: 'ada@example.com',
  subject: 'Meteor shower question',
  message: 'When is the Geminids peak?',
}

async function loadRoute() {
  vi.resetModules()
  return import('./route')
}

describe('POST /api/contact', () => {
  beforeEach(() => {
    __resetRateLimitForTests()
    vi.stubEnv('RESEND_API_KEY', 're_test_key')
    vi.stubEnv('CONTACT_TO_EMAIL', 'inbox@example.test')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('sends the message through Resend with the sender as reply-to', async () => {
    const sent = captureResend()
    const { POST } = await loadRoute()

    const response = await POST(contactRequest(valid))

    expect(response.status).toBe(200)
    expect(sent).toHaveLength(1)
    expect(sent[0].to).toEqual(['inbox@example.test'])
    expect(sent[0].reply_to).toBe('ada@example.com')
    expect(sent[0].from).toContain('@constellationevents.app')
    expect(sent[0].subject).toContain('Meteor shower question')
    expect(sent[0].text).toContain('When is the Geminids peak?')
    expect(sent[0].text).toContain('Ada')
  })

  it('rejects a missing message or an invalid email without sending', async () => {
    const sent = captureResend()
    const { POST } = await loadRoute()

    const noMessage = await POST(contactRequest({ ...valid, message: '  ' }))
    const badEmail = await POST(contactRequest({ ...valid, email: 'not-an-email' }))

    expect(noMessage.status).toBe(400)
    expect(badEmail.status).toBe(400)
    expect(sent).toHaveLength(0)
  })

  it('rejects an over-long message', async () => {
    const sent = captureResend()
    const { POST } = await loadRoute()

    const response = await POST(contactRequest({ ...valid, message: 'x'.repeat(5001) }))

    expect(response.status).toBe(400)
    expect(sent).toHaveLength(0)
  })

  it('strips line breaks from the subject so it cannot inject headers', async () => {
    const sent = captureResend()
    const { POST } = await loadRoute()

    await POST(contactRequest({ ...valid, subject: 'Hi\r\nBcc: victim@example.com' }))

    expect(sent[0].subject).not.toMatch(/[\r\n]/)
  })

  it('rejects a cross-site origin', async () => {
    const sent = captureResend()
    const { POST } = await loadRoute()

    const response = await POST(contactRequest(valid, 'https://evil.example'))

    expect(response.status).toBe(403)
    expect(sent).toHaveLength(0)
  })

  it('silently drops a submission that fills the honeypot field', async () => {
    const sent = captureResend()
    const { POST } = await loadRoute()

    const response = await POST(contactRequest({ ...valid, website: 'http://spam.example' }))

    expect(response.status).toBe(200)
    expect(sent).toHaveLength(0)
  })

  it('rate-limits repeated submissions from one client', async () => {
    captureResend()
    const { POST } = await loadRoute()

    const statuses: number[] = []
    for (let i = 0; i < 6; i++) {
      statuses.push((await POST(contactRequest(valid))).status)
    }

    expect(statuses.slice(0, 5).every((s) => s === 200)).toBe(true)
    expect(statuses[5]).toBe(429)
  })

  it('returns 503 when email is not configured', async () => {
    vi.stubEnv('RESEND_API_KEY', '')
    const sent = captureResend()
    const { POST } = await loadRoute()

    const response = await POST(contactRequest(valid))

    expect(response.status).toBe(503)
    expect(sent).toHaveLength(0)
  })

  it('returns 502 when Resend rejects the send', async () => {
    captureResend(500)
    const { POST } = await loadRoute()

    const response = await POST(contactRequest(valid))

    expect(response.status).toBe(502)
  })
})
