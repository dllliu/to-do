import type { Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { LoginScreen } from './components/LoginScreen'
import { supabase } from './lib/supabase'

interface AuthValue {
  email: string | null
  signOut: (() => Promise<void>) | null
}

const AuthContext = createContext<AuthValue>({ email: null, signOut: null })

export const useAuth = () => useContext(AuthContext)

export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!supabase) {
    return <AuthContext.Provider value={{ email: null, signOut: null }}>{children}</AuthContext.Provider>
  }
  if (session === undefined) return <div className="h-full" aria-busy="true" />
  if (session === null) return <LoginScreen />

  const signOut = async () => {
    await supabase!.auth.signOut()
    queryClient.clear()
  }

  return (
    <AuthContext.Provider value={{ email: session.user.email ?? null, signOut }}>
      <div key={session.user.id} className="h-full">
        {children}
      </div>
    </AuthContext.Provider>
  )
}
