import { useMemo, useState, type ClipboardEvent } from 'react'
import { ACCENT, useBoard } from '../board'
import { parseTaskInput } from '../lib/parseTask'
import { SECTION_LABEL, type Section } from '../lib/types'
import { AutoTextarea } from './AutoTextarea'
import { DateChip } from './DateChip'
import { PlusIcon } from './icons'

export function AddTask({ section }: { section: Section }) {
  const { add, openPaste, today } = useBoard()
  const [value, setValue] = useState('')
  const [ignoredPhrase, setIgnoredPhrase] = useState<string | null>(null)

  const parsed = useMemo(() => parseTaskInput(value), [value])
  const useDate = parsed.due_date !== null && parsed.matched !== ignoredPhrase

  const submit = () => {
    const text = value.trim()
    if (!text) return
    add([useDate ? { title: parsed.title, due_date: parsed.due_date } : { title: text, due_date: null }], section)
    setValue('')
    setIgnoredPhrase(null)
  }

  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const text = e.clipboardData.getData('text')
    const lines = text.split(/\r?\n/).filter((l) => l.trim())
    if (lines.length < 2) return
    e.preventDefault()
    openPaste(value.trim() ? `${value}\n${text}` : text, section)
    setValue('')
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      className="group/add relative"
    >
      <label className="flex min-h-12 items-start gap-2.5 rounded-xl border border-stone-200 bg-white px-3 shadow-sm transition focus-within:border-stone-300 focus-within:shadow dark:border-stone-800 dark:bg-stone-900 dark:focus-within:border-stone-700">
        <span className={`mt-[13px] grid size-[22px] shrink-0 place-items-center ${ACCENT[section].text}`}>
          <PlusIcon className="size-5" />
        </span>
        <AutoTextarea
          data-add-input={section}
          value={value}
          onChange={(e) => {
            setValue(e.target.value.replace(/\r?\n/g, ' '))
            if (ignoredPhrase && !e.target.value.includes(ignoredPhrase)) setIgnoredPhrase(null)
          }}
          onPaste={onPaste}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
            } else if (e.key === 'Escape') {
              setValue('')
              e.currentTarget.blur()
            }
          }}
          enterKeyHint="done"
          autoComplete="off"
          placeholder={`Add to ${SECTION_LABEL[section]}`}
          aria-label={`Add a task to ${SECTION_LABEL[section]}`}
          className="min-w-0 flex-1 bg-transparent py-3 text-[16px] leading-6 outline-none placeholder:text-stone-400 md:text-[15px]"
        />
        {useDate && (
          <span className="mt-3">
            <DateChip date={parsed.due_date!} today={today} onClear={() => setIgnoredPhrase(parsed.matched)} />
          </span>
        )}
      </label>
      <p className="mt-1.5 hidden px-1 text-[11px] text-stone-400 group-focus-within/add:block">
        Try “dentist next friday” or paste a list to add many at once.
      </p>
    </form>
  )
}
