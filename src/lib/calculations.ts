export type WorkStatus = 'not_started' | 'in_progress' | 'completed' | 'not_completed'

export interface DailyEntry {
  work_item_id: string
  duration_minutes: number
  status: WorkStatus
  reason: string | null
  notes: string | null
  name?: string
}

export const isValidDuration = (minutes: number) => Number.isInteger(minutes) && minutes >= 0

export const replaceDayLog = <T extends DailyEntry & { log_date: string }>(logs: T[], next: T) => [
  ...logs.filter((entry) => entry.work_item_id !== next.work_item_id || entry.log_date !== next.log_date),
  next,
]

export const percentagePointChange = (current: number, previous: number) => current - previous

export const summarizeDay = (plannedIds: string[], entries: DailyEntry[]) => {
  const byId = new Map(entries.map((entry) => [entry.work_item_id, entry]))
  const plannedEntries = plannedIds.map((id) => byId.get(id)).filter((entry): entry is DailyEntry => Boolean(entry))
  const recorded = plannedEntries.length === plannedIds.length && plannedIds.length > 0
  const completed = plannedEntries.filter((entry) => entry.status === 'completed').length
  const duration = plannedEntries.reduce((total, entry) => total + entry.duration_minutes, 0)
  return {
    planned: plannedIds.length,
    completed,
    unfinished: plannedIds.length - completed,
    duration,
    percentage: plannedIds.length ? Math.round((completed / plannedIds.length) * 100) : null,
    recorded,
  }
}

export const average = (values: Array<number | null>) => {
  const available = values.filter((value): value is number => value !== null)
  return available.length ? Math.round(available.reduce((total, value) => total + value, 0) / available.length) : null
}
