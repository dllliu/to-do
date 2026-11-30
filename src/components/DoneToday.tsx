import { useState } from 'react'
import { ACCENT, useBoard } from '../board'
import type { Section, Task } from '../lib/types'
import { Checkbox } from './TaskRow'
import { ChevronIcon, TrashIcon } from './icons'

const STORAGE_KEY = 'today.doneCollapsed'

function readCollapsed(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
  } catch {
    return {}
  }
}

export function DoneToday({ section, tasks }: { section: Section; tasks: Task[] }) {
  const { remove } = useBoard()
  const [collapsed, setCollapsed] = useState(() => readCollapsed()[section] ?? false)
  if (tasks.length === 0) return null

  const toggle = () => {
    const next = !collapsed
    setCollapsed(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readCollapsed(), [section]: next }))
  }

  return (
    <section aria-label="Done today" className="mt-5">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={!collapsed}
        className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs font-medium text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-900"
      >
        <ChevronIcon className={`size-3.5 transition-transform ${collapsed ? '' : 'rotate-90'}`} />
        <span className={`inline-block size-1.5 rounded-full ${ACCENT[section].bg}`} />
        {tasks.length} done today
      </button>
      {!collapsed && (
        <ul className="mt-1">
          {tasks.map((task) => (
            <li key={task.id} className="group animate-rise-in flex min-h-10 items-center gap-2.5 rounded-xl pr-2 pl-5">
              <Checkbox task={task} />
              <span className="min-w-0 flex-1 text-[15px] text-stone-400 line-through decoration-stone-300 dark:text-stone-500 dark:decoration-stone-600">
                {task.title}
              </span>
              <button
                type="button"
                aria-label="Delete"
                onClick={() => remove(task)}
                className="grid size-8 place-items-center rounded-lg text-stone-300 opacity-0 group-hover:opacity-100 hover:text-rose-500 focus-visible:opacity-100 dark:text-stone-600"
              >
                <TrashIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
