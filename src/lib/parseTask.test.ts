import { describe, expect, it } from 'vitest'
import { parseLines, parseTaskInput } from './parseTask'

// Sunday, 15 Nov 2026, 2pm local.
const ref = new Date(2026, 10, 15, 14, 0, 0)

describe('parseTaskInput', () => {
  it.each([
    ['call mom tomorrow', 'call mom', '2026-11-16'],
    ['dentist next friday', 'dentist', '2026-11-20'],
    ['pay rent on dec 1', 'pay rent', '2026-12-01'],
    ['senior goodbye (22nd)', 'senior goodbye', '2026-11-22'],
    ['dads birthday (make sure 20th)', 'dads birthday (make sure)', '2026-11-20'],
    ['submit essay by the 3rd', 'submit essay', '2026-12-03'],
    ['gym today', 'gym', '2026-11-15'],
  ])('%s', (input, title, due) => {
    const parsed = parseTaskInput(input, ref)
    expect(parsed.title).toBe(title)
    expect(parsed.due_date).toBe(due)
  })

  it.each([
    'jobs',
    'review aidans PRs and update commit, follow up on tasks, ui?',
    'portfolio, revamp resume',
    'apartment hunting',
    'week7',
    'prog lang preentation case I transcribe',
    'iron man suit with llms',
    'meeting at 5pm',
    'may need to call bank',
    'book 5th floor room',
    'plan his 30th birthday',
    'buy 2 eggs',
  ])('leaves "%s" undated', (input) => {
    const parsed = parseTaskInput(input, ref)
    expect(parsed.due_date).toBeNull()
    expect(parsed.title).toBe(input)
  })

  it('keeps the phrase when the whole input is a date', () => {
    expect(parseTaskInput('tomorrow', ref)).toMatchObject({ title: 'tomorrow', due_date: '2026-11-16' })
  })
})

describe('parseLines', () => {
  it('splits a pasted list and strips list markers', () => {
    const parsed = parseLines('- senior goodbye (22nd)\n- jobs\n\n* apartment hunting\n1. readings\n```', ref)
    expect(parsed.map((p) => p.title)).toEqual(['senior goodbye', 'jobs', 'apartment hunting', 'readings'])
    expect(parsed[0].due_date).toBe('2026-11-22')
  })
})
