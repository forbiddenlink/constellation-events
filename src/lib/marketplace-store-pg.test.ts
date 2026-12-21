import { Pool } from 'pg'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { createPgMarketplaceStore } from '@/lib/marketplace-store-pg'
import { MarketplaceConflictError } from '@/lib/marketplace-store-errors'

// Runs only against a migrated throwaway database: DATABASE_URL_TEST=... pnpm test.
// Never point this at production: it deletes a seed row and writes listings.
const url = process.env.DATABASE_URL_TEST

describe.skipIf(!url)('Postgres marketplace store', () => {
  const pools: Pool[] = []
  const newPool = () => {
    const pool = new Pool({ connectionString: url })
    pools.push(pool)
    return pool
  }

  afterAll(async () => {
    await Promise.all(pools.map((pool) => pool.end()))
  })

  const input = {
    id: `mkp-test-${Date.now().toString(36)}`,
    title: 'PG Listing',
    tag: 'Visual',
    category: 'telescope' as const,
    condition: 'good' as const,
    priceUsd: 300,
    city: 'Reno, NV',
    shipping: true,
    sellerRating: 4.7,
    status: 'pending' as const,
    postedAt: new Date().toISOString(),
    description: 'Has a description',
    sellerId: null,
  }

  it('seeds once, so a deleted seed listing stays deleted on the next cold start', async () => {
    const pool = newPool()
    const first = createPgMarketplaceStore(pool)
    await first.list()
    const marker = await pool.query("SELECT 1 FROM schema_migration WHERE name = 'seed:marketplace-v1'")
    expect(marker.rowCount).toBe(1)

    // On a fresh database mkp-1 exists here; a rerun finds it already deleted.
    await first.remove('mkp-1')
    // A new pool stands in for a new server instance.
    const second = createPgMarketplaceStore(newPool())
    expect((await second.list()).some((listing) => listing.id === 'mkp-1')).toBe(false)
  })

  it('creates, updates only the sent fields, and clears an emptied description', async () => {
    const store = createPgMarketplaceStore(newPool())
    const created = await store.create(input)
    expect(created.revision).toBe(1)

    const priced = await store.update(created.id, { priceUsd: 250 })
    expect(priced?.priceUsd).toBe(250)
    expect(priced?.title).toBe('PG Listing')
    expect(priced?.description).toBe('Has a description')
    expect(priced?.revision).toBe(2)

    const cleared = await store.update(created.id, { description: '' })
    expect(cleared?.description).toBeUndefined()
  })

  it('refuses a write based on a stale revision and leaves the row alone', async () => {
    const store = createPgMarketplaceStore(newPool())
    const created = await store.create({ ...input, id: `${input.id}-race` })
    await store.update(created.id, { title: 'Seller edit after review loaded' })

    await expect(
      store.update(created.id, { status: 'approved' }, created.revision)
    ).rejects.toBeInstanceOf(MarketplaceConflictError)
    await expect(store.remove(created.id, created.revision)).rejects.toBeInstanceOf(
      MarketplaceConflictError
    )
    expect((await store.getById(created.id))?.status).toBe('pending')
    expect(await store.update('does-not-exist', { priceUsd: 1 }, 1)).toBeNull()
  })

  it('counts concurrent rate-limit hits atomically across callers', async () => {
    vi.resetModules()
    const previous = process.env.DATABASE_URL
    process.env.DATABASE_URL = url
    try {
      const { checkSharedRateLimit } = await import('@/lib/rate-limit')
      const key = `test:${Date.now().toString(36)}`
      const results = await Promise.all(
        Array.from({ length: 6 }, () => checkSharedRateLimit(key, { limit: 3, windowMs: 60_000 }))
      )
      expect(results.filter((result) => result.allowed)).toHaveLength(3)
      const { getDbPool } = await import('@/lib/db')
      await getDbPool().end()
    } finally {
      if (previous === undefined) delete process.env.DATABASE_URL
      else process.env.DATABASE_URL = previous
    }
  })
})

describe.skipIf(!url)("marketplace routes on Postgres (create, review, edit, approve)", () => {
  const stamp = Date.now().toString(36)
  const sellerId = `verify-seller-${stamp}`
  const adminId = `verify-admin-${stamp}`
  const json = (method: string, body: unknown) => ({
    method,
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
    body: JSON.stringify(body),
  })

  async function asUser(id: string | null) {
    vi.resetModules()
    process.env.DATABASE_URL = url
    process.env.MARKETPLACE_ADMIN_USER_IDS = adminId
    const { mockMarketplaceSession } = await import('@/test/mock-marketplace-session')
    mockMarketplaceSession(id ? { id } : null)
    vi.doMock('@/trigger/ingest-events', () => ({
      ingestEventsForListing: { trigger: vi.fn().mockResolvedValue(undefined) },
    }))
    return {
      list: await import('@/app/api/marketplace/route'),
      item: await import('@/app/api/marketplace/[id]/route'),
      db: await import('@/lib/db'),
    }
  }

  afterAll(async () => {
    delete process.env.DATABASE_URL
    delete process.env.MARKETPLACE_ADMIN_USER_IDS
  })

  it('runs the full seller and admin flow through the real route handlers', async () => {
    const pool = new Pool({ connectionString: url })
    // seller_id references the better-auth "user" table.
    for (const id of [sellerId, adminId]) {
      await pool.query(
        `INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
         VALUES ($1, $1, $1 || '@example.com', false, now(), now()) ON CONFLICT DO NOTHING`,
        [id],
      )
    }
    await pool.end()

    // Seller creates a listing: it goes to review.
    let s = await asUser(sellerId)
    const created = await s.list.POST(
      new Request(
        'http://localhost/api/marketplace',
        json('POST', {
          title: `Verify scope ${stamp}`,
          tag: 'Visual',
          category: 'telescope',
          condition: 'good',
          priceUsd: 450,
          city: 'Reno, NV',
          shipping: true,
          description: 'First version',
        }),
      ),
    )
    expect(created.status).toBe(201)
    const listing = ((await created.json()) as { listing: { id: string; status: string } }).listing
    expect(listing.status).toBe('pending')

    const mine = await s.list.GET(new Request('http://localhost/api/marketplace?mine=1'))
    const mineBody = (await mine.json()) as {
      listings: Array<{ id: string; isOwner: boolean; revision: number }>
    }
    expect(mineBody.listings.map((l) => l.id)).toEqual([listing.id])
    expect(mineBody.listings[0].isOwner).toBe(true)
    await s.db.getDbPool().end()

    // Admin loads the review queue.
    let a = await asUser(adminId)
    const queue = await a.list.GET(new Request('http://localhost/api/marketplace?scope=all'))
    const queueBody = (await queue.json()) as {
      viewer: { isAdmin: boolean }
      listings: Array<{ id: string; status: string; revision: number }>
    }
    expect(queueBody.viewer.isAdmin).toBe(true)
    const seen = queueBody.listings.find((l) => l.id === listing.id)
    expect(seen?.status).toBe('pending')
    await a.db.getDbPool().end()

    // Seller edits after the admin loaded the queue.
    s = await asUser(sellerId)
    const edited = await s.item.PATCH(
      new Request(`http://localhost/api/marketplace/${listing.id}`, json('PATCH', { description: 'Second version', revision: mineBody.listings[0].revision })),
      { params: Promise.resolve({ id: listing.id }) },
    )
    expect(edited.status).toBe(200)
    await s.db.getDbPool().end()

    // Approving the version the admin saw is refused; the fresh one is accepted.
    a = await asUser(adminId)
    const stale = await a.item.PATCH(
      new Request(
        `http://localhost/api/marketplace/${listing.id}`,
        json('PATCH', { status: 'approved', revision: seen?.revision }),
      ),
      { params: Promise.resolve({ id: listing.id }) },
    )
    expect(stale.status).toBe(409)

    const fresh = (await (
      await a.list.GET(new Request('http://localhost/api/marketplace?scope=all'))
    ).json()) as { listings: Array<{ id: string; revision: number; description?: string }> }
    const current = fresh.listings.find((l) => l.id === listing.id)
    expect(current?.description).toBe('Second version')
    const approved = await a.item.PATCH(
      new Request(
        `http://localhost/api/marketplace/${listing.id}`,
        json('PATCH', { status: 'approved', revision: current?.revision }),
      ),
      { params: Promise.resolve({ id: listing.id }) },
    )
    expect(approved.status).toBe(200)
    await a.db.getDbPool().end()

    // Now public.
    const anon = await asUser(null)
    const pub = (await (await anon.list.GET(new Request('http://localhost/api/marketplace'))).json()) as {
      listings: Array<{ id: string; sellerId?: string; revision: number }>
    }
    const live = pub.listings.find((l) => l.id === listing.id)
    expect(live).toBeDefined()
    expect(live?.sellerId).toBeUndefined()

    // Seller deletes it.
    await anon.db.getDbPool().end()
    s = await asUser(sellerId)
    const removed = await s.item.DELETE(
      new Request(`http://localhost/api/marketplace/${listing.id}?revision=${live?.revision}`, {
        method: 'DELETE',
        headers: { Origin: 'http://localhost:3000' },
      }),
      { params: Promise.resolve({ id: listing.id }) },
    )
    expect(removed.status).toBe(200)
    await s.db.getDbPool().end()
  }, 60_000)
})
