import { describe, expect, it } from 'vitest'
import {
  attachItemNames,
  average,
  isValidDuration,
  percentagePointChange,
  replaceDayLog,
  resolvePlannedIdsForDate,
  resolvePlannedItemsForDate,
  summarizeDay,
  validateDayEntry,
  validateEstimatedDuration,
  type DailyEntry,
} from './calculations'

const entry = (
  work_item_id: string,
  status: DailyEntry['status'],
  duration_minutes = 0,
  reason: string | null = null,
  estimated_minutes: number | null = null,
): DailyEntry => ({
  work_item_id,
  status,
  duration_minutes,
  estimated_minutes,
  reason,
  notes: null,
})

describe('daily completion & summaries', () => {
  it('counts completed activities independent of estimated or actual duration', () => {
    const result = summarizeDay(
      [
        { work_item_id: 'java', source: 'weekly', estimated_minutes: 120 },
        { work_item_id: 'dance', source: 'weekly', estimated_minutes: 60 },
        { work_item_id: 'reading', source: 'weekly', estimated_minutes: 30 },
        { work_item_id: 'college', source: 'daily', estimated_minutes: 45 },
      ],
      [
        entry('java', 'completed', 105, null, 120),
        entry('dance', 'not_completed', 0, 'Unexpected work', 60),
        entry('reading', 'completed', 60, null, 30),
        entry('college', 'completed', 30, null, 45),
      ],
    )
    expect(result).toMatchObject({
      planned: 4,
      completed: 3,
      inProgress: 0,
      notCompleted: 1,
      unfinished: 1,
      duration: 195,
      estimatedDuration: 255,
      percentage: 75,
      recorded: true,
    })
  })

  it('tracks in-progress and not-completed breakdown accurately without auto-completing on duration', () => {
    const result = summarizeDay(
      [
        { work_item_id: 'a', source: 'weekly', estimated_minutes: 60 },
        { work_item_id: 'b', source: 'daily', estimated_minutes: 45 },
      ],
      [
        entry('a', 'in_progress', 75, null, 60), // exceeds estimate, still in_progress
        entry('b', 'not_completed', 10, 'Interrupted', 45),
      ],
    )
    expect(result).toMatchObject({
      planned: 2,
      completed: 0,
      inProgress: 1,
      notCompleted: 1,
      percentage: 0,
      duration: 85,
      estimatedDuration: 105,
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

  it('excludes missing days from weekly averages', () => {
    expect(average([75, null, 100])).toBe(88)
    expect(average([null, null])).toBeNull()
  })

  it('computes percentage-point changes', () => {
    expect(percentagePointChange(100, 75)).toBe(25)
    expect(percentagePointChange(60, 80)).toBe(-20)
  })
})

describe('estimated and actual duration validation', () => {
  it('validates estimated hours and minutes strictly', () => {
    expect(validateEstimatedDuration(2, 30)).toEqual({
      valid: true,
      totalMinutes: 150,
      error: null,
    })
    expect(validateEstimatedDuration('1', '')).toEqual({
      valid: true,
      totalMinutes: 60,
      error: null,
    })
    expect(validateEstimatedDuration('', 30).valid).toBe(false)
    expect(validateEstimatedDuration(-1, 30).valid).toBe(false)
    expect(validateEstimatedDuration(1.5, 0).valid).toBe(false)
    expect(validateEstimatedDuration(1, 60).valid).toBe(false)
    expect(validateEstimatedDuration(0, 0)).toEqual({
      valid: false,
      totalMinutes: 0,
      error: 'Total estimated duration must be greater than zero.',
    })
  })

  it('accepts only non-negative whole minute counts for actual duration', () => {
    expect(isValidDuration(0)).toBe(true)
    expect(isValidDuration(45)).toBe(true)
    expect(isValidDuration(-1)).toBe(false)
    expect(isValidDuration(1.5)).toBe(false)
  })

  it('requires non-zero actual duration when completed and reason when unfinished', () => {
    expect(validateDayEntry(entry('java', 'completed', 0), 'Java')).toBe(
      'Java: Enter a non-zero duration before marking it completed.',
    )
    expect(validateDayEntry(entry('java', 'completed', 30), 'Java')).toBeNull()
    expect(validateDayEntry(entry('dance', 'not_completed', 0, '  '), 'Dance')).toBe(
      'Dance: Add a reason when marking an activity unfinished.',
    )
    expect(
      validateDayEntry(entry('dance', 'not_completed', 0, 'Unexpected work'), 'Dance'),
    ).toBeNull()
  })

  it('preserves unfinished entry duration and isolates dates when editing a day', () => {
    const monday = { ...entry('reading', 'not_completed', 45, 'Ran out of time'), log_date: '2026-10-19' }
    const tuesday = { ...entry('reading', 'completed', 20), log_date: '2026-10-20' }
    const editedMonday = { ...monday, reason: 'Adjusted reason' }
    expect(replaceDayLog([monday, tuesday], editedMonday)).toEqual([tuesday, editedMonday])
  })
})

describe('weekly weekday filtering, day-wise combining & deduplication', () => {
  it('filters weekly activities by weekday and combines with day-wise items without duplicates', () => {
    const defaults = new Map([
      ['java', { estimated_minutes: 120, planning_scope: 'weekly' as const }],
      ['cycling', { estimated_minutes: 60, planning_scope: 'weekly' as const }],
      ['collections', { estimated_minutes: 90, planning_scope: 'daily' as const }],
    ])
    const weekly = [
      { work_item_id: 'java', weekdays: [1, 2, 3, 4, 5] }, // Mon-Fri
      { work_item_id: 'cycling', weekdays: [1, 3, 6] }, // Mon, Wed, Sat
    ]
    const overridesThu = [
      { work_item_id: 'collections', plan_date: '2026-12-10', included: true, estimated_minutes: 90 },
      { work_item_id: 'java', plan_date: '2026-12-10', included: true, estimated_minutes: 120 }, // duplicate attempt
    ]

    // Thursday (iso 4): java + collections (not cycling), java appears once
    const thursdayItems = resolvePlannedItemsForDate(weekly, 4, overridesThu, [], defaults)
    expect(thursdayItems).toEqual([
      { work_item_id: 'java', source: 'weekly', estimated_minutes: 120 },
      { work_item_id: 'collections', source: 'daily', estimated_minutes: 90 },
    ])

    // Friday (iso 5): day-wise 'collections' does NOT leak to other dates
    const fridayItems = resolvePlannedItemsForDate(weekly, 5, [], [], defaults)
    expect(fridayItems).toEqual([
      { work_item_id: 'java', source: 'weekly', estimated_minutes: 120 },
    ])

    // Saturday (iso 6): cycling appears, java does not
    const saturdayItems = resolvePlannedItemsForDate(weekly, 6, [], [], defaults)
    expect(saturdayItems).toEqual([
      { work_item_id: 'cycling', source: 'weekly', estimated_minutes: 60 },
    ])
  })

  it('applies date-specific inclusions and exclusions and preserves historical logs', () => {
    expect(
      resolvePlannedIdsForDate(
        ['java', 'dance', 'reading'],
        [
          { work_item_id: 'dance', plan_date: '2026-10-23', included: false },
          { work_item_id: 'gym', plan_date: '2026-10-23', included: true },
        ],
        ['old-habit'],
      ),
    ).toEqual(['java', 'reading', 'gym', 'old-habit'])
  })

  it('hydrates activity names onto saved logs in memory', () => {
    const hydrated = attachItemNames(
      [entry('dance', 'not_completed', 0, 'Travel')],
      [{ id: 'dance', name: 'Dance' }],
    )
    expect(hydrated[0].name).toBe('Dance')
  })
})
