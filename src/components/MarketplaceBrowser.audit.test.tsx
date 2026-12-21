import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import ListingCard from './ListingCard'
import MarketplaceBrowser from './MarketplaceBrowser'
import type { MarketplaceListing } from '@/lib/marketplace'

const mockUseSession = vi.fn<() => { data: { user: { id: string; email: string } } | null }>()
vi.mock('@/lib/auth-client', () => ({
  useSession: () => mockUseSession(),
  signIn: { email: vi.fn() },
  signUp: { email: vi.fn() },
  signOut: vi.fn(),
}))

const LISTING: MarketplaceListing = {
  id: 'mkp-1700000000-abc',
  title: 'Big Refractor',
  tag: 'Apochromat',
  category: 'telescope',
  condition: 'good',
  priceUsd: 4200,
  city: 'Reno, NV',
  shipping: true,
  sellerRating: 5,
  status: 'approved',
  postedAt: '2026-03-01T10:00:00Z',
}

const mockFetch = vi.fn()
let createResponse = () => new Response('{}', { status: 201 })
const TIMEOUT = 3000

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })

const listUrls = () =>
  mockFetch.mock.calls.filter(([, init]) => init?.method !== 'POST').map(([url]) => String(url))

async function renderLoaded() {
  render(<MarketplaceBrowser />)
  await screen.findAllByRole('heading', { name: 'Big Refractor' }, { timeout: TIMEOUT })
}

async function submitAsSeller() {
  mockUseSession.mockReturnValue({ data: { user: { id: 'u1', email: 's@example.com' } } })
  await renderLoaded()
  fireEvent.click(screen.getByText(/Create a new listing/))
  fireEvent.submit(screen.getByRole('button', { name: 'Submit listing' }).closest('form')!)
}

describe('MarketplaceBrowser audit fixes', () => {
  beforeEach(() => {
    mockUseSession.mockReturnValue({ data: null })
    mockFetch.mockReset()
    mockFetch.mockImplementation(async (_url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? createResponse()
        : json({ listings: [LISTING], count: 1, generatedAt: '2026-03-07T20:00:00Z' })
    )
    vi.stubGlobal('fetch', mockFetch)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('applies no price cap by default and Reset filters clears the filters', async () => {
    await renderLoaded()
    expect(listUrls()[0]).not.toContain('maxPrice')
    const slider = screen.getByLabelText('Maximum price') as HTMLInputElement
    expect(Number(slider.max)).toBeGreaterThanOrEqual(4200)
    expect(slider.value).toBe(slider.max)
    expect(screen.queryByRole('button', { name: 'Reset filters' })).not.toBeInTheDocument()

    fireEvent.change(slider, { target: { value: '500' } })
    fireEvent.change(screen.getByPlaceholderText('Search listings...'), {
      target: { value: 'dob' },
    })
    await waitFor(() => expect(listUrls().slice(-1)[0]).toContain('maxPrice=500'), { timeout: TIMEOUT })
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }))

    await waitFor(() => expect(listUrls().slice(-1)[0]).toBe('/api/marketplace?sort=featured'), {
      timeout: TIMEOUT,
    })
  })

  it.each([
    [false, 'smooth'],
    [true, 'instant'],
  ])(
    'scrolls the detail panel into view on tap (reduced motion: %s)',
    async (reduced, behavior) => {
      const scrollIntoView = vi.fn()
      Element.prototype.scrollIntoView = scrollIntoView
      vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
      await renderLoaded()
      expect(scrollIntoView).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: /Apochromat/ }))

      await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith({ behavior, block: 'start' }))
    }
  )

  it('omits the image frame when a listing has no image', async () => {
    await renderLoaded()
    expect(screen.queryByRole('img', { name: 'No image available' })).not.toBeInTheDocument()
  })

  it('labels the sign-in and sign-up fields', async () => {
    await renderLoaded()
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    for (const label of ['Name', 'Email', 'Password']) {
      expect(screen.getByLabelText(label)).toBeInTheDocument()
    }
  })

  it("requires a tag and shows the server's error message", async () => {
    createResponse = () =>
      json({ error: 'Invalid payload', errors: ['tag must be at least 3 characters'] }, 400)
    await submitAsSeller()

    expect(screen.getByLabelText('Tag')).toBeRequired()
    expect(await screen.findByText('tag must be at least 3 characters')).toBeInTheDocument()
  })

  it('says a pending listing appears after review', async () => {
    createResponse = () =>
      json({ listing: { ...LISTING, id: 'mkp-2-b', title: 'Mine', status: 'pending' } }, 201)
    await submitAsSeller()

    expect(
      await screen.findByText('Listing submitted. It appears after review.')
    ).toBeInTheDocument()
  })

  it('shows the status badge to buyers only when not approved', () => {
    const view = render(<ListingCard listing={{ ...LISTING, isOwner: false }} />)
    expect(screen.queryByText('approved')).not.toBeInTheDocument()

    view.rerender(<ListingCard listing={{ ...LISTING, isOwner: true }} />)
    expect(screen.getByText('approved')).toBeInTheDocument()

    view.rerender(<ListingCard listing={{ ...LISTING, status: 'pending', isOwner: false }} />)
    expect(screen.getByText('pending')).toBeInTheDocument()
  })
})
