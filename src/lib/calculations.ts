export type WorkStatus = 'not_started' | 'in_progress' | 'completed' | 'not_completed'

export interface DailyEntry {
  work_item_id: string
  duration_minutes: number
  status: WorkStatus
  reason: string | null
  notes: string | null
  name?: string
}

export interface DailyPlanOverride {
  work_item_id: string
  plan_date: string
  included: boolean
}

export const isValidDuration = (minutes: number) => Number.isInteger(minutes) && minutes >= 0

export const replaceDayLog = <T extends DailyEntry & { log_date: string }>(logs: T[], next: T) => [
  ...logs.filter((entry) => entry.work_item_id !== next.work_item_id || entry.log_date !== next.log_date),
  next,
]

export const percentagePointChange = (current: number, previous: number) => current - previous

export const resolvePlannedIdsForDate = (
  weeklyItemIds: string[],
  overridesForDate: DailyPlanOverride[],
  existingLogItemIds: string[] = [],
) => {
  const overrideMap = new Map<string, boolean>()
  for (const entry of overridesForDate) {
    overrideMap.set(entry.work_item_id, entry.included)
  }

  const orderedIds: string[] = []
  const seen = new Set<string>()
  const addUnique = (id: string) => {
    if (!seen.has(id)) {
      seen.add(id)
      orderedIds.push(id)
    }
  }

  for (const id of weeklyItemIds) {
    if (overrideMap.get(id) !== false) {
      addUnique(id)
    }
  }

  for (const entry of overridesForDate) {
    if (entry.included) {
      addUnique(entry.work_item_id)
    }
  }

  // Preserve historical records even if the weekly plan changes later, unless explicitly excluded for that date.
  for (const id of existingLogItemIds) {
    if (overrideMap.get(id) !== false) {
      addUnique(id)
    }
  }

  return orderedIds
}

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

export const summarizeDay = (plannedIds: string[], entries: DailyEntry[]) => {
  const uniquePlannedIds = [...new Set(plannedIds)]
  const byId = new Map(entries.map((entry) => [entry.work_item_id, entry]))
  const plannedEntries = uniquePlannedIds
    .map((id) => byId.get(id))
    .filter((entry): entry is DailyEntry => Boolean(entry))
  const recorded = plannedEntries.length === uniquePlannedIds.length && uniquePlannedIds.length > 0
  const completed = plannedEntries.filter((entry) => entry.status === 'completed').length
  const duration = plannedEntries.reduce((total, entry) => total + entry.duration_minutes, 0)
  return {
    planned: uniquePlannedIds.length,
    completed,
    unfinished: uniquePlannedIds.length - completed,
    duration,
    percentage: uniquePlannedIds.length ? Math.round((completed / uniquePlannedIds.length) * 100) : null,
    recorded,
  }
}

export const average = (values: Array<number | null>) => {
  const available = values.filter((value): value is number => value !== null)
  return available.length
    ? Math.round(available.reduce((total, value) => total + value, 0) / available.length)
    : null
}
