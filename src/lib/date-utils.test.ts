import { describe, expect, it } from 'vitest'
import {
  addDays,
  combineDuration,
  enumerateDateRange,
  formatDuration,
  formatVerboseDuration,
  formatWeekdaySummary,
  fromDateKey,
  isoWeekdayOf,
  mondayOf,
  monthCells,
  moveMonth,
  normalizeWeekdays,
  splitMinutes,
  toDateKey,
  weekDates,
} from './date-utils'

describe('local date boundaries & calendar math', () => {
  it('stores and parses a local date key without shifting the day', () => {
    const date = fromDateKey('2026-10-23')
    expect(toDateKey(date)).toBe('2026-10-23')
  })

  it('uses Monday as week start and advances weeks by calendar days', () => {
    const friday = fromDateKey('2026-10-23')
    expect(isoWeekdayOf(friday)).toBe(5)
    expect(isoWeekdayOf('2026-10-19')).toBe(1)
    expect(isoWeekdayOf('2026-10-25')).toBe(7)
    expect(toDateKey(mondayOf(friday))).toBe('2026-10-19')
    expect(weekDates(friday).map(toDateKey)).toEqual([
      '2026-10-19',
      '2026-10-20',
      '2026-10-21',
      '2026-10-22',
      '2026-10-23',
      '2026-10-24',
      '2026-10-25',
    ])
    expect(toDateKey(addDays(friday, 7))).toBe('2026-10-30')
  })

  it('builds a 42-cell Monday-start month grid and clamps shorter months', () => {
    const cells = monthCells(fromDateKey('2026-10-15'))
    expect(cells).toHaveLength(42)
    expect(cells[0].getDay()).toBe(1)
    expect(toDateKey(moveMonth(fromDateKey('2026-01-31'), 1))).toBe('2026-02-28')
  })

  it('enumerates inclusive date ranges safely', () => {
    expect(enumerateDateRange('2026-12-10', '2026-12-12')).toEqual([
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
    ])
    expect(enumerateDateRange('2026-12-12', '2026-12-10')).toEqual([])
  })

  it('formats durations and weekday summaries cleanly', () => {
    expect(splitMinutes(135)).toEqual({ hours: 2, minutes: 15 })
    expect(combineDuration(2, 15)).toBe(135)
    expect(formatDuration(30)).toBe('30 min')
    expect(formatDuration(60)).toBe('1 hr')
    expect(formatDuration(135)).toBe('2 hr 15 min')
    expect(formatVerboseDuration(150)).toBe('2 hours 30 minutes')
    expect(formatVerboseDuration(120)).toBe('2 hours')
    expect(formatVerboseDuration(60)).toBe('1 hour')
    expect(formatVerboseDuration(45)).toBe('45 minutes')
    expect(formatWeekdaySummary([1, 2, 3, 4, 5])).toBe('Monday–Friday')
    expect(formatWeekdaySummary([1, 2, 3, 4, 5, 6, 7])).toBe('Daily')
    expect(formatWeekdaySummary([1, 3, 6])).toBe('Mon, Wed, Sat')
    expect(normalizeWeekdays([6, 1, 3, 1])).toEqual([1, 3, 6])
  })
})
