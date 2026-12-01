import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { QueryClient } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App.tsx'
import { AuthGate } from './auth.tsx'
import { isLocalMode } from './lib/repo.ts'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 7 * 86_400_000,
      staleTime: 30_000,
      networkMode: isLocalMode ? 'always' : 'offlineFirst',
      retry: 2,
    },
    mutations: {
      networkMode: isLocalMode ? 'always' : 'online',
    },
  },
})

const persister = createSyncStoragePersister({ storage: window.localStorage, key: 'today.query-cache' })

// Installed iOS apps resume from memory instead of reloading, so check for a new version on every return.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update().catch(() => {})
    })
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 7 * 86_400_000 }}>
      <AuthGate>
        <App />
      </AuthGate>
    </PersistQueryClientProvider>
  </StrictMode>,
)
