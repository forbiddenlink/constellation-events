import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import PrivacyPage from './page'

describe('privacy page', () => {
  it('sends privacy requests to the contact form, not a dead mailto address', () => {
    const { container } = render(<PrivacyPage />)

    expect(container.querySelector('a[href^="mailto:"]')).toBeNull()
    expect(screen.getByRole('link', { name: 'contact form' })).toHaveAttribute('href', '/contact')
  })
})
