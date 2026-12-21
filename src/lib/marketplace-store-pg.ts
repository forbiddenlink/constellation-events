import type { Pool, PoolClient } from 'pg'
import type { MarketplaceListing } from '@/lib/marketplace'
import { DEFAULT_MARKETPLACE_LISTINGS } from '@/lib/marketplace'
import type { UpdateListingInput } from '@/lib/marketplace-store'
import { MarketplaceConflictError } from '@/lib/marketplace-store-errors'

const SEED_MARKER = 'seed:marketplace-v1'

type ListingRow = {
  id: string
  title: string
  tag: string
  category: MarketplaceListing['category']
  condition: MarketplaceListing['condition']
  price_usd: number
  city: string
  shipping: boolean
  seller_rating: number
  status: MarketplaceListing['status']
  posted_at: Date
  updated_at: Date | null
  description: string | null
  image_url: string | null
  seller_id: string | null
  revision: number
}

// Patchable fields and their columns. Column names never come from input.
const PATCH_COLUMNS = {
  title: 'title',
  tag: 'tag',
  category: 'category',
  condition: 'condition',
  priceUsd: 'price_usd',
  city: 'city',
  shipping: 'shipping',
  status: 'status',
  description: 'description',
  imageUrl: 'image_url',
} as const satisfies Partial<Record<keyof UpdateListingInput, string>>

const seeded = new WeakSet<Pool>()

function toListing(row: ListingRow): MarketplaceListing {
  return {
    id: row.id,
    title: row.title,
    tag: row.tag,
    category: row.category,
    condition: row.condition,
    priceUsd: row.price_usd,
    city: row.city,
    shipping: row.shipping,
    sellerRating: Number(row.seller_rating),
    status: row.status,
    postedAt: row.posted_at.toISOString(),
    updatedAt: row.updated_at ? row.updated_at.toISOString() : undefined,
    description: row.description ?? undefined,
    imageUrl: row.image_url ?? undefined,
    sellerId: row.seller_id,
    revision: row.revision,
  }
}

async function insertListing(client: Pool | PoolClient, listing: MarketplaceListing) {
  const result = await client.query<ListingRow>(
    `INSERT INTO marketplace_listing
       (id, title, tag, category, condition, price_usd, city, shipping, seller_rating,
        status, posted_at, description, image_url, seller_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
     ON CONFLICT (id) DO NOTHING
     RETURNING *`,
    [
      listing.id,
      listing.title,
      listing.tag,
      listing.category,
      listing.condition,
      listing.priceUsd,
      listing.city,
      listing.shipping,
      listing.sellerRating,
      listing.status,
      listing.postedAt,
      listing.description ?? null,
      listing.imageUrl ?? null,
      listing.sellerId ?? null,
    ]
  )
  return result.rows[0]
}

/**
 * Seed listings are inserted once per database, guarded by a schema_migration
 * marker in the same transaction, so an admin who edits or deletes one does
 * not see it come back on the next cold start.
 */
async function ensureSeeded(pool: Pool) {
  if (seeded.has(pool)) return
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const marker = await client.query(
      'INSERT INTO schema_migration (name) VALUES ($1) ON CONFLICT DO NOTHING RETURNING name',
      [SEED_MARKER]
    )
    if (marker.rowCount) {
      for (const listing of DEFAULT_MARKETPLACE_LISTINGS) {
        await insertListing(client, listing)
      }
    }
    await client.query('COMMIT')
    seeded.add(pool)
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export function createPgMarketplaceStore(pool: Pool) {
  return {
    async list(): Promise<MarketplaceListing[]> {
      await ensureSeeded(pool)
      const result = await pool.query<ListingRow>(
        'SELECT * FROM marketplace_listing ORDER BY posted_at DESC'
      )
      return result.rows.map(toListing)
    },

    async getById(id: string): Promise<MarketplaceListing | null> {
      await ensureSeeded(pool)
      const result = await pool.query<ListingRow>(
        'SELECT * FROM marketplace_listing WHERE id = $1',
        [id]
      )
      return result.rows[0] ? toListing(result.rows[0]) : null
    },

    async create(listing: MarketplaceListing): Promise<MarketplaceListing> {
      await ensureSeeded(pool)
      const row = await insertListing(pool, listing)
      if (!row) throw new Error('listing id collision')
      return toListing(row)
    },

    /**
     * Applies only the keys present in `patch`. With `expectedRevision`, the
     * write happens only if nobody changed the row since it was read; a
     * mismatch throws MarketplaceConflictError.
     */
    async update(
      id: string,
      patch: UpdateListingInput,
      expectedRevision?: number
    ): Promise<MarketplaceListing | null> {
      const sets: string[] = []
      const values: unknown[] = [id]
      for (const [field, column] of Object.entries(PATCH_COLUMNS)) {
        const value = patch[field as keyof typeof PATCH_COLUMNS]
        if (value === undefined) continue
        values.push(normalizePatchValue(field, value))
        sets.push(`${column} = $${values.length}`)
      }
      sets.push('updated_at = now()', 'revision = revision + 1')

      let where = 'id = $1'
      if (expectedRevision !== undefined) {
        values.push(expectedRevision)
        where += ` AND revision = $${values.length}`
      }

      const result = await pool.query<ListingRow>(
        `UPDATE marketplace_listing SET ${sets.join(', ')} WHERE ${where} RETURNING *`,
        values
      )
      if (result.rows[0]) return toListing(result.rows[0])
      if (expectedRevision === undefined) return null
      const exists = await pool.query('SELECT 1 FROM marketplace_listing WHERE id = $1', [id])
      if (exists.rowCount) throw new MarketplaceConflictError()
      return null
    },

    async remove(id: string, expectedRevision?: number): Promise<boolean> {
      const values: unknown[] = [id]
      let where = 'id = $1'
      if (expectedRevision !== undefined) {
        values.push(expectedRevision)
        where += ' AND revision = $2'
      }
      const result = await pool.query(`DELETE FROM marketplace_listing WHERE ${where}`, values)
      if (result.rowCount) return true
      if (expectedRevision === undefined) return false
      const exists = await pool.query('SELECT 1 FROM marketplace_listing WHERE id = $1', [id])
      if (exists.rowCount) throw new MarketplaceConflictError()
      return false
    },
  }
}

function normalizePatchValue(field: string, value: unknown) {
  if (field === 'priceUsd') return Math.round(Number(value))
  if (field === 'shipping') return Boolean(value)
  if (typeof value === 'string') {
    const trimmed = value.trim()
    // An explicit empty description or image clears the column.
    if ((field === 'description' || field === 'imageUrl') && trimmed === '') return null
    return trimmed
  }
  return value
}
