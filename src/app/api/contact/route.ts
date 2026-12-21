import { NextResponse } from 'next/server'
import { errors } from '@/lib/api-response'
import { validateOrigin } from '@/lib/marketplace-auth'
import { checkSharedRateLimit, getClientIp } from '@/lib/rate-limit'

const MAX = { name: 100, email: 200, subject: 150, message: 5000 } as const
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// 5 messages per client per hour: enough for a person, too few to use the form as a relay.
const RATE_LIMIT = { limit: 5, windowMs: 60 * 60 * 1000 }
const DEFAULT_FROM = 'Constellation <contact@constellationevents.app>'

function field(payload: Record<string, unknown> | null, key: string): string {
  const value = payload?.[key]
  return typeof value === 'string' ? value.trim() : ''
}

export async function POST(request: Request) {
  if (!validateOrigin(request).valid) return errors.invalidOrigin()

  const rateLimit = await checkSharedRateLimit(`contact:${getClientIp(request)}`, RATE_LIMIT)
  if (!rateLimit.allowed) return errors.rateLimited(rateLimit.retryAfterSeconds)

  const payload = (await request.json().catch(() => null)) as Record<string, unknown> | null

  // Hidden field a person never sees; bots fill every input. Report success so they move on.
  if (field(payload, 'website')) return NextResponse.json({ ok: true })

  const name = field(payload, 'name')
  const email = field(payload, 'email')
  // Line breaks in a subject are a header-injection vector, so collapse them.
  const subject = field(payload, 'subject').replace(/[\r\n]+/g, ' ')
  const message = field(payload, 'message')

  const problems: string[] = []
  if (!name || name.length > MAX.name)
    problems.push(`Name is required (max ${MAX.name} characters)`)
  if (!EMAIL_PATTERN.test(email) || email.length > MAX.email)
    problems.push('A valid email is required')
  if (subject.length > MAX.subject) problems.push(`Subject is limited to ${MAX.subject} characters`)
  if (!message || message.length > MAX.message) {
    problems.push(`Message is required (max ${MAX.message} characters)`)
  }
  if (problems.length > 0) return errors.badRequest('Invalid contact message', problems)

  const apiKey = process.env.RESEND_API_KEY
  const to = process.env.CONTACT_TO_EMAIL
  if (!apiKey || !to) {
    return NextResponse.json(
      { error: 'The contact form is not available right now' },
      { status: 503 }
    )
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM_EMAIL || DEFAULT_FROM,
      to: [to],
      reply_to: email,
      subject: `[Contact] ${subject || 'Message from the contact form'}`,
      text: `From: ${name} <${email}>\n\n${message}`,
    }),
  }).catch(() => null)

  if (!response?.ok) {
    console.error('[contact] Resend send failed', response?.status ?? 'network error')
    return NextResponse.json(
      { error: 'Your message could not be sent. Try again later.' },
      { status: 502 }
    )
  }

  return NextResponse.json({ ok: true })
}
