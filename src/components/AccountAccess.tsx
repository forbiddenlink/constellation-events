'use client'

import { useState, type FormEvent } from 'react'
import { signIn, signOut, signUp, useSession } from '@/lib/auth-client'

type AccountAccessProps = {
  /** Called after a successful sign-in, so the parent can reload user data. */
  onSignedIn?: () => void
  /** Fallback name shown when the signed-in user has no email or name. */
  fallbackName?: string
}

/** Sign-in / create-account form, or the signed-in row with a sign-out button. */
export default function AccountAccess({ onSignedIn, fallbackName = 'you' }: AccountAccessProps) {
  const session = useSession()
  const isSignedIn = Boolean(session.data?.user)
  const [authMode, setAuthMode] = useState<'signIn' | 'signUp'>('signIn')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authName, setAuthName] = useState('')
  const [authStatus, setAuthStatus] = useState<'idle' | 'pending' | 'error' | 'verify'>('idle')
  const [authError, setAuthError] = useState('')

  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAuthStatus('pending')
    setAuthError('')

    const { data, error } =
      authMode === 'signIn'
        ? await signIn.email({ email: authEmail, password: authPassword })
        : await signUp.email({ email: authEmail, password: authPassword, name: authName })

    if (error) {
      setAuthStatus('error')
      // Sign-in with an unconfirmed address re-sends the confirmation email.
      setAuthError(
        error.code === 'EMAIL_NOT_VERIFIED'
          ? 'Confirm your email first. We sent you a new confirmation link.'
          : (error.message ?? 'Could not authenticate. Try again.')
      )
      return
    }

    // Sign-up returns no session token while the address is unconfirmed.
    if (authMode === 'signUp' && data && !('token' in data && data.token)) {
      setAuthStatus('verify')
      setAuthPassword('')
      return
    }

    setAuthStatus('idle')
    setAuthPassword('')
    onSignedIn?.()
  }

  if (isSignedIn) {
    return (
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-starlight/70">
          Signed in as {session.data?.user?.email ?? session.data?.user?.name ?? fallbackName}
        </span>
        <button
          type="button"
          onClick={() => signOut()}
          className="rounded-xl border border-white/10 px-3 py-1.5 text-[11px] text-starlight/70 hover:bg-white/5"
        >
          Sign out
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleAuthSubmit} className="grid gap-3">
      <div className="flex gap-2 text-[11px]">
        <button
          type="button"
          onClick={() => setAuthMode('signIn')}
          className={`rounded-lg px-2.5 py-1 ${authMode === 'signIn' ? 'bg-aurora/20 text-aurora' : 'text-starlight/50'}`}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => setAuthMode('signUp')}
          className={`rounded-lg px-2.5 py-1 ${authMode === 'signUp' ? 'bg-aurora/20 text-aurora' : 'text-starlight/50'}`}
        >
          Create account
        </button>
      </div>
      {authMode === 'signUp' && (
        <label className="block text-[11px] text-starlight/60">
          Name
          <input
            type="text"
            value={authName}
            onChange={(e) => setAuthName(e.target.value)}
            placeholder="Name"
            required
            className="mt-1 w-full rounded-xl bg-white/5 border border-white/10 p-2.5 text-xs text-starlight placeholder:text-starlight/50 focus:outline-none focus:ring-1 focus:ring-aurora"
          />
        </label>
      )}
      <label className="block text-[11px] text-starlight/60">
        Email
        <input
          type="email"
          value={authEmail}
          onChange={(e) => setAuthEmail(e.target.value)}
          placeholder="Email"
          required
          className="mt-1 w-full rounded-xl bg-white/5 border border-white/10 p-2.5 text-xs text-starlight placeholder:text-starlight/50 focus:outline-none focus:ring-1 focus:ring-aurora"
        />
      </label>
      <label className="block text-[11px] text-starlight/60">
        Password
        <input
          type="password"
          value={authPassword}
          onChange={(e) => setAuthPassword(e.target.value)}
          placeholder="Password"
          required
          minLength={8}
          className="mt-1 w-full rounded-xl bg-white/5 border border-white/10 p-2.5 text-xs text-starlight placeholder:text-starlight/50 focus:outline-none focus:ring-1 focus:ring-aurora"
        />
      </label>
      <button
        type="submit"
        disabled={authStatus === 'pending'}
        className="rounded-xl bg-aurora/20 px-3 py-2 text-xs text-aurora hover:bg-aurora/30 disabled:opacity-50"
      >
        {authMode === 'signIn' ? 'Sign in' : 'Create account'}
      </button>
      {authStatus === 'error' && (
        <p role="alert" className="text-[11px] text-red-400">
          {authError}
        </p>
      )}
      {authStatus === 'verify' && (
        <p role="status" className="text-[11px] text-aurora">
          Check your inbox to confirm your email, then sign in.
        </p>
      )}
      {authMode === 'signIn' && (
        <a
          href="/reset-password"
          className="block text-[11px] text-starlight/60 underline hover:text-aurora"
        >
          Forgot password?
        </a>
      )}
    </form>
  )
}
