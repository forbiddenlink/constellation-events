'use client'

import { useEffect, useState } from 'react'
import AccountAccess from '@/components/AccountAccess'
import useGeolocation from '@/hooks/useGeolocation'
import { useSession } from '@/lib/auth-client'

type Choices = { aurora: boolean; iss: boolean }
type Status = { kind: 'idle' | 'saving' | 'saved' } | { kind: 'error'; message: string }

export default function SkyAlertsPanel() {
  const { data: session, isPending } = useSession()
  const userId = session?.user?.id ?? null

  return (
    <section aria-labelledby="alerts-h" className="plan-alerts">
      <h2 id="alerts-h" className="plan-h2">
        Sky alerts
      </h2>
      <p className="plan-sub">
        An email when the aurora forecast is strong or the ISS is about to pass over your place.
      </p>

      {isPending ? null : !userId ? (
        <div className="mt-3">
          <AccountAccess fallbackName="stargazer" />
        </div>
      ) : (
        // Keyed by account, so a different sign-in never inherits the last one's choices.
        <AlertSettings key={userId} />
      )}
    </section>
  )
}

function AlertSettings() {
  const geo = useGeolocation()
  const [load, setLoad] = useState<'loading' | 'ready' | 'error'>('loading')
  const [choices, setChoices] = useState<Choices>({ aurora: false, iss: false })
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const response = await fetch('/api/alerts')
        if (!response.ok) throw new Error(`GET /api/alerts ${response.status}`)
        const body = await response.json()
        if (cancelled) return
        setChoices({ aurora: Boolean(body?.alerts?.aurora), iss: Boolean(body?.alerts?.iss) })
        setLoad('ready')
      } catch {
        if (!cancelled) setLoad('error')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const hasPlace = geo.status === 'ready' && geo.lat !== null && geo.lng !== null
  const saving = status.kind === 'saving'

  async function save() {
    if (!hasPlace) return
    setStatus({ kind: 'saving' })
    try {
      const response = await fetch('/api/alerts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: geo.lat, lng: geo.lng, ...choices }),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => null)
        setStatus({ kind: 'error', message: body?.error ?? 'Could not save alerts. Try again.' })
        return
      }
      setStatus({ kind: 'saved' })
    } catch {
      setStatus({ kind: 'error', message: 'Could not save alerts. Try again.' })
    }
  }

  function toggle(key: keyof Choices) {
    setChoices((current) => ({ ...current, [key]: !current[key] }))
    setStatus({ kind: 'idle' })
  }

  if (load === 'loading') return null
  if (load === 'error') {
    return (
      <p className="plan-sub mt-3" role="alert">
        Could not load your alerts. Reload the page to try again.
      </p>
    )
  }

  return (
    <div className="mt-3 space-y-2">
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={choices.aurora}
          disabled={saving}
          onChange={() => toggle('aurora')}
        />
        Aurora likely tonight
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={choices.iss}
          disabled={saving}
          onChange={() => toggle('iss')}
        />
        ISS pass in the next hour
      </label>
      <div className="flex items-center gap-3 pt-1">
        <button
          type="button"
          className="link-ink disabled:opacity-50"
          onClick={save}
          disabled={!hasPlace || saving}
        >
          {saving ? 'Saving...' : 'Save alerts'}
        </button>
        {!hasPlace ? (
          <span className="plan-sub">Set a place above first.</span>
        ) : status.kind === 'saved' ? (
          <span className="plan-sub" role="status">
            Saved.
          </span>
        ) : status.kind === 'error' ? (
          <span className="plan-sub" role="alert">
            {status.message}
          </span>
        ) : null}
      </div>
    </div>
  )
}
