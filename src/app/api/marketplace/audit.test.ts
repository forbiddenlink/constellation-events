import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockMarketplaceSession } from '@/test/mock-marketplace-session'

async function load(userId: string | null, overrides: Record<string, string> = {}) {
  vi.resetModules()
  const dir = await mkdtemp(path.join(tmpdir(), 'constellation-mkp-audit-'))
  vi.stubEnv('MARKETPLACE_DATA_DIR', dir)
  for (const [key, value] of Object.entries(overrides)) vi.stubEnv(key, value)
  mockMarketplaceSession(userId ? { id: userId } : null)
  const collection = await import('./route')
  const item = await import('./[id]/route')
  const store = await import('@/lib/marketplace-store')
  return {
    ...collection,
    PATCH: item.PATCH,
    ...store,
    dir: overrides.MARKETPLACE_DATA_DIR ?? dir,
  }
}

const LISTING = {
  title: 'Audit Listing',
  tag: 'Visual',
  category: 'telescope' as const,
  condition: 'good' as const,
  priceUsd: 420,
  city: 'Reno, NV',
  shipping: true,
}

function request(method: string, body: unknown) {
  return new Request('http://localhost/api/marketplace', {
    method,
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:3000',
      'x-forwarded-for': '203.0.113.20',
    },
    body: JSON.stringify(body),
  })
}

const params = (id: string) => ({ params: Promise.resolve({ id }) })

describe('marketplace audit fixes', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each([
    ['title', 'A new title'],
    ['tag', 'New tag'],
    ['description', 'New words'],
    ['city', 'Elko, NV'],
    ['imageUrl', ''],
    ['category', 'mount'],
  ])('returns an approved listing to pending when its owner edits %s', async (field, value) => {
    const { PATCH, createMarketplaceListing } = await load('user-1')
    const created = await createMarketplaceListing({
      ...LISTING,
      imageUrl: 'https://images.unsplash.com/a.jpg',
      status: 'approved',
      sellerId: 'user-1',
    })

    const response = await PATCH(
      request('PATCH', { [field]: value, status: 'approved', revision: created.revision }),
      params(created.id)
    )
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.listing.status).toBe('pending')
  })

  it('keeps a listing approved on price or unchanged-content edits', async () => {
    const { PATCH, createMarketplaceListing } = await load('user-1')
    const created = await createMarketplaceListing({
      ...LISTING,
      status: 'approved',
      sellerId: 'user-1',
    })

    const response = await PATCH(
      request('PATCH', { priceUsd: 500, title: LISTING.title, description: '', revision: created.revision }),
      params(created.id)
    )

    expect((await response.json()).listing.status).toBe('approved')
  })

  it.each([
    ['title', 121, 120],
    ['tag', 61, 60],
    ['city', 81, 80],
  ])('rejects an over-long %s on POST and PATCH', async (field, length, max) => {
    const { POST, PATCH, createMarketplaceListing } = await load('user-1')
    const created = await createMarketplaceListing({ ...LISTING, sellerId: 'user-1' })
    const value = 'x'.repeat(length)

    const posted = await POST(request('POST', { ...LISTING, [field]: value }))
    const patched = await PATCH(request('PATCH', { [field]: value, revision: created.revision }), params(created.id))

    expect(posted.status).toBe(400)
    expect(patched.status).toBe(400)
    expect((await posted.json()).errors).toContain(`${field} is too long (max ${max})`)
    expect((await patched.json()).errors).toContain(`${field} is too long (max ${max})`)
  })

  it.each([
    ['user-1', true],
    ['user-2', false],
    [null, false],
  ])('returns isOwner instead of sellerId to %s', async (viewer, isOwner) => {
    const seed = await load('user-1')
    const created = await seed.createMarketplaceListing({
      ...LISTING,
      status: 'approved',
      sellerId: 'user-1',
    })
    const { GET } = await load(viewer, { MARKETPLACE_DATA_DIR: seed.dir })

    const response = await GET(new Request('http://localhost/api/marketplace'))
    const body = await response.json()
    const listing = body.listings.find((item: { id: string }) => item.id === created.id)

    expect(listing.isOwner).toBe(isOwner)
    expect(body.listings.some((item: object) => 'sellerId' in item)).toBe(false)
  })

  it('still limits writes when the rate-limit values are not numbers', async () => {
    const { POST } = await load('user-1', {
      MARKETPLACE_WRITE_RATE_LIMIT_MAX: 'ten',
      MARKETPLACE_WRITE_RATE_LIMIT_WINDOW_MS: 'soon',
    })
    const statuses: number[] = []
    for (let i = 0; i < 11; i += 1) {
      statuses.push((await POST(request('POST', {}))).status)
    }

    expect(statuses[10]).toBe(429)
  })
})
