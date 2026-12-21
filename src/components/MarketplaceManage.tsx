import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type {
  MarketplaceCategory,
  MarketplaceCondition,
  MarketplaceListing,
} from '@/lib/marketplace'
import {
  MARKETPLACE_CATEGORIES,
  MARKETPLACE_CONDITIONS,
  MARKETPLACE_MAX_LENGTHS,
} from '@/lib/marketplace'

type EditDraft = {
  title: string
  tag: string
  category: MarketplaceCategory
  condition: MarketplaceCondition
  priceUsd: number
  city: string
  shipping: boolean
  description: string
}

const STATUS_LABEL: Record<MarketplaceListing['status'], string> = {
  approved: 'Live',
  pending: 'In review',
  hidden: 'Hidden',
}

const CONFLICT_MESSAGE = 'This listing changed since it loaded. The latest version is shown now.'
const EDIT_CONFLICT_MESSAGE = 'This listing changed since you opened it. Open it again to edit the latest version.'

const inputClass =
  'mt-1 w-full rounded-xl bg-white/5 border border-white/10 p-2 text-xs text-starlight focus:outline-none focus:ring-1 focus:ring-aurora'

async function errorText(response: Response, fallback: string) {
  if (response.status === 409) return CONFLICT_MESSAGE
  try {
    const body = (await response.json()) as { error?: string; errors?: string[] }
    return body.errors?.join(', ') || body.error || fallback
  } catch {
    return fallback
  }
}

function toDraft(listing: MarketplaceListing): EditDraft {
  return {
    title: listing.title,
    tag: listing.tag,
    category: listing.category,
    condition: listing.condition,
    priceUsd: listing.priceUsd,
    city: listing.city,
    shipping: listing.shipping,
    description: listing.description ?? '',
  }
}

async function fetchListings(query: string): Promise<MarketplaceListing[]> {
  const response = await fetch(`/api/marketplace?${query}`)
  if (!response.ok) throw new Error(`Request failed: ${response.status}`)
  const body = (await response.json()) as { listings: MarketplaceListing[] }
  return body.listings
}

/**
 * Signed-in seller tools: the seller's own listings in every status (edit,
 * delete) and, for admins, the queue of listings waiting for review.
 */
export default function MarketplaceManage({
  isAdmin,
  refreshKey,
  onChanged,
}: {
  isAdmin: boolean
  refreshKey: number
  onChanged: () => void
}) {
  const [mine, setMine] = useState<MarketplaceListing[] | null>(null)
  const [queue, setQueue] = useState<MarketplaceListing[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<EditDraft | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [message, setMessage] = useState<{ id: string; text: string; tone: 'error' | 'ok' } | null>(
    null
  )

  // Only the newest load may write state, so a slow older response never
  // replaces fresher lists.
  const loadSeq = useRef(0)
  const load = useCallback(async () => {
    const seq = ++loadSeq.current
    try {
      setLoadError('')
      const [own, all] = await Promise.all([
        fetchListings('mine=1&sort=newest'),
        isAdmin ? fetchListings('scope=all&sort=newest') : Promise.resolve(null),
      ])
      if (seq !== loadSeq.current) return
      setMine(own)
      setQueue(all ? all.filter((listing) => listing.status === 'pending') : null)
    } catch {
      if (seq === loadSeq.current) setLoadError('Could not load your listings. Try again.')
    }
  }, [isAdmin])

  useEffect(() => {
    void load()
  }, [load, refreshKey])

  async function afterWrite(id: string, response: Response, okText: string, fallback: string) {
    if (response.ok) {
      setMessage({ id, text: okText, tone: 'ok' })
      // The parent bumps refreshKey, which reloads these lists too.
      onChanged()
    } else {
      setMessage({ id, text: await errorText(response, fallback), tone: 'error' })
      await load()
    }
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>, listing: MarketplaceListing) {
    event.preventDefault()
    if (!draft) return
    setBusyId(listing.id)
    try {
      const response = await fetch(`/api/marketplace/${encodeURIComponent(listing.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...draft, revision: listing.revision }),
      })
      // On a conflict the draft holds old values, so saving it again would
      // overwrite the newer version. Close it and make the seller reopen.
      if (response.ok || response.status === 409) {
        setEditingId(null)
        setDraft(null)
      }
      if (response.status === 409) {
        setMessage({ id: listing.id, text: EDIT_CONFLICT_MESSAGE, tone: 'error' })
        await load()
        return
      }
      const updated = response.ok
        ? ((await response.clone().json()) as { listing?: MarketplaceListing }).listing
        : undefined
      await afterWrite(
        listing.id,
        response,
        updated?.status === 'pending'
          ? 'Saved. It goes back to review before it is live.'
          : 'Saved.',
        'Could not save the listing.'
      )
    } catch {
      setMessage({ id: listing.id, text: 'Could not save the listing.', tone: 'error' })
    } finally {
      setBusyId(null)
    }
  }

  async function deleteListing(listing: MarketplaceListing) {
    setBusyId(listing.id)
    setConfirmDeleteId(null)
    try {
      const response = await fetch(
        `/api/marketplace/${encodeURIComponent(listing.id)}?revision=${listing.revision ?? 1}`,
        { method: 'DELETE' }
      )
      await afterWrite(listing.id, response, 'Deleted.', 'Could not delete the listing.')
    } catch {
      setMessage({ id: listing.id, text: 'Could not delete the listing.', tone: 'error' })
    } finally {
      setBusyId(null)
    }
  }

  async function moderate(listing: MarketplaceListing, status: 'approved' | 'hidden') {
    setBusyId(listing.id)
    try {
      const response = await fetch(`/api/marketplace/${encodeURIComponent(listing.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        // The revision ties the decision to the version shown here.
        body: JSON.stringify({ status, revision: listing.revision }),
      })
      await afterWrite(
        listing.id,
        response,
        status === 'approved' ? 'Approved.' : 'Hidden.',
        'Could not update the listing.'
      )
    } catch {
      setMessage({ id: listing.id, text: 'Could not update the listing.', tone: 'error' })
    } finally {
      setBusyId(null)
    }
  }

  function renderMessage(id: string) {
    if (message?.id !== id) return null
    return (
      <p
        role="status"
        className={`mt-2 text-[11px] ${message.tone === 'error' ? 'text-red-400' : 'text-aurora'}`}
      >
        {message.text}
      </p>
    )
  }

  function renderEditForm(listing: MarketplaceListing) {
    if (!draft) return null
    const set = <K extends keyof EditDraft>(key: K, value: EditDraft[K]) =>
      setDraft((prev) => (prev ? { ...prev, [key]: value } : prev))
    return (
      <form onSubmit={(event) => saveEdit(event, listing)} className="mt-3 grid gap-3">
        <label className="block text-[11px] text-starlight/60">
          Title
          <input
            value={draft.title}
            onChange={(e) => set('title', e.target.value)}
            minLength={4}
            maxLength={MARKETPLACE_MAX_LENGTHS.title}
            required
            className={inputClass}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-[11px] text-starlight/60">
            Tag
            <input
              value={draft.tag}
              onChange={(e) => set('tag', e.target.value)}
              minLength={3}
              maxLength={MARKETPLACE_MAX_LENGTHS.tag}
              required
              className={inputClass}
            />
          </label>
          <label className="block text-[11px] text-starlight/60">
            Price (USD)
            <input
              type="number"
              min={1}
              value={draft.priceUsd}
              onChange={(e) => set('priceUsd', Number(e.target.value))}
              required
              className={inputClass}
            />
          </label>
          <label className="block text-[11px] text-starlight/60">
            Category
            <select
              value={draft.category}
              onChange={(e) => set('category', e.target.value as MarketplaceCategory)}
              className={inputClass}
            >
              {MARKETPLACE_CATEGORIES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-[11px] text-starlight/60">
            Condition
            <select
              value={draft.condition}
              onChange={(e) => set('condition', e.target.value as MarketplaceCondition)}
              className={inputClass}
            >
              {MARKETPLACE_CONDITIONS.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block text-[11px] text-starlight/60">
          City
          <input
            value={draft.city}
            onChange={(e) => set('city', e.target.value)}
            maxLength={MARKETPLACE_MAX_LENGTHS.city}
            required
            className={inputClass}
          />
        </label>
        <label className="block text-[11px] text-starlight/60">
          Description
          <textarea
            value={draft.description}
            onChange={(e) => set('description', e.target.value)}
            rows={3}
            className={inputClass}
          />
        </label>
        <label className="flex items-center gap-2 text-[11px] text-starlight/60">
          <input
            type="checkbox"
            checked={draft.shipping}
            onChange={(e) => set('shipping', e.target.checked)}
          />
          Ships
        </label>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={busyId === listing.id}
            className="rounded-xl bg-aurora/20 px-3 py-1.5 text-[11px] text-aurora hover:bg-aurora/30 disabled:opacity-50"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingId(null)
              setDraft(null)
            }}
            className="rounded-xl border border-white/10 px-3 py-1.5 text-[11px] text-starlight/70 hover:bg-white/5"
          >
            Cancel
          </button>
        </div>
      </form>
    )
  }

  return (
    <div className="grid gap-4">
      <section className="glass rounded-2xl p-4" aria-labelledby="your-listings-heading">
        <h3
          id="your-listings-heading"
          className="text-xs uppercase tracking-[0.3em] text-starlight/50 mb-3"
        >
          Your listings
        </h3>
        {loadError && <p className="text-[11px] text-red-400">{loadError}</p>}
        {mine === null && !loadError && <p className="text-[11px] text-starlight/50">Loading…</p>}
        {mine?.length === 0 && (
          <p className="text-[11px] text-starlight/50">You have no listings yet.</p>
        )}
        <ul className="grid gap-3">
          {mine?.map((listing) => (
            <li key={listing.id} className="rounded-xl border border-white/10 p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-xs text-starlight">{listing.title}</div>
                  <div className="text-[11px] text-starlight/50">
                    ${listing.priceUsd} · {STATUS_LABEL[listing.status]}
                  </div>
                </div>
                {editingId !== listing.id && (
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(listing.id)
                        setDraft(toDraft(listing))
                        setConfirmDeleteId(null)
                        setMessage(null)
                      }}
                      // A save in flight closes the editor when it returns.
                      disabled={busyId !== null}
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-starlight/70 hover:bg-white/5 disabled:opacity-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(listing.id)}
                      disabled={busyId !== null}
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
              {confirmDeleteId === listing.id && (
                <div className="mt-2 flex items-center gap-2 text-[11px] text-starlight/70">
                  Delete this listing for good?
                  <button
                    type="button"
                    onClick={() => deleteListing(listing)}
                    disabled={busyId === listing.id}
                    className="rounded-lg bg-red-500/20 px-2.5 py-1 text-red-300 hover:bg-red-500/30 disabled:opacity-50"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="rounded-lg px-2.5 py-1 text-starlight/60 hover:bg-white/5"
                  >
                    Keep
                  </button>
                </div>
              )}
              {editingId === listing.id && renderEditForm(listing)}
              {renderMessage(listing.id)}
            </li>
          ))}
        </ul>
      </section>

      {isAdmin && (
        <section className="glass rounded-2xl p-4" aria-labelledby="review-queue-heading">
          <h3
            id="review-queue-heading"
            className="text-xs uppercase tracking-[0.3em] text-starlight/50 mb-3"
          >
            Review queue
          </h3>
          {queue?.length === 0 && (
            <p className="text-[11px] text-starlight/50">Nothing waiting for review.</p>
          )}
          <ul className="grid gap-3">
            {queue?.map((listing) => (
              <li key={listing.id} className="rounded-xl border border-white/10 p-3">
                <div className="flex gap-3">
                  {listing.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={listing.imageUrl}
                      alt=""
                      className="h-14 w-14 shrink-0 rounded-lg object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs text-starlight">{listing.title}</div>
                    {/* Every field buyers will see, so nothing is approved unread. */}
                    <div className="text-[11px] text-starlight/70">{listing.tag}</div>
                    <div className="text-[11px] text-starlight/50">
                      ${listing.priceUsd} · {listing.category} · {listing.condition} · {listing.city}
                    </div>
                    {listing.description && (
                      <p className="mt-1 text-[11px] text-starlight/70">{listing.description}</p>
                    )}
                  </div>
                </div>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => moderate(listing, 'approved')}
                    disabled={busyId === listing.id}
                    className="rounded-lg bg-aurora/20 px-2.5 py-1 text-[11px] text-aurora hover:bg-aurora/30 disabled:opacity-50"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => moderate(listing, 'hidden')}
                    disabled={busyId === listing.id}
                    className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-starlight/70 hover:bg-white/5 disabled:opacity-50"
                  >
                    Hide
                  </button>
                </div>
                {renderMessage(listing.id)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
