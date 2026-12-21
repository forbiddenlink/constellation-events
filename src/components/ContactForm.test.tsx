import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '@/mocks/server'
import ContactForm from './ContactForm'

async function fillAndSend() {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Name'), 'Ada')
  await user.type(screen.getByLabelText('Email'), 'ada@example.com')
  await user.type(screen.getByLabelText('Message'), 'Hello there')
  await user.click(screen.getByRole('button', { name: 'Send message' }))
}

describe('ContactForm', () => {
  it('posts to /api/contact and confirms the message was sent', async () => {
    let body: Record<string, string> | null = null
    server.use(
      http.post('*/api/contact', async ({ request }) => {
        body = (await request.json()) as Record<string, string>
        return HttpResponse.json({ ok: true })
      })
    )
    render(<ContactForm defaultSubject="Listing: Dobsonian 8in" />)

    await fillAndSend()

    expect(await screen.findByText('Message sent')).toBeInTheDocument()
    expect(body).toMatchObject({
      name: 'Ada',
      email: 'ada@example.com',
      subject: 'Listing: Dobsonian 8in',
      message: 'Hello there',
    })
  })

  it('shows the server error and keeps the typed message when sending fails', async () => {
    server.use(
      http.post('*/api/contact', () =>
        HttpResponse.json(
          { error: 'Your message could not be sent. Try again later.' },
          { status: 502 }
        )
      )
    )
    render(<ContactForm />)

    await fillAndSend()

    expect(await screen.findByRole('alert')).toHaveTextContent('Your message could not be sent')
    expect(screen.getByLabelText('Message')).toHaveValue('Hello there')
  })

  it('never opens a mailto link', () => {
    const { container } = render(<ContactForm />)
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull()
  })
})
