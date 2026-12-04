import { useDndContext } from '@dnd-kit/core'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { ACCENT, useBoard } from '../board'
import { carriedFromLabel } from '../lib/dates'
import { isStale } from '../lib/rollover'
import type { Task } from '../lib/types'
import { AutoTextarea } from './AutoTextarea'
import { DateChip } from './DateChip'
import { CheckIcon, GripIcon, MoreIcon, TrashIcon } from './icons'
import { StaleCard } from './StaleCard'

const SWIPE_DELETE_PX = 96
const LONG_PRESS_MS = 450

function focusSibling(from: HTMLElement, delta: number): HTMLElement | undefined {
  const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-task-row]'))
  const next = rows[rows.indexOf(from) + delta]
  next?.focus()
  return next
}

export function Checkbox({ task }: { task: Task }) {
  const { toggleComplete } = useBoard()
  const done = task.completed_at !== null
  const accent = ACCENT[task.section]
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={done ? `Mark "${task.title}" not done` : `Complete "${task.title}"`}
      onClick={() => toggleComplete(task)}
      className="-m-2 grid size-10 shrink-0 place-items-center rounded-full"
    >
      <span
        className={`grid size-[22px] place-items-center rounded-full border-2 transition-colors ${
          done
            ? `${accent.bg} animate-check-pop border-transparent text-white`
            : 'border-stone-300 text-transparent hover:border-stone-400 dark:border-stone-600 dark:hover:border-stone-500'
        }`}
      >
        <CheckIcon className="size-3.5" />
      </span>
    </button>
  )
}

function closeRow(from: HTMLElement, setExpandedId: (id: string | null) => void) {
  const row = from.closest<HTMLElement>('[data-task-row]')
  setExpandedId(null)
  row?.focus({ preventScroll: true })
}

function TitleEditor({ task, onDone }: { task: Task; onDone: () => void }) {
  const { update, remove, setExpandedId } = useBoard()
  const [value, setValue] = useState(task.title)
  const save = () => {
    const title = value.trim()
    if (!title) remove(task)
    else if (title !== task.title) update(task.id, { title })
    onDone()
  }
  return (
    <AutoTextarea
      autoFocus
      value={value}
      aria-label="Task title"
      onChange={(e) => setValue(e.target.value.replace(/\r?\n/g, ' '))}
      onBlur={save}
      onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
          e.preventDefault()
          save()
          setExpandedId(null)
        }
        if (e.key === 'Escape') onDone()
        e.stopPropagation()
      }}
      className="-mx-1.5 my-0.5 min-w-0 flex-1 rounded-md bg-white px-1.5 py-0.5 text-[15px] leading-snug outline-none ring-2 ring-sky-400/60 dark:bg-stone-900"
    />
  )
}

function Details({ task }: { task: Task }) {
  const { update, remove, today, setExpandedId } = useBoard()
  const [notes, setNotes] = useState(task.notes ?? '')
  const savedNotes = useRef(task.notes)
  const notesRef = useRef(notes)
  useEffect(() => {
    notesRef.current = notes
  }, [notes])
  const saveNotes = () => {
    const next = notesRef.current.trim() || null
    if (next === savedNotes.current) return
    savedNotes.current = next
    update(task.id, { notes: next })
  }
  // Clicking outside unmounts this panel; save any in-progress notes.
  useEffect(
    () => () => {
      const next = notesRef.current.trim() || null
      if (next === savedNotes.current) return
      savedNotes.current = next
      update(task.id, { notes: next })
    },
    [task.id, update],
  )
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    e.stopPropagation()
    if (e.nativeEvent.isComposing) return
    if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') {
      e.preventDefault()
      saveNotes()
      closeRow(e.currentTarget, setExpandedId)
    }
  }

  return (
    <div className="animate-rise-in mt-2 mb-1 ml-9 flex flex-col gap-3 text-sm">
      <AutoTextarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={saveNotes}
        onKeyDown={onKeyDown}
        placeholder="Notes"
        rows={5}
        className="max-h-[60vh] w-full overflow-y-auto! rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-[15px] leading-relaxed outline-none placeholder:text-stone-400 focus:border-stone-300 dark:border-stone-800 dark:bg-stone-900 dark:focus:border-stone-700"
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-stone-500">
          Date
          <input
            type="date"
            value={task.due_date ?? ''}
            min={today.slice(0, 4) + '-01-01'}
            onChange={(e) => update(task.id, { due_date: e.target.value || null })}
            onKeyDown={onKeyDown}
            className="h-8 rounded-lg border border-stone-200 bg-white px-2 text-stone-800 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200"
          />
        </label>
        {task.due_date && (
          <button
            type="button"
            onClick={() => update(task.id, { due_date: null })}
            className="h-8 rounded-lg px-2 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            Clear
          </button>
        )}
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => remove(task)}
          className="ml-auto flex h-8 items-center gap-1.5 rounded-lg px-3 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
        >
          <TrashIcon className="size-3.5" />
          Delete
        </button>
      </div>
    </div>
  )
}

export function TaskRow({ task, containerId }: { task: Task; containerId: string }) {
  const {
    today,
    staleAfterDays,
    editingId,
    setEditingId,
    expandedId,
    setExpandedId,
    toggleComplete,
    remove,
    selectedIds,
    select,
  } = useBoard()
  const selected = selectedIds.has(task.id)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { containerId, task },
  })
  const { active } = useDndContext()
  const draggedAlong = selected && !isDragging && !!active && selectedIds.has(String(active.id))
  const editing = editingId === task.id
  const expanded = expandedId === task.id
  const stale = isStale(task, staleAfterDays)

  const [dx, setDx] = useState(0)
  const [swiping, setSwiping] = useState(false)
  const swipe = useRef<{ x: number; y: number; active: boolean } | null>(null)
  const pressTimer = useRef<number | undefined>(undefined)
  /** The current touch already selected the task, so its click must not act again. */
  const pressed = useRef(false)
  const pointerType = useRef('mouse')
  const rowRef = useRef<HTMLDivElement>(null)
  const wasEditing = useRef(false)

  useEffect(() => {
    // Return keyboard focus to the row after inline editing ends.
    if (wasEditing.current && !editing && document.activeElement === document.body) {
      rowRef.current?.focus({ preventScroll: true })
    }
    wasEditing.current = editing
  }, [editing])

  useEffect(() => () => window.clearTimeout(pressTimer.current), [])

  const cancelPress = () => {
    window.clearTimeout(pressTimer.current)
    pressTimer.current = undefined
  }

  const onPointerDown = (e: PointerEvent) => {
    pointerType.current = e.pointerType
    pressed.current = false
    if (e.pointerType !== 'touch' || editing) return
    swipe.current = { x: e.clientX, y: e.clientY, active: false }
    if (!(e.target as HTMLElement).closest('[aria-label="Drag to reorder"], input, textarea, select')) {
      // Touch has no shift key: holding a task selects it instead.
      pressTimer.current = window.setTimeout(() => {
        pressTimer.current = undefined
        pressed.current = true
        swipe.current = null
        setEditingId(null)
        select(task.id, 'toggle')
        navigator.vibrate?.(10)
      }, LONG_PRESS_MS)
    }
  }
  const onPointerMove = (e: PointerEvent) => {
    const s = swipe.current
    if (!s) return
    const ddx = e.clientX - s.x
    const ddy = e.clientY - s.y
    if (Math.abs(ddx) > 10 || Math.abs(ddy) > 10) cancelPress()
    if (!s.active) {
      if (Math.abs(ddy) > 10) swipe.current = null
      else if (ddx < -10 && Math.abs(ddx) > Math.abs(ddy)) {
        s.active = true
        setSwiping(true)
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      }
      return
    }
    setDx(Math.min(0, ddx))
  }
  const onPointerEnd = () => {
    cancelPress()
    const s = swipe.current
    swipe.current = null
    setSwiping(false)
    if (s?.active && dx <= -SWIPE_DELETE_PX) {
      setDx(-400)
      window.setTimeout(() => remove(task), 140)
    } else setDx(0)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.shiftKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      if (selectedIds.size === 0) select(task.id, 'anchor')
      const next = focusSibling(e.currentTarget, e.key === 'ArrowDown' ? 1 : -1)
      if (next?.dataset.taskId) select(next.dataset.taskId, 'range')
      return
    }
    // With a selection, x/space/delete act on all selected tasks (handled by the board).
    if (selectedIds.size > 0 && ['x', ' ', 'Backspace', 'Delete', 'Escape'].includes(e.key)) return
    switch (e.key) {
      case 'x':
      case ' ':
        e.preventDefault()
        toggleComplete(task)
        break
      case 'e':
      case 'Enter':
        e.preventDefault()
        setEditingId(task.id)
        break
      case 'Backspace':
      case 'Delete':
        e.preventDefault()
        focusSibling(e.currentTarget, 1)
        remove(task)
        break
      case 'ArrowDown':
      case 'j':
        e.preventDefault()
        focusSibling(e.currentTarget, 1)
        break
      case 'ArrowUp':
      case 'k':
        e.preventDefault()
        focusSibling(e.currentTarget, -1)
        break
      case 'o':
        e.preventDefault()
        setExpandedId(expanded ? null : task.id)
        break
    }
  }

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`relative ${isDragging ? 'z-10 opacity-40' : draggedAlong ? 'opacity-40' : ''}`}
    >
      <div
        aria-hidden="true"
        className={`absolute inset-y-0 right-0 flex items-center justify-end rounded-xl bg-rose-500 pr-5 text-white transition-opacity ${
          dx < 0 ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ width: Math.max(0, -dx) + 24 }}
      >
        <TrashIcon />
      </div>
      <div
        ref={rowRef}
        data-task-row
        data-task-id={task.id}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onMouseDown={(e) => {
          // Keep shift-click from selecting page text.
          if (e.shiftKey) e.preventDefault()
        }}
        onContextMenu={(e) => {
          if (pointerType.current === 'touch') e.preventDefault()
        }}
        onClickCapture={(e) => {
          if (pressed.current) {
            pressed.current = false
            e.preventDefault()
            e.stopPropagation()
            return
          }
          if ((e.target as HTMLElement).closest('[aria-label="Drag to reorder"]')) return
          const touchSelecting = pointerType.current === 'touch' && selectedIds.size > 0 && !editing
          if (e.shiftKey || e.metaKey || e.ctrlKey || touchSelecting) {
            e.preventDefault()
            e.stopPropagation()
            setEditingId(null)
            select(task.id, e.shiftKey ? 'range' : 'toggle')
            e.currentTarget.focus({ preventScroll: true })
          } else if (!editing) {
            select(task.id, 'anchor')
          }
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        style={{ transform: dx ? `translateX(${dx}px)` : undefined, touchAction: 'pan-y' }}
        className={`group @container relative rounded-xl py-1 pr-2 pl-5 outline-none focus-visible:ring-2 focus-visible:ring-sky-400/50 ${
          swiping ? '' : 'transition-transform duration-150'
        } ${
          selected
            ? 'bg-sky-50 ring-1 ring-sky-200 dark:bg-sky-950/40 dark:ring-sky-900'
            : expanded
            ? 'bg-white shadow-sm ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800'
            : 'bg-stone-50 dark:bg-stone-950 md:bg-transparent md:hover:bg-stone-100/80 md:dark:bg-transparent md:dark:hover:bg-stone-800/40'
        }`}
      >
        <button
          ref={setActivatorNodeRef}
          type="button"
          aria-label="Drag to reorder"
          {...attributes}
          {...listeners}
          className="absolute top-2 left-0.5 flex h-8 w-4 cursor-grab touch-none items-center justify-center text-stone-300 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 md:opacity-0 dark:text-stone-700 md:dark:text-stone-600"
        >
          <GripIcon className="size-4" />
        </button>
        <div className="flex min-h-10 items-center gap-2.5">
          <Checkbox task={task} />
          {editing ? (
            <TitleEditor task={task} onDone={() => setEditingId(null)} />
          ) : (
            // Narrow rows (three columns on small laptops/tablets) put the date under the title.
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1 py-1 [-webkit-touch-callout:none] max-md:select-none @[19rem]:flex-row @[19rem]:items-center @[19rem]:gap-1.5 @[19rem]:py-0">
              <button
                type="button"
                onClick={() => setEditingId(task.id)}
                className="w-full min-w-0 cursor-text text-left text-[15px] leading-snug [overflow-wrap:anywhere] @[19rem]:w-auto @[19rem]:flex-1 @[19rem]:py-1"
              >
                {task.title}
              </button>
              {task.due_date && <DateChip date={task.due_date} today={today} />}
            </div>
          )}
          {!editing && (
            <div className="flex shrink-0 items-center">
              <div
                className={`-mr-1 flex items-center transition-opacity focus-within:opacity-100 ${
                  expanded ? '' : 'md:opacity-0 md:group-hover:opacity-100'
                }`}
              >
                <button
                  type="button"
                  aria-label="More"
                  aria-expanded={expanded}
                  onClick={() => setExpandedId(expanded ? null : task.id)}
                  className="grid size-8 place-items-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-600 dark:hover:bg-stone-700 dark:hover:text-stone-300"
                >
                  <MoreIcon />
                </button>
                <button
                  type="button"
                  aria-label="Delete"
                  onClick={() => remove(task)}
                  className="hidden size-8 place-items-center rounded-lg text-stone-400 hover:bg-rose-50 hover:text-rose-600 md:@[19rem]:grid dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                >
                  <TrashIcon />
                </button>
              </div>
            </div>
          )}
        </div>
        {task.section === 'daily' && task.rollover_count > 0 && !editing && (
          <p className="-mt-1.5 mb-0.5 ml-9 text-xs text-stone-400">
            {carriedFromLabel(task.day, task.rollover_count, today)}
          </p>
        )}
        {stale && !expanded && <StaleCard task={task} />}
        {expanded && <Details task={task} />}
      </div>
    </li>
  )
}

/** Static copy of a row shown under the pointer while dragging. */
export function TaskRowPreview({ task, count = 1 }: { task: Task; count?: number }) {
  return (
    <div className="relative flex min-h-11 items-center gap-2.5 rounded-xl bg-white px-3 py-1.5 shadow-lg ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-700">
      <span className={`size-[22px] shrink-0 rounded-full border-2 border-stone-300 dark:border-stone-600`} />
      <span className="text-[15px]">{task.title}</span>
      {count > 1 && (
        <span className="absolute -top-2 -right-2 grid h-6 min-w-6 place-items-center rounded-full bg-sky-500 px-1.5 text-xs font-semibold text-white shadow">
          {count}
        </span>
      )}
    </div>
  )
}
