export const toDateKey = (date: Date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export const fromDateKey = (key: string) => {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

export const mondayOf = (date: Date) => {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12)
  result.setDate(result.getDate() - ((result.getDay() + 6) % 7))
  return result
}

export const addDays = (date: Date, days: number) => {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

export const weekDates = (date: Date) =>
  Array.from({ length: 7 }, (_, index) => addDays(mondayOf(date), index))

export const monthCells = (date: Date) => {
  const first = new Date(date.getFullYear(), date.getMonth(), 1, 12)
  const mondayOffset = (first.getDay() + 6) % 7
  const start = addDays(first, -mondayOffset)
  return Array.from({ length: 42 }, (_, index) => addDays(start, index))
}

export const moveMonth = (date: Date, amount: number) => {
  const target = new Date(date.getFullYear(), date.getMonth() + amount, 1, 12)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0, 12).getDate()
  target.setDate(Math.min(date.getDate(), lastDay))
  return target
}

export const enumerateDateRange = (startKey: string, endKey: string, maxDays = 93): string[] => {
  if (!startKey || !endKey || startKey > endKey) return []
  const keys: string[] = []
  let cursor = fromDateKey(startKey)
  const end = fromDateKey(endKey)
  while (cursor <= end && keys.length < maxDays) {
    keys.push(toDateKey(cursor))
    cursor = addDays(cursor, 1)
  }
  return keys
}

export const splitMinutes = (totalMinutes: number) => {
  const safe = Number.isFinite(totalMinutes) && totalMinutes >= 0 ? Math.floor(totalMinutes) : 0
  return {
    hours: Math.floor(safe / 60),
    minutes: safe % 60,
  }
}

export const combineDuration = (hours: number, minutes: number) => {
  const safeHours = Number.isInteger(hours) && hours >= 0 ? hours : 0
  const safeMinutes = Number.isInteger(minutes) && minutes >= 0 ? minutes : 0
  return safeHours * 60 + safeMinutes
}

export const formatDuration = (minutes: number) => {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (!hours) return `${mins} min`
  return mins ? `${hours} hr ${mins} min` : `${hours} hr`
}
