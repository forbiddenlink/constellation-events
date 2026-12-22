import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import PrivacyPage from './page'

describe('privacy page', () => {
  it('sends privacy requests to the contact form, not a dead mailto address', () => {
    const { container } = render(<PrivacyPage />)

    expect(container.querySelector('a[href^="mailto:"]')).toBeNull()
    expect(screen.getByRole('link', { name: 'contact form' })).toHaveAttribute('href', '/contact')
  })

  it('names the services that store accounts and send email', () => {
    render(<PrivacyPage />)

    expect(screen.getByRole('heading', { name: 'Contact messages' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Resend' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Neon' })).toBeInTheDocument()
  })
})
