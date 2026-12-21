import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import MarketplaceManage from './MarketplaceManage'
import type { MarketplaceListing } from '@/lib/marketplace'

const listing = (overrides: Partial<MarketplaceListing>): MarketplaceListing => ({
  id: 'mkp-a',
  title: 'My Dobsonian',
  tag: 'Visual',
  category: 'telescope',
  condition: 'good',
  priceUsd: 400,
  city: 'Reno, NV',
  shipping: true,
  sellerRating: 4.7,
  status: 'approved',
  postedAt: '2026-12-01T00:00:00.000Z',
  description: 'Collimated',
  revision: 3,
  ...overrides,
})

const ok = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  )

function mockApi(routes: {
  mine: MarketplaceListing[]
  all?: MarketplaceListing[]
  write?: () => Promise<Response>
}) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (!init?.method || init.method === 'GET') {
      if (url.includes('mine=1')) return ok({ listings: routes.mine })
      if (url.includes('scope=all')) return ok({ listings: routes.all ?? [] })
    }
    return routes.write ? routes.write() : ok({ listing: {} })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('MarketplaceManage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('edits the listing that was clicked and sends every field with its revision', async () => {
    const fetchMock = mockApi({
      mine: [
        listing({ id: 'mkp-a', title: 'First' }),
        listing({ id: 'mkp-b', title: 'Second', revision: 7 }),
      ],
      write: () => ok({ listing: listing({ id: 'mkp-b', status: 'pending' }) }),
    })
    const onChanged = vi.fn()
    render(<MarketplaceManage isAdmin={false} refreshKey={0} onChanged={onChanged} />)

    await screen.findByText('Second')
    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[1])
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onChanged).toHaveBeenCalled())
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(String(patch?.[0])).toBe('/api/marketplace/mkp-b')
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({
      title: 'Second',
      tag: 'Visual',
      category: 'telescope',
      condition: 'good',
      priceUsd: 400,
      city: 'Reno, NV',
      shipping: true,
      description: '',
      revision: 7,
    })
    expect(await screen.findByText(/goes back to review/)).toBeInTheDocument()
  })

  it('asks before deleting', async () => {
    const fetchMock = mockApi({ mine: [listing({})] })
    render(<MarketplaceManage isAdmin={false} refreshKey={0} onChanged={vi.fn()} />)

    await screen.findByText('My Dobsonian')
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)
    expect(screen.getByText('Delete this listing for good?')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Keep' }))
    expect(screen.queryByText('Delete this listing for good?')).not.toBeInTheDocument()
  })

  it('shows the review queue to admins and approves with the shown revision', async () => {
    const fetchMock = mockApi({
      mine: [],
      all: [
        listing({ id: 'mkp-q', title: 'Queued scope', status: 'pending', revision: 2 }),
        listing({ id: 'mkp-live' }),
      ],
    })
    render(<MarketplaceManage isAdmin refreshKey={0} onChanged={vi.fn()} />)

    await screen.findByText('Queued scope')
    expect(screen.queryByText('My Dobsonian')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(true)
    )
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ status: 'approved', revision: 2 })
  })

  it('explains a conflict when the listing changed since it loaded', async () => {
    mockApi({
      mine: [],
      all: [listing({ id: 'mkp-q', title: 'Queued scope', status: 'pending' })],
      write: () => ok({ error: 'changed' }, 409),
    })
    render(<MarketplaceManage isAdmin refreshKey={0} onChanged={vi.fn()} />)

    await screen.findByText('Queued scope')
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    expect(await screen.findByText(/changed since it loaded/)).toBeInTheDocument()
  })

  it('closes the editor on a conflict so a stale draft is never saved again', async () => {
    mockApi({ mine: [listing({ priceUsd: 500 })], write: () => ok({ error: 'changed' }, 409) })
    render(<MarketplaceManage isAdmin={false} refreshKey={0} onChanged={vi.fn()} />)

    await screen.findByText('My Dobsonian')
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText(/Open it again to edit the latest version/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  })

  it('deletes only the version the seller saw', async () => {
    const fetchMock = mockApi({ mine: [listing({ id: 'mkp-a', revision: 4 })] })
    render(<MarketplaceManage isAdmin={false} refreshKey={0} onChanged={vi.fn()} />)

    await screen.findByText('My Dobsonian')
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[1])

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(true)
    )
    const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'DELETE')
    expect(String(call?.[0])).toBe('/api/marketplace/mkp-a?revision=4')
  })

  it('locks Edit on other listings while a save is in flight', async () => {
    let finish: (value: Response) => void = () => {}
    mockApi({
      mine: [listing({ id: 'mkp-a', title: 'First' }), listing({ id: 'mkp-b', title: 'Second' })],
      write: () =>
        new Promise<Response>((resolve) => {
          finish = resolve
        }),
    })
    render(<MarketplaceManage isAdmin={false} refreshKey={0} onChanged={vi.fn()} />)

    await screen.findByText('Second')
    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled())
    finish(new Response(JSON.stringify({ listing: listing({}) }), { status: 200 }))
  })

  it('ignores an older load that finishes after a newer one', async () => {
    const replies: Array<(rows: MarketplaceListing[]) => void> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) =>
        String(input).includes('mine=1')
          ? new Promise<Response>((resolve) => {
              replies.push((rows) => resolve(new Response(JSON.stringify({ listings: rows }))))
            })
          : ok({ listings: [] })
      )
    )
    const { rerender } = render(
      <MarketplaceManage isAdmin={false} refreshKey={0} onChanged={vi.fn()} />
    )
    rerender(<MarketplaceManage isAdmin={false} refreshKey={1} onChanged={vi.fn()} />)
    await waitFor(() => expect(replies).toHaveLength(2))

    replies[1]([listing({ title: 'Fresh' })])
    await screen.findByText('Fresh')
    replies[0]([listing({ title: 'Stale' })])

    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.queryByText('Stale')).not.toBeInTheDocument()
    expect(screen.getByText('Fresh')).toBeInTheDocument()
  })

  it('shows the tag in the review queue so it is reviewed before going live', async () => {
    mockApi({ mine: [], all: [listing({ status: 'pending', tag: 'Odd tag text' })] })
    render(<MarketplaceManage isAdmin refreshKey={0} onChanged={vi.fn()} />)
    expect(await screen.findByText('Odd tag text')).toBeInTheDocument()
  })

  it('hides the review queue from non-admins', async () => {
    mockApi({ mine: [] })
    render(<MarketplaceManage isAdmin={false} refreshKey={0} onChanged={vi.fn()} />)
    await screen.findByText('You have no listings yet.')
    expect(screen.queryByText('Review queue')).not.toBeInTheDocument()
  })
})
