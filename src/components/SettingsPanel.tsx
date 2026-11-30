import { useState } from 'react'
import { useAuth } from '../auth'
import { useBoard } from '../board'
import { isLocalMode } from '../lib/repo'
import { useUpdateProfile } from '../lib/tasks'
import { Modal } from './Modal'

const SHORTCUTS: [string, string][] = [
  ['n', 'New task in current section'],
  ['1 2 3', 'Switch section'],
  ['↑ ↓ / j k', 'Move between tasks'],
  ['x', 'Complete'],
  ['e / Enter', 'Edit'],
  ['o', 'Notes, date, move'],
  ['⌫', 'Delete'],
  ['z', 'Undo'],
]

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const { staleAfterDays, timeZone } = useBoard()
  const { email, signOut } = useAuth()
  const updateProfile = useUpdateProfile()
  const [days, setDays] = useState(String(staleAfterDays))

  const saveDays = (raw: string) => {
    const n = Math.round(Number(raw))
    if (Number.isFinite(n) && n >= 1 && n <= 365 && n !== staleAfterDays) updateProfile.mutate({ stale_after_days: n })
    else setDays(String(staleAfterDays))
  }

  return (
    <Modal title="Settings" onClose={onClose}>
      <div className="flex flex-col gap-6 text-sm">
        <label className="flex items-center justify-between gap-4">
          <span>
            <span className="block font-medium">Ask about stale Daily tasks after</span>
            <span className="text-stone-500">Shows “Still want this?” on tasks carried this many days.</span>
          </span>
          <span className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={365}
              inputMode="numeric"
              value={days}
              onChange={(e) => setDays(e.target.value)}
              onBlur={(e) => saveDays(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && saveDays(e.currentTarget.value)}
              className="h-9 w-16 rounded-lg border border-stone-200 bg-white px-2 text-center dark:border-stone-700 dark:bg-stone-800"
            />
            days
          </span>
        </label>

        <div>
          <span className="block font-medium">Timezone</span>
          <span className="text-stone-500">{timeZone} · tasks carry over at local midnight.</span>
        </div>

        <div className="hidden md:block">
          <span className="mb-2 block font-medium">Keyboard shortcuts</span>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-stone-500">
            {SHORTCUTS.map(([key, label]) => (
              <div key={key} className="contents">
                <dt>
                  <kbd className="rounded border border-stone-200 bg-stone-50 px-1.5 py-0.5 font-mono text-xs text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                    {key}
                  </kbd>
                </dt>
                <dd>{label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex items-center justify-between border-t border-stone-100 pt-4 dark:border-stone-800">
          {isLocalMode ? (
            <span className="text-stone-500">Local mode: tasks are saved on this device only.</span>
          ) : (
            <>
              <span className="truncate text-stone-500">{email}</span>
              <button
                type="button"
                onClick={signOut ?? undefined}
                className="h-9 rounded-lg px-3 font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                Sign out
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
