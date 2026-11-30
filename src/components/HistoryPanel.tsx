import { useMemo } from 'react'
import { ACCENT, useBoard } from '../board'
import { diffDays, formatLong, localDate } from '../lib/dates'
import type { ISODate, Task } from '../lib/types'
import { Modal } from './Modal'

export function HistoryPanel({ tasks, onClose }: { tasks: Task[]; onClose: () => void }) {
  const { today, timeZone, update } = useBoard()

  const days = useMemo(() => {
    const byDay = new Map<ISODate, Task[]>()
    for (const t of tasks) {
      if (!t.completed_at) continue
      const day = localDate(new Date(t.completed_at), timeZone)
      if (day === today) continue
      byDay.set(day, [...(byDay.get(day) ?? []), t])
    }
    return [...byDay.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1))
  }, [tasks, today, timeZone])

  const restore = (task: Task) => update(task.id, { completed_at: null, day: today })

  return (
    <Modal title="History" onClose={onClose}>
      {days.length === 0 && <p className="py-8 text-center text-sm text-stone-400">Finished tasks from the last 30 days show up here.</p>}
      {days.map(([day, list]) => (
        <section key={day} className="mb-5">
          <h3 className="mb-1.5 flex items-baseline justify-between text-xs font-medium tracking-wide text-stone-400 uppercase">
            {diffDays(day, today) === 1 ? 'Yesterday' : formatLong(day)}
            <span className="font-normal normal-case tracking-normal">{list.length} done</span>
          </h3>
          <ul className="flex flex-col">
            {list.map((task) => (
              <li key={task.id} className="group flex min-h-10 items-center gap-3 rounded-lg px-1">
                <span className={`size-1.5 shrink-0 rounded-full ${ACCENT[task.section].bg}`} />
                <span className="min-w-0 flex-1 text-[15px] text-stone-500 dark:text-stone-400">{task.title}</span>
                <button
                  type="button"
                  onClick={() => restore(task)}
                  className="h-8 rounded-lg px-2.5 text-xs text-stone-500 hover:bg-stone-100 md:opacity-0 md:group-hover:opacity-100 dark:hover:bg-stone-800"
                >
                  Restore to today
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Modal>
  )
}
