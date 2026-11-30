export type Section = 'daily' | 'long_term' | 'reminders'

export const SECTIONS: Section[] = ['daily', 'long_term', 'reminders']

export const SECTION_LABEL: Record<Section, string> = {
  daily: 'Daily',
  long_term: 'Long-term',
  reminders: 'Reminders',
}

/** ISO calendar date, `YYYY-MM-DD`, always in the user's local timezone. */
export type ISODate = string

export interface Task {
  id: string
  title: string
  notes: string | null
  section: Section
  day: ISODate
  due_date: ISODate | null
  rollover_count: number
  position: number
  completed_at: string | null
  created_at: string
}

export type NewTask = Pick<Task, 'title' | 'section' | 'day'> &
  Partial<Pick<Task, 'id' | 'notes' | 'due_date' | 'position' | 'rollover_count' | 'completed_at' | 'created_at'>>

export type TaskPatch = Partial<Omit<Task, 'id' | 'created_at'>>

export interface Profile {
  timezone: string
  stale_after_days: number
}
