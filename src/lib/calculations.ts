import { ALL_WEEKDAYS, normalizeWeekdays } from './date-utils'

export type WorkStatus = 'not_started' | 'in_progress' | 'completed' | 'not_completed'
export type PlanningSource = 'weekly' | 'daily'

export interface DailyEntry {
  work_item_id: string
  duration_minutes: number
  estimated_minutes?: number | null
  status: WorkStatus
  reason: string | null
  notes: string | null
  name?: string
}

export interface DailyPlanOverride {
  work_item_id: string
  plan_date: string
  included: boolean
  estimated_minutes?: number | null
}

export interface WeeklyPlanItemEntry {
  work_item_id: string
  weekdays?: number[]
}

export interface PlannedActivity {
  work_item_id: string
  source: PlanningSource
  estimated_minutes: number
}

export const isValidDuration = (minutes: number) => Number.isInteger(minutes) && minutes >= 0

export const validateEstimatedDuration = (
  hoursRaw: string | number,
  minutesRaw: string | number = 0,
): { valid: boolean; totalMinutes: number; error: string | null } => {
  const hoursStr = String(hoursRaw).trim()
  const minutesStr = String(minutesRaw).trim()

  if (hoursStr === '') {
    return { valid: false, totalMinutes: 0, error: 'Estimated hours are required.' }
  }

  const hours = Number(hoursStr)
  const minutes = minutesStr === '' ? 0 : Number(minutesStr)

  if (!Number.isInteger(hours) || hours < 0) {
    return {
      valid: false,
      totalMinutes: 0,
      error: 'Estimated hours must be a non-negative whole number.',
    }
  }
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 59) {
    return {
      valid: false,
      totalMinutes: 0,
      error: 'Estimated minutes must be a whole number between 0 and 59.',
    }
  }

  const totalMinutes = hours * 60 + minutes
  if (totalMinutes <= 0) {
    return {
      valid: false,
      totalMinutes: 0,
      error: 'Total estimated duration must be greater than zero.',
    }
  }

  return { valid: true, totalMinutes, error: null }
}

export const replaceDayLog = <T extends DailyEntry & { log_date: string }>(logs: T[], next: T) => [
  ...logs.filter((entry) => entry.work_item_id !== next.work_item_id || entry.log_date !== next.log_date),
  next,
]

export const percentagePointChange = (current: number, previous: number) => current - previous

export const resolvePlannedItemsForDate = (
  weeklyItems: WeeklyPlanItemEntry[],
  weekdayIso: number,
  overridesForDate: DailyPlanOverride[],
  existingLogs: DailyEntry[] = [],
  itemDefaults?: Map<string, { estimated_minutes?: number; planning_scope?: PlanningSource }>,
): PlannedActivity[] => {
  const overrideMap = new Map<string, DailyPlanOverride>()
  for (const entry of overridesForDate) {
    overrideMap.set(entry.work_item_id, entry)
  }

  const logById = new Map(existingLogs.map((log) => [log.work_item_id, log]))
  const result: PlannedActivity[] = []
  const seen = new Set<string>()

  const getEstimate = (id: string, override?: DailyPlanOverride) =>
    logById.get(id)?.estimated_minutes ??
    override?.estimated_minutes ??
    itemDefaults?.get(id)?.estimated_minutes ??
    30

  const addItem = (id: string, source: PlanningSource, override?: DailyPlanOverride) => {
    if (seen.has(id)) return
    seen.add(id)
    result.push({
      work_item_id: id,
      source,
      estimated_minutes: getEstimate(id, override),
    })
  }

  for (const weeklyEntry of weeklyItems) {
    const allowedDays = weeklyEntry.weekdays
      ? normalizeWeekdays(weeklyEntry.weekdays)
      : [...ALL_WEEKDAYS]
    if (!allowedDays.includes(weekdayIso)) continue
    const override = overrideMap.get(weeklyEntry.work_item_id)
    if (override?.included === false) continue
    addItem(weeklyEntry.work_item_id, 'weekly', override)
  }

  for (const entry of overridesForDate) {
    if (entry.included) {
      addItem(entry.work_item_id, 'daily', entry)
    }
  }

  // Preserve historical records even if the weekly plan changes later, unless explicitly excluded for that date.
  for (const log of existingLogs) {
    const override = overrideMap.get(log.work_item_id)
    if (override?.included === false) continue
    const fallbackScope = itemDefaults?.get(log.work_item_id)?.planning_scope ?? 'weekly'
    addItem(log.work_item_id, fallbackScope, override)
  }

  return result
}

export const resolvePlannedIdsForDate = (
  weeklyItemIds: string[],
  overridesForDate: DailyPlanOverride[],
  existingLogItemIds: string[] = [],
) =>
  resolvePlannedItemsForDate(
    weeklyItemIds.map((work_item_id) => ({ work_item_id })),
    1,
    overridesForDate,
    existingLogItemIds.map((work_item_id) => ({
      work_item_id,
      duration_minutes: 0,
      status: 'not_started',
      reason: null,
      notes: null,
    })),
  ).map((item) => item.work_item_id)

export const validateDayEntry = (
  entry: Pick<DailyEntry, 'duration_minutes' | 'status' | 'reason'>,
  itemName?: string,
): string | null => {
  const label = itemName?.trim() || 'Activity'
  if (!isValidDuration(entry.duration_minutes)) {
    return `${label}: Time must be a non-negative whole number of minutes.`
  }
  if (entry.status === 'completed' && entry.duration_minutes <= 0) {
    return `${label}: Enter a non-zero duration before marking it completed.`
  }
  if (entry.status === 'not_completed' && !entry.reason?.trim()) {
    return `${label}: Add a reason when marking an activity unfinished.`
  }
  return null
}

export const attachItemNames = <T extends DailyEntry>(
  logs: T[],
  items: Array<{ id: string; name: string }>,
): T[] => {
  const nameById = new Map(items.map((item) => [item.id, item.name]))
  return logs.map((log) => ({
    ...log,
    name: nameById.get(log.work_item_id) ?? log.name,
  }))
}

export const summarizeDay = (
  plannedInput: Array<string | PlannedActivity>,
  entries: DailyEntry[],
) => {
  const plannedMap = new Map<string, number>()
  for (const item of plannedInput) {
    if (typeof item === 'string') {
      if (!plannedMap.has(item)) plannedMap.set(item, 0)
    } else if (!plannedMap.has(item.work_item_id)) {
      plannedMap.set(item.work_item_id, item.estimated_minutes)
    }
  }

  const uniquePlannedIds = [...plannedMap.keys()]
  const byId = new Map(entries.map((entry) => [entry.work_item_id, entry]))
  const plannedEntries = uniquePlannedIds
    .map((id) => byId.get(id))
    .filter((entry): entry is DailyEntry => Boolean(entry))

  const recorded =
    plannedEntries.length === uniquePlannedIds.length && uniquePlannedIds.length > 0
  const completed = plannedEntries.filter((entry) => entry.status === 'completed').length
  const inProgress = plannedEntries.filter((entry) => entry.status === 'in_progress').length
  const notCompleted = plannedEntries.filter((entry) => entry.status === 'not_completed').length
  const duration = plannedEntries.reduce((total, entry) => total + entry.duration_minutes, 0)
  const estimatedDuration = uniquePlannedIds.reduce((total, id) => {
    const logEst = byId.get(id)?.estimated_minutes
    const plannedEst = plannedMap.get(id) ?? 0
    return total + (logEst ?? plannedEst)
  }, 0)

  return {
    planned: uniquePlannedIds.length,
    completed,
    inProgress,
    notCompleted,
    unfinished: uniquePlannedIds.length - completed,
    duration,
    estimatedDuration,
    percentage: uniquePlannedIds.length
      ? Math.round((completed / uniquePlannedIds.length) * 100)
      : null,
    recorded,
  }
}

export const average = (values: Array<number | null>) => {
  const available = values.filter((value): value is number => value !== null)
  return available.length
    ? Math.round(available.reduce((total, value) => total + value, 0) / available.length)
    : null
}
