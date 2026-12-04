import { diffDays, localDate } from './dates'
import type { ISODate, Section, Task } from './types'

/** Client-side mirror of the `roll_over` SQL function, used by local mode and tests. */
export function rollOver(tasks: Task[], today: ISODate): { tasks: Task[]; moved: number } {
  let moved = 0
  const next = tasks.map((t) => {
    if (t.completed_at !== null || t.day >= today) return t
    moved++
    const carried = t.section === 'daily' ? t.rollover_count + diffDays(t.day, today) : 0
    return { ...t, rollover_count: carried, day: today }
  })
  return { tasks: next, moved }
}

export function isStale(task: Task, staleAfterDays: number): boolean {
  return task.section === 'daily' && task.completed_at === null && task.rollover_count >= staleAfterDays
}

export function isDoneOn(task: Task, date: ISODate, timeZone: string): boolean {
  return task.completed_at !== null && localDate(new Date(task.completed_at), timeZone) === date
}

/** Manual order; due dates never reorder tasks. */
export function compareTasks(a: Task, b: Task): number {
  return a.position - b.position || (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0)
}

export interface SectionGroups {
  fresh: Task[]
  carried: Task[]
  done: Task[]
}

export function groupSection(tasks: Task[], section: Section, today: ISODate, timeZone: string): SectionGroups {
  const fresh: Task[] = []
  const carried: Task[] = []
  const done: Task[] = []
  for (const t of tasks) {
    if (t.section !== section) continue
    if (t.completed_at === null) (section === 'daily' && t.rollover_count > 0 ? carried : fresh).push(t)
    else if (isDoneOn(t, today, timeZone)) done.push(t)
  }
  fresh.sort(compareTasks)
  carried.sort(compareTasks)
  done.sort((a, b) => (a.completed_at! < b.completed_at! ? 1 : -1))
  return { fresh, carried, done }
}

/** Position that places an item between two neighbours (either may be missing). */
export function positionBetween(before: number | undefined, after: number | undefined): number {
  return positionsBetween(before, after, 1)[0]
}

/** `count` increasing positions that fit, in order, between two neighbours. */
export function positionsBetween(before: number | undefined, after: number | undefined, count: number): number[] {
  const at = (i: number) => {
    if (before === undefined && after === undefined) return i
    if (before === undefined) return after! - count + i
    if (after === undefined) return before + 1 + i
    return before + ((after - before) * (i + 1)) / (count + 1)
  }
  return Array.from({ length: count }, (_, i) => at(i))
}
