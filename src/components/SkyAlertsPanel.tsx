'use client'

import { useEffect, useState } from 'react'
import AccountAccess from '@/components/AccountAccess'
import useGeolocation from '@/hooks/useGeolocation'
import { useSession } from '@/lib/auth-client'

type Choices = { aurora: boolean; iss: boolean }
type Status = { kind: 'idle' | 'saving' | 'saved' } | { kind: 'error'; message: string }

export default function SkyAlertsPanel() {
  const { data: session, isPending } = useSession()
  const geo = useGeolocation()
  const signedIn = Boolean(session?.user)

  const [loaded, setLoaded] = useState(false)
  const [choices, setChoices] = useState<Choices>({ aurora: false, iss: false })
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  useEffect(() => {
    if (!signedIn) return
    let cancelled = false
    ;(async () => {
      try {
        const response = await fetch('/api/alerts')
        const body = response.ok ? await response.json() : null
        if (!cancelled && body?.alerts) {
          setChoices({ aurora: Boolean(body.alerts.aurora), iss: Boolean(body.alerts.iss) })
        }
      } catch {
        // Unsaved choices start off; saving reports any real failure.
      } finally {
        if (!cancelled) setLoaded(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [signedIn])

  const hasPlace = geo.status === 'ready' && geo.lat !== null && geo.lng !== null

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

  return (
    <section aria-labelledby="alerts-h">
      <h2 id="alerts-h" className="plan-h2">
        Sky alerts
      </h2>
      <p className="plan-sub">
        An email when the aurora forecast is strong or the ISS is about to pass over your place.
      </p>

      {isPending ? null : !signedIn ? (
        <div className="mt-3">
          <AccountAccess fallbackName="stargazer" />
        </div>
      ) : !loaded ? null : (
        <div className="mt-3 space-y-2">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={choices.aurora} onChange={() => toggle('aurora')} />
            Aurora likely tonight
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={choices.iss} onChange={() => toggle('iss')} />
            ISS pass in the next hour
          </label>
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              className="link-ink disabled:opacity-50"
              onClick={save}
              disabled={!hasPlace || status.kind === 'saving'}
            >
              {status.kind === 'saving' ? 'Saving...' : 'Save alerts'}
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
      )}
    </section>
  )
}
