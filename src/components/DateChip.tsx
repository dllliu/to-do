import { describeDue, type DueTone } from '../lib/dates'
import type { ISODate } from '../lib/types'
import { CalendarIcon, CloseIcon } from './icons'

const TONE: Record<DueTone, string> = {
  today: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200',
  soon: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300',
  later: 'bg-stone-100 text-stone-500 dark:bg-stone-800/70 dark:text-stone-400',
  past: 'bg-transparent text-stone-400 ring-1 ring-stone-200 ring-inset dark:text-stone-500 dark:ring-stone-700',
}

export function DateChip({ date, today, onClear }: { date: ISODate; today: ISODate; onClear?: () => void }) {
  const { label, tone, title } = describeDue(date, today)
  return (
    <span
      title={title}
      className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap ${TONE[tone]}`}
    >
      <CalendarIcon className="size-3" />
      {label}
      {onClear && (
        <button
          type="button"
          aria-label="Remove date"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClear}
          className="-mr-1 ml-0.5 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
        >
          <CloseIcon className="size-3" />
        </button>
      )}
    </span>
  )
}
