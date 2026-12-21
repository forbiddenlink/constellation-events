import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ResetPasswordPage from './page'

describe('reset password page', () => {
  it('shows the new password form when the link carries a token', async () => {
    render(await ResetPasswordPage({ searchParams: Promise.resolve({ token: 'tok123' }) }))

    expect(screen.getByLabelText(/new password/i)).toBeInTheDocument()
  })
})
