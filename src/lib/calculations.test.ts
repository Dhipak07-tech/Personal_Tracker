import { describe, expect, it } from 'vitest'
import { average, isValidDuration, percentagePointChange, replaceDayLog, summarizeDay, type DailyEntry } from './calculations'
import { addDays, formatDuration, fromDateKey, mondayOf, toDateKey, weekDates } from './date-utils'

const entry = (work_item_id: string, status: DailyEntry['status'], duration_minutes = 0): DailyEntry => ({
  work_item_id, status, duration_minutes, reason: null, notes: null,
})

describe('daily completion', () => {
  it('counts completed activities, independent of duration', () => {
    const result = summarizeDay(['java', 'dance', 'reading', 'college'], [
      entry('java', 'completed', 120), entry('dance', 'not_completed'), entry('reading', 'completed', 60), entry('college', 'completed', 30),
    ])
    expect(result).toMatchObject({ planned: 4, completed: 3, unfinished: 1, duration: 210, percentage: 75, recorded: true })
  })

  it('does not divide by zero or call a partially logged plan 0%', () => {
    expect(summarizeDay([], [])).toMatchObject({ percentage: null, recorded: false })
    expect(summarizeDay(['one', 'two'], [entry('one', 'not_started')])).toMatchObject({ percentage: 0, recorded: false })
  })

  it('supports recorded 0% and 100% days', () => {
    expect(summarizeDay(['a', 'b'], [entry('a', 'not_completed'), entry('b', 'in_progress')])).toMatchObject({ percentage: 0, recorded: true })
    expect(summarizeDay(['a', 'b'], [entry('a', 'completed'), entry('b', 'completed')])).toMatchObject({ percentage: 100, recorded: true })
  })

  it('excludes missing days from weekly averages', () => {
    expect(average([75, null, 100])).toBe(88)
    expect(average([null, null])).toBeNull()
  })

  it('computes percentage-point changes', () => {
    expect(percentagePointChange(100, 75)).toBe(25)
    expect(percentagePointChange(60, 80)).toBe(-20)
  })

  it('accepts only non-negative whole minute counts', () => {
    expect(isValidDuration(0)).toBe(true)
    expect(isValidDuration(45)).toBe(true)
    expect(isValidDuration(-1)).toBe(false)
    expect(isValidDuration(1.5)).toBe(false)
  })

  it('preserves an unfinished entry duration and other dates when editing a day', () => {
    const monday = { ...entry('reading', 'not_completed', 45), log_date: '2026-10-19' }
    const tuesday = { ...entry('reading', 'completed', 20), log_date: '2026-10-20' }
    const editedMonday = { ...monday, reason: 'Ran out of time' }
    expect(editedMonday.duration_minutes).toBe(45)
    expect(editedMonday.status).toBe('not_completed')
    expect(replaceDayLog([monday, tuesday], editedMonday)).toEqual([tuesday, editedMonday])
  })

  it('formats logged duration in a readable form', () => {
    expect(formatDuration(30)).toBe('30 min')
    expect(formatDuration(60)).toBe('1 hr')
    expect(formatDuration(135)).toBe('2 hr 15 min')
  })
})

describe('local date boundaries', () => {
  it('stores and parses a local date key without shifting the day', () => {
    const date = fromDateKey('2026-10-23')
    expect(toDateKey(date)).toBe('2026-10-23')
  })

  it('uses Monday as week start and advances weeks by calendar days', () => {
    const friday = fromDateKey('2026-10-23')
    expect(toDateKey(mondayOf(friday))).toBe('2026-10-19')
    expect(weekDates(friday).map(toDateKey)).toEqual(['2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25'])
    expect(toDateKey(addDays(friday, 7))).toBe('2026-10-30')
  })
})
