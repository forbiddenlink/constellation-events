import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ContactPage from './page'

describe('contact page', () => {
  it('prefills the subject from the query string and lists no dead mailto addresses', async () => {
    const { container } = render(
      await ContactPage({ searchParams: Promise.resolve({ subject: 'Listing: Dobsonian 8in' }) }),
    )

    expect(screen.getByLabelText('Subject')).toHaveValue('Listing: Dobsonian 8in')
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull()
  })
})
