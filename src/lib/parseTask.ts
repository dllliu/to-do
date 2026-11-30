import * as chrono from 'chrono-node'
import type { ISODate } from './types'

export interface ParsedTask {
  title: string
  due_date: ISODate | null
  /** The phrase that produced `due_date`, e.g. "next friday". */
  matched: string | null
}

// Ordinals that describe something other than a day of the month.
const ORDINAL_NOUNS =
  'floor|place|grade|time|times|edition|year|anniversary|birthday|century|gen|generation|round|period|street|st|ave|avenue|try|attempt|draft|version|percentile|quarter|step|row|chapter|week|lesson|lecture|class|semester|term|day|month|hour|item|line|page|level|person|wheel|degree|base|inning|amendment|series|season|episode'
const ORDINAL_RE = new RegExp(
  String.raw`(?:\b(?:on|by|due|before|until)\s+)?(?:\bthe\s+)?\b([12]?\d|3[01])(st|nd|rd|th)\b(?!\s+(?:${ORDINAL_NOUNS})\b)`,
  'i',
)

const TRAILING_FILLER = /\s*(?:[,;:\-–—]|\b(?:on|by|due|at|before|until|for|this|the))\s*$/i

function iso(d: Date): ISODate {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Next occurrence (today or later) of day-of-month `n`, skipping months that are too short. */
function nextDayOfMonth(n: number, ref: Date): Date {
  for (let offset = 0; offset < 13; offset++) {
    const candidate = new Date(ref.getFullYear(), ref.getMonth() + offset, n)
    if (candidate.getDate() !== n) continue
    if (offset === 0 && n < ref.getDate()) continue
    return candidate
  }
  return new Date(ref.getFullYear(), ref.getMonth() + 1, n)
}

function tidy(text: string): string {
  let out = text
    .replace(/\(\s*\)|\[\s*\]/g, '')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s{2,}/g, ' ')
    .trim()
  while (TRAILING_FILLER.test(out)) out = out.replace(TRAILING_FILLER, '').trim()
  return out
}

function strip(text: string, index: number, length: number): string {
  return tidy(text.slice(0, index) + ' ' + text.slice(index + length))
}

/**
 * Finds a date in natural language ("tomorrow", "next fri", "dec 1", "(22nd)") and returns
 * the title with that phrase removed. Time-only phrases ("at 5pm") are ignored.
 */
export function parseTaskInput(raw: string, ref = new Date()): ParsedTask {
  const text = raw.trim()
  if (!text) return { title: '', due_date: null, matched: null }

  const results = chrono.casual.parse(text, ref, { forwardDate: true })
  const hit = results.find((r) => r.start.isCertain('day') || r.start.isCertain('weekday'))
  if (hit) {
    const title = strip(text, hit.index, hit.text.length)
    return { title: title || text, due_date: iso(hit.start.date()), matched: hit.text }
  }

  const ord = ORDINAL_RE.exec(text)
  if (ord) {
    const due = nextDayOfMonth(Number(ord[1]), ref)
    const title = strip(text, ord.index, ord[0].length)
    return { title: title || text, due_date: iso(due), matched: ord[0].trim() }
  }

  return { title: text, due_date: null, matched: null }
}

const BULLET = /^\s*(?:[-*•–·+]|\d+[.)]|\[[ xX]?\])\s+/

/** One task per non-empty line, with common list markers removed. */
export function parseLines(text: string, ref = new Date()): ParsedTask[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(BULLET, '').trim())
    .filter((line) => line.length > 0 && !/^`{3}/.test(line))
    .map((line) => parseTaskInput(line, ref))
}
