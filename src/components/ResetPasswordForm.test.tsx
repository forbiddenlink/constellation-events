import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { server } from '@/mocks/server'

// Load after MSW starts so the auth client picks up the mocked fetch.
async function loadForm() {
  vi.resetModules()
  return (await import('./ResetPasswordForm')).default
}

describe('ResetPasswordForm', () => {
  it('requests a reset link and says to check email', async () => {
    let body: Record<string, unknown> | null = null
    server.use(
      http.post('*/api/auth/request-password-reset', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({ status: true })
      }),
    )
    const ResetPasswordForm = await loadForm()
    render(<ResetPasswordForm />)

    await userEvent.type(screen.getByLabelText(/email/i), 'ada@example.com')
    await userEvent.click(screen.getByRole('button', { name: /send reset link/i }))

    expect(await screen.findByText(/check your email/i)).toBeInTheDocument()
    expect(body).toMatchObject({ email: 'ada@example.com', redirectTo: '/reset-password' })
  })

  it('sets a new password from a reset token', async () => {
    let body: Record<string, unknown> | null = null
    server.use(
      http.post('*/api/auth/reset-password', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({ status: true })
      }),
    )
    const ResetPasswordForm = await loadForm()
    render(<ResetPasswordForm token="tok123" />)

    await userEvent.type(screen.getByLabelText(/new password/i), 'correct-horse-9')
    await userEvent.click(screen.getByRole('button', { name: /set new password/i }))

    expect(await screen.findByText(/password updated/i)).toBeInTheDocument()
    expect(body).toMatchObject({ newPassword: 'correct-horse-9', token: 'tok123' })
  })

  it('explains an expired link and offers a new one', async () => {
    const ResetPasswordForm = await loadForm()
    render(<ResetPasswordForm error="INVALID_TOKEN" />)

    expect(screen.getByRole('alert')).toHaveTextContent(/expired or was already used/i)
    expect(screen.getByRole('button', { name: /send reset link/i })).toBeInTheDocument()
  })

  it('removes the reset token from the address bar', async () => {
    window.history.pushState({}, '', '/reset-password?token=tok123')
    const ResetPasswordForm = await loadForm()
    render(<ResetPasswordForm token="tok123" />)

    expect(window.location.search).not.toContain('tok123')
  })
})
