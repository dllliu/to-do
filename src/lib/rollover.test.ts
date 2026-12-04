import { describe, expect, it } from 'vitest'
import { addDays, diffDays, formatShort, localDate, msUntilNextMidnight } from './dates'
import { compareTasks, groupSection, isStale, positionsBetween, rollOver } from './rollover'
import type { Task } from './types'

function task(partial: Partial<Task>): Task {
  return {
    id: Math.random().toString(36).slice(2),
    title: 't',
    notes: null,
    section: 'daily',
    day: '2026-11-15',
    due_date: null,
    rollover_count: 0,
    position: 0,
    completed_at: null,
    created_at: '2026-11-15T08:00:00Z',
    ...partial,
  }
}

describe('rollOver', () => {
  it('moves incomplete tasks from earlier days to today, keeping section', () => {
    const tasks = [
      task({ id: 'a', day: '2026-11-14', section: 'reminders' }),
      task({ id: 'b', day: '2026-11-12', rollover_count: 2 }),
      task({ id: 'c', day: '2026-11-15' }),
      task({ id: 'd', day: '2026-11-14', completed_at: '2026-11-14T20:00:00Z' }),
    ]
    const { tasks: out, moved } = rollOver(tasks, '2026-11-15')
    expect(moved).toBe(2)
    expect(out.find((t) => t.id === 'a')).toMatchObject({ day: '2026-11-15', rollover_count: 0, section: 'reminders' })
    expect(out.find((t) => t.id === 'b')).toMatchObject({ day: '2026-11-15', rollover_count: 5 })
    expect(out.find((t) => t.id === 'c')).toMatchObject({ rollover_count: 0 })
    expect(out.find((t) => t.id === 'd')).toMatchObject({ day: '2026-11-14', rollover_count: 0 })
  })

  it('is idempotent', () => {
    const once = rollOver([task({ day: '2026-11-10' })], '2026-11-15').tasks
    const twice = rollOver(once, '2026-11-15')
    expect(twice.moved).toBe(0)
    expect(twice.tasks[0].rollover_count).toBe(5)
  })
})

describe('isStale', () => {
  it('only flags daily tasks past the threshold', () => {
    expect(isStale(task({ rollover_count: 7 }), 7)).toBe(true)
    expect(isStale(task({ rollover_count: 6 }), 7)).toBe(false)
    expect(isStale(task({ rollover_count: 30, section: 'long_term' }), 7)).toBe(false)
  })
})

describe('groupSection', () => {
  it('splits into fresh, carried and done today (in the user timezone)', () => {
    const tz = 'America/Los_Angeles'
    const tasks = [
      task({ id: 'fresh' }),
      task({ id: 'carried', rollover_count: 1 }),
      // 2026-11-16T05:00Z is still the 15th in Los Angeles.
      task({ id: 'doneToday', completed_at: '2026-11-16T05:00:00Z' }),
      task({ id: 'doneYesterday', completed_at: '2026-11-15T05:00:00Z' }),
      task({ id: 'other', section: 'long_term' }),
    ]
    const g = groupSection(tasks, 'daily', '2026-11-15', tz)
    expect(g.fresh.map((t) => t.id)).toEqual(['fresh'])
    expect(g.carried.map((t) => t.id)).toEqual(['carried'])
    expect(g.done.map((t) => t.id)).toEqual(['doneToday'])
  })

  it('only groups carried-over tasks in Daily', () => {
    const g = groupSection([task({ id: 'old', section: 'reminders', rollover_count: 3 })], 'reminders', '2026-11-15', 'UTC')
    expect(g.fresh.map((t) => t.id)).toEqual(['old'])
    expect(g.carried).toEqual([])
  })

  it('sorts by manual position regardless of due date', () => {
    const list = [
      task({ id: 'p2', position: 2 }),
      task({ id: 'late', due_date: '2026-12-01', position: 0 }),
      task({ id: 'p1', position: 1 }),
      task({ id: 'soon', due_date: '2026-11-20', position: 9 }),
    ].sort(compareTasks)
    expect(list.map((t) => t.id)).toEqual(['late', 'p1', 'p2', 'soon'])
  })
})

describe('dates', () => {
  it('does calendar arithmetic', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(diffDays('2026-11-10', '2026-11-15')).toBe(5)
  })

  it('computes local dates and next midnight across timezones', () => {
    const now = new Date('2026-11-15T22:30:00Z')
    expect(localDate(now, 'Europe/Paris')).toBe('2026-11-15')
    expect(localDate(now, 'Asia/Tokyo')).toBe('2026-11-16')
    const ms = msUntilNextMidnight('Europe/Paris', now)
    expect(Math.round(ms / 60000)).toBe(30)
  })

  it('always includes the month in short dates', () => {
    expect(formatShort('2026-11-20', '2026-11-16')).toMatch(/Fri.*Nov.*20/)
    expect(formatShort('2026-12-01', '2026-11-16')).toMatch(/Dec.*1/)
    expect(formatShort('2026-11-10', '2026-11-16')).toMatch(/Nov.*10/)
    expect(formatShort('2027-01-04', '2026-11-16')).toMatch(/2027/)
  })

  it('handles DST transitions', () => {
    // US clocks fall back on 2026-11-01; that local day is 25 hours long.
    const now = new Date('2026-11-01T04:00:00Z') // 00:00 EDT
    const hours = msUntilNextMidnight('America/New_York', now) / 3_600_000
    expect(Math.round(hours)).toBe(25)
  })
})

describe('positionsBetween', () => {
  it('spaces a group evenly between neighbours', () => {
    expect(positionsBetween(1, 2, 3)).toEqual([1.25, 1.5, 1.75])
  })
  it('fits a group before the first task or after the last', () => {
    expect(positionsBetween(undefined, 5, 2)).toEqual([3, 4])
    expect(positionsBetween(5, undefined, 2)).toEqual([6, 7])
    expect(positionsBetween(undefined, undefined, 2)).toEqual([0, 1])
  })
})
