import { useState } from 'react'
import { ACCENT, useBoard } from '../board'
import { parseLines } from '../lib/parseTask'
import { SECTION_LABEL, SECTIONS, type ISODate, type Section } from '../lib/types'
import { DateChip } from './DateChip'
import { CloseIcon } from './icons'
import { Modal } from './Modal'

interface Item {
  key: number
  title: string
  due_date: ISODate | null
}

export function PasteImportDialog({ text, section: initialSection, onClose }: { text: string; section: Section; onClose: () => void }) {
  const { add, today } = useBoard()
  const [section, setSection] = useState(initialSection)
  const [items, setItems] = useState<Item[]>(() =>
    parseLines(text).map((p, key) => ({ key, title: p.title, due_date: p.due_date })),
  )

  const valid = items.filter((i) => i.title.trim())
  const patch = (key: number, next: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...next } : i)))

  const confirm = () => {
    if (!valid.length) return
    add(valid.map((i) => ({ title: i.title.trim(), due_date: i.due_date })), section)
    onClose()
  }

  return (
    <Modal
      title={`Add ${valid.length} task${valid.length === 1 ? '' : 's'}`}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div role="radiogroup" aria-label="Section" className="flex rounded-xl bg-stone-100 p-1 dark:bg-stone-800">
            {SECTIONS.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={section === s}
                onClick={() => setSection(s)}
                className={`flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-sm whitespace-nowrap transition ${
                  section === s ? 'bg-white font-medium shadow-sm dark:bg-stone-700' : 'text-stone-500'
                }`}
              >
                <span className={`size-1.5 rounded-full ${ACCENT[s].bg}`} />
                {SECTION_LABEL[s]}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={confirm}
            disabled={!valid.length}
            className="h-10 rounded-xl bg-stone-900 px-5 text-sm font-medium text-white transition hover:bg-stone-800 disabled:opacity-40 sm:ml-auto dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white"
          >
            Add {valid.length}
          </button>
        </div>
      }
    >
      <p className="mb-3 text-sm text-stone-500">One task per line. Dates we spotted are shown; remove any that are wrong.</p>
      <ul className="flex flex-col gap-1.5">
        {items.map((item) => (
          <li key={item.key} className="flex items-center gap-2 rounded-xl border border-stone-200 py-1 pr-1 pl-3 dark:border-stone-800">
            <input
              value={item.title}
              onChange={(e) => patch(item.key, { title: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) confirm()
              }}
              aria-label="Task title"
              className="min-w-0 flex-1 bg-transparent py-1.5 text-[15px] outline-none"
            />
            {item.due_date && <DateChip date={item.due_date} today={today} onClear={() => patch(item.key, { due_date: null })} />}
            <button
              type="button"
              aria-label="Skip this line"
              onClick={() => setItems((list) => list.filter((i) => i.key !== item.key))}
              className="grid size-8 shrink-0 place-items-center rounded-lg text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <CloseIcon />
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
