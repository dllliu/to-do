import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

const input =
  'h-12 w-full rounded-xl border border-stone-200 bg-white px-4 text-[16px] shadow-sm outline-none placeholder:text-stone-400 focus:border-stone-400 dark:border-stone-800 dark:bg-stone-900 dark:focus:border-stone-600'
const primary =
  'h-12 w-full rounded-xl bg-stone-900 text-sm font-medium text-white shadow-sm transition hover:bg-stone-800 disabled:opacity-60 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white'

export function LoginScreen() {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sendLink = async (e?: FormEvent<HTMLFormElement>) => {
    e?.preventDefault()
    const field = e?.currentTarget.elements.namedItem('email') as HTMLInputElement | null
    const address = (sentTo ?? field?.value ?? email).trim()
    if (!address) return
    setPending(true)
    setError(null)
    const { error } = await supabase!.auth.signInWithOtp({
      email: address,
      options: { emailRedirectTo: window.location.origin },
    })
    setPending(false)
    if (error) setError(error.message)
    else setSentTo(address)
  }

  const verifyCode = async (e: FormEvent) => {
    e.preventDefault()
    const token = code.replace(/\D/g, '')
    if (!sentTo || token.length < 6) return
    setPending(true)
    setError(null)
    const { error } = await supabase!.auth.verifyOtp({ email: sentTo, token, type: 'email' })
    setPending(false)
    if (error) setError(error.message)
  }

  return (
    <main className="flex h-full flex-col items-center justify-center px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="w-full max-w-xs text-center">
        <img src="/favicon.svg" alt="" className="mx-auto mb-6 size-14 rounded-2xl shadow-sm" />
        <h1 className="text-2xl font-semibold tracking-tight">Today</h1>
        <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
          Daily, long-term and reminders. Unfinished tasks carry over at midnight.
        </p>

        {sentTo === null ? (
          <form onSubmit={sendLink} className="mt-8 flex flex-col gap-3">
            <input
              name="email"
              type="email"
              required
              autoFocus
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              aria-label="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={input}
            />
            <button type="submit" disabled={pending} className={primary}>
              {pending ? 'Sending…' : 'Email me a sign-in link'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                // Read the field directly: iOS autofill can fill it without a change event.
                const field = e.currentTarget.form?.elements.namedItem('email') as HTMLInputElement | null
                const address = (field?.value ?? email).trim()
                if (!address || !field?.checkValidity()) {
                  field?.reportValidity()
                  field?.focus()
                  return
                }
                setEmail(address)
                setSentTo(address)
                setError(null)
              }}
              className="text-sm text-stone-500 hover:text-stone-800 dark:hover:text-stone-200"
            >
              I already have a code
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode} className="mt-8 flex flex-col gap-3">
            <p className="text-sm text-stone-600 dark:text-stone-300">
              Check <span className="font-medium">{sentTo}</span>. Open the link, or type the code from the email here.
            </p>
            <input
              autoFocus
              autoComplete="one-time-code"
              inputMode="numeric"
              placeholder="Code"
              aria-label="Sign-in code"
              maxLength={10}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={`${input} text-center tracking-[0.3em]`}
            />
            <button type="submit" disabled={pending || code.replace(/\D/g, '').length < 6} className={primary}>
              {pending ? 'Signing in…' : 'Sign in'}
            </button>
            <div className="flex justify-center gap-4 text-sm text-stone-500">
              <button type="button" disabled={pending} onClick={() => sendLink()} className="hover:text-stone-800 dark:hover:text-stone-200">
                Resend
              </button>
              <button
                type="button"
                onClick={() => {
                  setSentTo(null)
                  setCode('')
                  setError(null)
                }}
                className="hover:text-stone-800 dark:hover:text-stone-200"
              >
                Use another email
              </button>
            </div>
          </form>
        )}

        {error && <p className="mt-4 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
        <p className="mt-8 text-xs text-stone-400">No passwords. We email you a link and a one-time code.</p>
      </div>
    </main>
  )
}
