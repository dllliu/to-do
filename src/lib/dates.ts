import type { ISODate } from './types'

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

/** The calendar date of `instant` in `timeZone`. */
export function localDate(instant: Date, timeZone: string): ISODate {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant)
  const get = (type: string) => parts.find((p) => p.type === type)!.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function todayIn(timeZone: string, now = new Date()): ISODate {
  return localDate(now, timeZone)
}

function toUTC(date: ISODate): number {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

function fromUTC(ms: number): ISODate {
  return new Date(ms).toISOString().slice(0, 10)
}

export function addDays(date: ISODate, days: number): ISODate {
  return fromUTC(toUTC(date) + days * 86_400_000)
}

/** Whole days from `a` to `b` (positive when `b` is later). */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(b) - toUTC(a)) / 86_400_000)
}

/** Milliseconds until the next local midnight in `timeZone`, handling DST by probing. */
export function msUntilNextMidnight(timeZone: string, now = new Date()): number {
  const today = todayIn(timeZone, now)
  let lo = now.getTime()
  let hi = lo + 26 * 3_600_000
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2)
    if (localDate(new Date(mid), timeZone) === today) lo = mid
    else hi = mid
  }
  return hi - now.getTime()
}

/** Plain Date at local noon for formatting a calendar date without timezone drift. */
function asNoonUTC(date: ISODate): Date {
  return new Date(toUTC(date) + 12 * 3_600_000)
}

const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' })
const monthDayFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })
const weekdayMonthDayFmt = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})
const monthDayYearFmt = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})
const longFmt = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })

export function formatLong(date: ISODate): string {
  return longFmt.format(asNoonUTC(date))
}

export function formatWeekday(date: ISODate): string {
  return weekdayFmt.format(asNoonUTC(date))
}

/** "Sun, Nov 22" within the coming week, "Dec 1" further out, "Jan 4, 2027" in another year. */
export function formatShort(date: ISODate, today: ISODate): string {
  const d = asNoonUTC(date)
  if (date.slice(0, 4) !== today.slice(0, 4)) return monthDayYearFmt.format(d)
  const delta = diffDays(today, date)
  if (delta >= 0 && delta <= 6) return weekdayMonthDayFmt.format(d)
  return monthDayFmt.format(d)
}

export type DueTone = 'today' | 'soon' | 'later' | 'past'

export function describeDue(due: ISODate, today: ISODate): { label: string; tone: DueTone; title: string } {
  const delta = diffDays(today, due)
  const title = formatLong(due)
  if (delta === 0) return { label: 'Today', tone: 'today', title }
  if (delta === 1) return { label: 'Tomorrow', tone: 'soon', title }
  if (delta < 0) return { label: `was ${formatShort(due, today)}`, tone: 'past', title }
  if (delta <= 6) return { label: formatShort(due, today), tone: 'soon', title: `${title} · in ${delta} days` }
  return { label: formatShort(due, today), tone: 'later', title: `${title} · in ${delta} days` }
}

/** "from Tue" style hint for a carried-over task. */
export function carriedFromLabel(day: ISODate, rolloverCount: number, today: ISODate): string {
  const origin = addDays(day, -rolloverCount)
  const ago = diffDays(origin, today)
  if (ago === 1) return 'from yesterday'
  if (ago < 7) return `from ${formatWeekday(origin)}`
  return `from ${formatShort(origin, today)}`
}
