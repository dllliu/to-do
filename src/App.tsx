import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ACCENT, BoardContext, containerId, useBoard, type BoardValue } from './board'
import { HistoryPanel } from './components/HistoryPanel'
import { ArrowRightIcon, CheckIcon, CloseIcon, HistoryIcon, SettingsIcon, TrashIcon } from './components/icons'
import { PasteImportDialog } from './components/PasteImportDialog'
import { SettingsPanel } from './components/SettingsPanel'
import { Section } from './components/Section'
import { TaskRowPreview } from './components/TaskRow'
import { ToastProvider, useToast } from './components/Toast'
import { formatLong } from './lib/dates'
import { isLocalMode, newTask } from './lib/repo'
import { groupSection, positionsBetween, type SectionGroups } from './lib/rollover'
import { useProfile, useTaskActions, useTasks, useToday } from './lib/tasks'
import { SECTION_LABEL, SECTIONS, type Section as SectionId, type Task, type TaskPatch } from './lib/types'

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
}

function Board() {
  const { today, timeZone } = useToday()
  const profile = useProfile(timeZone)
  const tasksQuery = useTasks(today)
  const actions = useTaskActions(today)
  const toast = useToast()

  const [editingId, setEditingId] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [paste, setPaste] = useState<{ text: string; section: SectionId } | null>(null)
  const [panel, setPanel] = useState<'history' | 'settings' | null>(null)
  const [active, setActive] = useState<SectionId>('daily')
  const [dragging, setDragging] = useState<{ task: Task; group: Task[] } | null>(null)
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set())
  const anchor = useRef<string | null>(null)
  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data])
  const groups = useMemo(
    () => Object.fromEntries(SECTIONS.map((s) => [s, groupSection(tasks, s, today, timeZone)])) as Record<SectionId, SectionGroups>,
    [tasks, today, timeZone],
  )
  // Tasks that were completed or deleted elsewhere drop out of the selection.
  const selectedIds = useMemo(() => {
    const open = new Set(tasks.filter((t) => t.completed_at === null).map((t) => t.id))
    return new Set([...selection].filter((id) => open.has(id)))
  }, [selection, tasks])

  useEffect(() => {
    if (actions.error) toast.show({ message: 'Couldn’t save that change. Check your connection.' })
  }, [actions.error, toast])

  const endPosition = useCallback(
    (section: SectionId) => {
      const open = tasks.filter((t) => t.section === section && t.completed_at === null)
      return open.reduce((max, t) => Math.max(max, t.position), 0) + 1
    },
    [tasks],
  )

  /** Selected tasks in on-screen order (a selection never spans sections). */
  const selectedInOrder = useCallback((): Task[] => {
    const first = tasks.find((t) => selectedIds.has(t.id))
    if (!first) return []
    const { fresh, carried } = groups[first.section]
    return [...fresh, ...carried].filter((t) => selectedIds.has(t.id))
  }, [tasks, groups, selectedIds])

  const value: BoardValue = useMemo(() => {
    const remove = (task: Task) => {
      actions.remove(task.id)
      setExpandedId((id) => (id === task.id ? null : id))
      toast.show({ message: 'Deleted', undo: () => actions.insert([task]) })
    }
    const moveTo = (task: Task, section: SectionId) => {
      const before = { section: task.section, position: task.position, rollover_count: task.rollover_count }
      actions.update(task.id, { section, position: endPosition(section), rollover_count: 0 })
      setExpandedId(null)
      toast.show({ message: `Moved to ${SECTION_LABEL[section]}`, undo: () => actions.update(task.id, before) })
    }
    const sectionOrder = (section: SectionId) => [...groups[section].fresh, ...groups[section].carried].map((t) => t.id)
    const sectionOf = (id: string | null) => tasks.find((t) => t.id === id)?.section
    const select = (id: string, mode: 'anchor' | 'range' | 'toggle') => {
      const section = sectionOf(id)
      if (!section) return
      const sameSection = sectionOf(anchor.current) === section
      if (mode === 'anchor' || (mode === 'range' && !sameSection)) {
        anchor.current = id
        setSelection((prev) => (mode === 'range' ? new Set([id]) : prev.size ? new Set() : prev))
      } else if (mode === 'range') {
        const order = sectionOrder(section)
        const [from, to] = [order.indexOf(anchor.current!), order.indexOf(id)].sort((a, b) => a - b)
        setSelection(new Set(order.slice(from, to + 1)))
      } else {
        anchor.current = id
        setSelection((prev) => {
          const next = new Set([...prev].filter((s) => sectionOf(s) === section))
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        })
      }
    }
    const selectedTasks = () => tasks.filter((t) => selectedIds.has(t.id))
    const clearSelection = () => setSelection(new Set())
    const plural = (n: number) => (n === 1 ? 'task' : 'tasks')
    return {
      today,
      timeZone,
      staleAfterDays: profile.data?.stale_after_days ?? 7,
      editingId,
      setEditingId,
      expandedId,
      setExpandedId,
      openPaste: (text, section) => setPaste({ text, section }),
      add: (items, section) => {
        const start = endPosition(section)
        actions.insert(items.map((item, i) => newTask({ ...item, section, day: today, position: start + i })))
      },
      update: actions.update,
      toggleComplete: (task) =>
        actions.update(task.id, { completed_at: task.completed_at ? null : new Date().toISOString() }),
      remove,
      moveTo,
      keep: (task) => actions.update(task.id, { rollover_count: 0 }),
      selectedIds,
      select,
      clearSelection,
      completeSelected: () => {
        const picked = selectedTasks()
        const now = new Date().toISOString()
        for (const t of picked) actions.update(t.id, { completed_at: now })
        clearSelection()
        toast.show({
          message: `Completed ${picked.length} ${plural(picked.length)}`,
          undo: () => picked.forEach((t) => actions.update(t.id, { completed_at: null })),
        })
      },
      removeSelected: () => {
        const picked = selectedTasks()
        for (const t of picked) actions.remove(t.id)
        clearSelection()
        setExpandedId(null)
        toast.show({ message: `Deleted ${picked.length} ${plural(picked.length)}`, undo: () => actions.insert(picked) })
      },
      moveSelected: (section) => {
        const picked = selectedInOrder()
        const start = endPosition(section)
        picked.forEach((t, i) => actions.update(t.id, { section, position: start + i, rollover_count: 0 }))
        clearSelection()
        setExpandedId(null)
        toast.show({
          message: `Moved ${picked.length} ${plural(picked.length)} to ${SECTION_LABEL[section]}`,
          undo: () =>
            picked.forEach((t) =>
              actions.update(t.id, { section: t.section, position: t.position, rollover_count: t.rollover_count }),
            ),
        })
      },
    }
  }, [today, timeZone, profile.data, editingId, expandedId, actions, toast, endPosition, groups, tasks, selectedIds, selectedInOrder])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey || paste || panel) return
      if (e.key === 'Escape' && expandedId) {
        e.preventDefault()
        setExpandedId(null)
        return
      }
      if (selectedIds.size > 0) {
        const bulk: Record<string, () => void> = {
          Escape: value.clearSelection,
          x: value.completeSelected,
          ' ': value.completeSelected,
          Backspace: value.removeSelected,
          Delete: value.removeSelected,
        }
        if (bulk[e.key]) {
          e.preventDefault()
          bulk[e.key]()
          return
        }
      }
      if (e.key === 'n') {
        e.preventDefault()
        document.querySelector<HTMLElement>(`[data-add-input="${active}"]`)?.focus()
      } else if (e.key === '1' || e.key === '2' || e.key === '3') {
        const section = SECTIONS[Number(e.key) - 1]
        setActive(section)
        const first = document.querySelector<HTMLElement>(`#section-${section} [data-task-row]`)
        ;(first ?? document.querySelector<HTMLElement>(`[data-add-input="${section}"]`))?.focus()
      } else if (e.key === 'z') {
        if (toast.undo()) e.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (selectedIds.size === 0 && !expandedId) return
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement
      if (target.closest('[data-selection-bar], [role=dialog]')) return
      if (selectedIds.size > 0 && !e.shiftKey && !e.metaKey && !e.ctrlKey && !target.closest('[data-task-row]')) {
        setSelection(new Set())
      }
      if (expandedId) {
        const row = target.closest<HTMLElement>('[data-task-row]')
        if (row?.dataset.taskId !== expandedId) setExpandedId(null)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [selectedIds.size, expandedId])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const listFor = (container: string): Task[] => {
    const [section, group] = container.split(':') as [SectionId, 'fresh' | 'carried']
    return groups[section]?.[group] ?? []
  }

  const onDragStart = ({ active }: DragStartEvent) => {
    const task = active.data.current?.task as Task | undefined
    if (!task) return setDragging(null)
    // Grabbing a selected task carries the whole selection along.
    setDragging({ task, group: selectedIds.has(task.id) ? selectedInOrder() : [task] })
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const group = dragging?.group ?? []
    setDragging(null)
    const task = active.data.current?.task as Task | undefined
    if (!task || !over || over.id === active.id || group.length === 0) return

    let target: string
    let overIndex: number
    const source = active.data.current?.containerId as string
    if (String(over.id).startsWith('section:')) {
      const section = over.data.current?.section as SectionId
      if (section === task.section && source.endsWith(':fresh')) return
      target = containerId(section, 'fresh')
      overIndex = listFor(target).length
    } else if (over.data.current?.list) {
      target = over.data.current.list as string
      overIndex = listFor(target).length
    } else {
      target = over.data.current?.sortable?.containerId as string
      overIndex = over.data.current?.sortable?.index as number
    }
    // Only rollover makes a task carried over; dragging can't, so drops there land in the main list.
    if (target.endsWith(':carried') && group.some((t) => t.rollover_count === 0)) {
      target = target.replace(':carried', ':fresh')
      overIndex = listFor(target).length
    }

    const list = listFor(target)
    const reordered =
      source === target
        ? arrayMove(list, list.findIndex((t) => t.id === task.id), overIndex)
        : [...list.slice(0, overIndex), task, ...list.slice(overIndex)]
    // The group lands where the grabbed task was dropped, between the nearest tasks that aren't moving.
    const moving = new Set(group.map((t) => t.id))
    const at = reordered.findIndex((t) => t.id === task.id)
    const before = reordered.slice(0, at).findLast((t) => !moving.has(t.id))
    const after = reordered.slice(at + 1).find((t) => !moving.has(t.id))
    const positions = positionsBetween(before?.position, after?.position, group.length)
    const section = target.split(':')[0] as SectionId
    group.forEach((t, i) => {
      const patch: TaskPatch = { position: positions[i] }
      if (section !== t.section) patch.section = section
      if ((target.endsWith(':fresh') || section !== 'daily') && t.rollover_count > 0) patch.rollover_count = 0
      actions.update(t.id, patch)
    })
    if (group.length > 1) {
      setSelection(new Set())
      toast.show({
        message: `Moved ${group.length} tasks${section !== task.section ? ` to ${SECTION_LABEL[section]}` : ''}`,
        undo: () =>
          group.forEach((t) =>
            actions.update(t.id, { section: t.section, position: t.position, rollover_count: t.rollover_count }),
          ),
      })
    }
  }

  const doneToday = SECTIONS.reduce((n, s) => n + groups[s].done.length, 0)
  const open = SECTIONS.reduce((n, s) => n + groups[s].fresh.length + groups[s].carried.length, 0)

  return (
    <BoardContext.Provider value={value}>
      <div className="mx-auto flex min-h-full max-w-6xl md:h-full flex-col pt-[env(safe-area-inset-top)]">
        <header className="flex items-end justify-between gap-4 px-5 pt-5 pb-3 md:px-6 md:pt-8 md:pb-5">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{formatLong(today)}</h1>
            <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
              {tasksQuery.isPending ? (
                'Loading…'
              ) : (
                <>
                  {doneToday > 0 && <span className="text-stone-700 dark:text-stone-300">{doneToday} done today · </span>}
                  {open === 0 ? 'All clear' : `${open} to go`}
                  {isLocalMode && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">local</span>}
                </>
              )}
            </p>
          </div>
          <div className="flex shrink-0 gap-1">
            <button type="button" aria-label="History" onClick={() => setPanel('history')} className="grid size-10 place-items-center rounded-full text-stone-500 hover:bg-stone-200/60 dark:hover:bg-stone-800">
              <HistoryIcon className="size-5" />
            </button>
            <button type="button" aria-label="Settings" onClick={() => setPanel('settings')} className="grid size-10 place-items-center rounded-full text-stone-500 hover:bg-stone-200/60 dark:hover:bg-stone-800">
              <SettingsIcon className="size-5" />
            </button>
          </div>
        </header>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={() => setDragging(null)}
        >
          <main
            onFocusCapture={(e) => {
              const id = (e.target as HTMLElement).closest('section[id^="section-"]')?.id.replace('section-', '')
              if (id && id !== active) setActive(id as SectionId)
            }}
            className="flex flex-col gap-8 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] md:grid md:min-h-0 md:flex-1 md:grid-cols-3 md:gap-4 md:px-6 md:pb-6"
          >
            {SECTIONS.map((s) => (
              <Section key={s} section={s} groups={groups[s]} />
            ))}
          </main>
          <DragOverlay dropAnimation={null}>
            {dragging && <TaskRowPreview task={dragging.task} count={dragging.group.length} />}
          </DragOverlay>
        </DndContext>
      </div>

      {selectedIds.size > 0 && <SelectionBar section={selectedInOrder()[0]?.section} />}
      {paste && <PasteImportDialog text={paste.text} section={paste.section} onClose={() => setPaste(null)} />}
      {panel === 'history' && <HistoryPanel tasks={tasks} onClose={() => setPanel(null)} />}
      {panel === 'settings' && <SettingsPanel onClose={() => setPanel(null)} />}
    </BoardContext.Provider>
  )
}

function SelectionBar({ section }: { section: SectionId | undefined }) {
  const { selectedIds, completeSelected, moveSelected, removeSelected, clearSelection } = useBoard()
  const [moveMenu, setMoveMenu] = useState(false)
  return (
    <div
      data-selection-bar
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] md:pb-6"
    >
      <div className="animate-rise-in pointer-events-auto flex items-center gap-0.5 rounded-full bg-stone-900 py-1.5 pr-1.5 pl-4 text-sm sm:gap-1 sm:pl-5 text-stone-50 shadow-lg dark:bg-stone-100 dark:text-stone-900">
        <span className="mr-1 tabular-nums sm:mr-2">
          {selectedIds.size}
          <span className="max-[420px]:hidden"> selected</span>
        </span>
        <button type="button" onClick={completeSelected} className="flex h-8 items-center gap-1.5 rounded-full px-2.5 font-medium sm:px-3 hover:bg-white/10 dark:hover:bg-black/5">
          <CheckIcon className="size-3.5" />
          Complete
        </button>
        <div className="relative">
          <button
            type="button"
            aria-expanded={moveMenu}
            onClick={() => setMoveMenu((open) => !open)}
            className="flex h-8 items-center gap-1.5 rounded-full px-2.5 font-medium sm:px-3 hover:bg-white/10 dark:hover:bg-black/5"
          >
            <ArrowRightIcon className="size-3.5" />
            Move
          </button>
          {moveMenu && (
            <div className="animate-rise-in absolute bottom-full left-1/2 mb-2 flex -translate-x-1/2 flex-col rounded-xl bg-stone-900 p-1 shadow-lg dark:bg-stone-100">
              {SECTIONS.filter((s) => s !== section).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setMoveMenu(false)
                    moveSelected(s)
                  }}
                  className="flex h-9 items-center gap-2 rounded-lg px-3 text-left whitespace-nowrap hover:bg-white/10 dark:hover:bg-black/5"
                >
                  <span className={`size-2 rounded-full ${ACCENT[s].bg}`} />
                  {SECTION_LABEL[s]}
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="button" onClick={removeSelected} className="flex h-8 items-center gap-1.5 rounded-full px-2.5 font-medium sm:px-3 text-rose-300 hover:bg-white/10 dark:text-rose-600 dark:hover:bg-black/5">
          <TrashIcon className="size-3.5" />
          Delete
        </button>
        <button type="button" aria-label="Clear selection" onClick={clearSelection} className="grid size-8 place-items-center rounded-full text-stone-400 hover:bg-white/10 dark:text-stone-500 dark:hover:bg-black/5">
          <CloseIcon className="size-4" />
        </button>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <Board />
    </ToastProvider>
  )
}
