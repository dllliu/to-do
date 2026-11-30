import { useBoard } from '../board'
import type { Task } from '../lib/types'

export function StaleCard({ task }: { task: Task }) {
  const { keep, moveTo, remove } = useBoard()
  const button =
    'h-7 rounded-md px-2.5 text-xs font-medium transition hover:bg-stone-200/70 dark:hover:bg-stone-700/70'
  return (
    <div className="animate-rise-in mt-1.5 mb-1 ml-9 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg bg-stone-100 px-3 py-2 text-xs text-stone-600 dark:bg-stone-800/60 dark:text-stone-300">
      <span className="mr-auto">
        Carried {task.rollover_count} {task.rollover_count === 1 ? 'day' : 'days'}. <span className="font-medium">Still want this?</span>
      </span>
      <div className="flex gap-1">
        <button type="button" className={button} onClick={() => keep(task)}>
          Keep
        </button>
        <button type="button" className={button} onClick={() => moveTo(task, 'long_term')}>
          Move to Long-term
        </button>
        <button
          type="button"
          className={`${button} text-rose-600 hover:bg-rose-100 dark:text-rose-400 dark:hover:bg-rose-950/50`}
          onClick={() => remove(task)}
        >
          Delete
        </button>
      </div>
    </div>
  )
}
