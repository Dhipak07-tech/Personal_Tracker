import { describe, expect, it } from 'vitest'
import {
  attachItemNames,
  average,
  isValidDuration,
  percentagePointChange,
  replaceDayLog,
  resolvePlannedIdsForDate,
  summarizeDay,
  validateDayEntry,
  type DailyEntry,
} from './calculations'

const entry = (
  work_item_id: string,
  status: DailyEntry['status'],
  duration_minutes = 0,
  reason: string | null = null,
): DailyEntry => ({
  work_item_id,
  status,
  duration_minutes,
  reason,
  notes: null,
})

describe('daily completion & summaries', () => {
  it('counts completed activities independent of duration', () => {
    const result = summarizeDay(['java', 'dance', 'reading', 'college'], [
      entry('java', 'completed', 120),
      entry('dance', 'not_completed', 0, 'Unexpected work'),
      entry('reading', 'completed', 60),
      entry('college', 'completed', 30),
    ])
    expect(result).toMatchObject({
      planned: 4,
      completed: 3,
      unfinished: 1,
      duration: 210,
      percentage: 75,
      recorded: true,
    })
  })

  it('does not divide by zero or treat a partially logged plan as recorded 0%', () => {
    expect(summarizeDay([], [])).toMatchObject({ percentage: null, recorded: false })
    expect(summarizeDay(['one', 'two'], [entry('one', 'not_started')])).toMatchObject({
      percentage: 0,
      recorded: false,
    })
  })

  it('supports recorded 0% and 100% days and deduplicates planned IDs', () => {
    expect(
      summarizeDay(['a', 'a', 'b'], [entry('a', 'not_completed', 0, 'Busy'), entry('b', 'in_progress', 15)]),
    ).toMatchObject({ planned: 2, percentage: 0, recorded: true })
    expect(
      summarizeDay(['a', 'b'], [entry('a', 'completed', 20), entry('b', 'completed', 40)]),
    ).toMatchObject({ planned: 2, percentage: 100, recorded: true })
  })

  it('excludes missing days from weekly averages', () => {
    expect(average([75, null, 100])).toBe(88)
    expect(average([null, null])).toBeNull()
  })

  it('computes percentage-point changes', () => {
    expect(percentagePointChange(100, 75)).toBe(25)
    expect(percentagePointChange(60, 80)).toBe(-20)
    expect(percentagePointChange(50, 50)).toBe(0)
  })
})

describe('duration, status, and log validation', () => {
  it('accepts only non-negative whole minute counts', () => {
    expect(isValidDuration(0)).toBe(true)
    expect(isValidDuration(45)).toBe(true)
    expect(isValidDuration(-1)).toBe(false)
    expect(isValidDuration(1.5)).toBe(false)
    expect(isValidDuration(Number.NaN)).toBe(false)
  })

  it('requires non-zero duration when marking an activity completed', () => {
    expect(validateDayEntry(entry('java', 'completed', 0), 'Java')).toBe(
      'Java: Enter a non-zero duration before marking it completed.',
    )
    expect(validateDayEntry(entry('java', 'completed', 30), 'Java')).toBeNull()
  })

  it('requires a non-empty reason when marking an activity unfinished', () => {
    expect(validateDayEntry(entry('dance', 'not_completed', 0, '   '), 'Dance')).toBe(
      'Dance: Add a reason when marking an activity unfinished.',
    )
    expect(
      validateDayEntry(entry('dance', 'not_completed', 0, 'Unexpected work'), 'Dance'),
    ).toBeNull()
  })

  it('allows zero duration for not_started and in_progress', () => {
    expect(validateDayEntry(entry('a', 'not_started', 0), 'A')).toBeNull()
    expect(validateDayEntry(entry('a', 'in_progress', 0), 'A')).toBeNull()
  })

  it('preserves unfinished entry duration and isolates dates when editing a day', () => {
    const monday = { ...entry('reading', 'not_completed', 45, 'Ran out of time'), log_date: '2026-10-19' }
    const tuesday = { ...entry('reading', 'completed', 20), log_date: '2026-10-20' }
    const editedMonday = { ...monday, reason: 'Adjusted reason' }
    expect(replaceDayLog([monday, tuesday], editedMonday)).toEqual([tuesday, editedMonday])
  })
})

describe('per-date plan overrides & name hydration', () => {
  it('applies date-specific inclusions and exclusions without duplicates', () => {
    const resolved = resolvePlannedIdsForDate(
      ['java', 'dance', 'reading'],
      [
        { work_item_id: 'dance', plan_date: '2026-10-23', included: false },
        { work_item_id: 'gym', plan_date: '2026-10-23', included: true },
        { work_item_id: 'java', plan_date: '2026-10-23', included: true },
      ],
    )
    expect(resolved).toEqual(['java', 'reading', 'gym'])
  })

  it('preserves historical logged items even if removed from weekly plan later', () => {
    const resolved = resolvePlannedIdsForDate(['java'], [], ['java', 'old-habit'])
    expect(resolved).toEqual(['java', 'old-habit'])
  })

  it('hydrates activity names onto saved logs in memory', () => {
    const hydrated = attachItemNames(
      [entry('dance', 'not_completed', 0, 'Travel')],
      [{ id: 'dance', name: 'Dance' }],
    )
    expect(hydrated[0].name).toBe('Dance')
  })
})
