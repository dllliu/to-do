import { createContext, useContext } from 'react'
import type { ISODate, Section, Task, TaskPatch } from './lib/types'

export interface BoardActions {
  add: (items: { title: string; due_date: ISODate | null }[], section: Section) => void
  update: (id: string, patch: TaskPatch) => void
  toggleComplete: (task: Task) => void
  remove: (task: Task) => void
  moveTo: (task: Task, section: Section) => void
  /** Stale prompt "Keep": restart the carry-over count. */
  keep: (task: Task) => void
  /**
   * `anchor` clears the selection and remembers the task as the start of the next range,
   * `range` selects from the anchor to this task (shift), `toggle` flips one task (cmd/ctrl).
   * Selections never span sections.
   */
  select: (id: string, mode: 'anchor' | 'range' | 'toggle') => void
  clearSelection: () => void
  completeSelected: () => void
  removeSelected: () => void
  moveSelected: (section: Section) => void
}

export interface BoardValue extends BoardActions {
  today: ISODate
  timeZone: string
  staleAfterDays: number
  editingId: string | null
  setEditingId: (id: string | null) => void
  expandedId: string | null
  setExpandedId: (id: string | null) => void
  openPaste: (text: string, section: Section) => void
  selectedIds: ReadonlySet<string>
}

export const BoardContext = createContext<BoardValue | null>(null)

export function useBoard(): BoardValue {
  const value = useContext(BoardContext)
  if (!value) throw new Error('useBoard outside BoardContext')
  return value
}

export const containerId = (section: Section, group: 'fresh' | 'carried') => `${section}:${group}`

export const ACCENT: Record<Section, { text: string; bg: string; border: string }> = {
  daily: { text: 'text-daily', bg: 'bg-daily', border: 'border-daily' },
  long_term: { text: 'text-long', bg: 'bg-long', border: 'border-long' },
  reminders: { text: 'text-remind', bg: 'bg-remind', border: 'border-remind' },
}
