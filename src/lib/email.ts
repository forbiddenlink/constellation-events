const DEFAULT_FROM = 'Constellation <contact@constellationevents.app>'

export interface OutgoingEmail {
  to: string
  subject: string
  text: string
  html?: string
  replyTo?: string
  headers?: Record<string, string>
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY)
}

/**
 * Sends one email through the Resend REST API.
 * Returns false when sending is not configured or Resend rejects the message.
 */
export async function sendEmail({ to, subject, text, html, replyTo, headers }: OutgoingEmail): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return false

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM_EMAIL || DEFAULT_FROM,
      to: [to],
      ...(replyTo ? { reply_to: replyTo } : {}),
      ...(headers ? { headers } : {}),
      subject,
      text,
      ...(html ? { html } : {}),
    }),
  }).catch(() => null)

  if (!response?.ok) {
    console.error('[email] Resend send failed', response?.status ?? 'network error')
    return false
  }
  return true
}
