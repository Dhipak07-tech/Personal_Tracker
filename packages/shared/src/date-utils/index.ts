import { DAYS_OF_WEEK, SHORT_DAYS_OF_WEEK } from '../constants';

/**
 * Formats a Date object to YYYY-MM-DD string using local calendar time (never UTC shift).
 */
export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns today's date formatted as YYYY-MM-DD in local calendar time.
 */
export function getTodayDateString(): string {
  return formatLocalDate(new Date());
}

/**
 * Parses YYYY-MM-DD string to local Date object (setting midnight local time).
 */
export function parseLocalDate(dateString: string): Date {
  const parts = dateString.split('-').map(Number);
  if (parts.length !== 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) {
    return new Date();
  }
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

/**
 * Calculates Monday (start of week) for a given date in YYYY-MM-DD.
 * If date is Sunday (day 0), Monday is 6 days prior.
 * If date is Monday (day 1), it is itself.
 */
export function getMondayOfWeek(dateOrString: Date | string): string {
  const date = typeof dateOrString === 'string' ? parseLocalDate(dateOrString) : new Date(dateOrString);
  const day = date.getDay(); // 0 is Sunday, 1 is Monday ... 6 is Saturday
  const diffToMonday = day === 0 ? -6 : 1 - day;

  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() + diffToMonday);
  return formatLocalDate(monday);
}

/**
 * Returns the 7 days (Monday through Sunday) for a week starting on a given Monday (YYYY-MM-DD).
 */
export function getWeekDays(weekMondayString: string): string[] {
  const monday = parseLocalDate(weekMondayString);
  const days: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    days.push(formatLocalDate(d));
  }
  return days;
}

/**
 * Generates an inclusive array of YYYY-MM-DD dates from startDate to endDate.
 */
export function getDateRange(startDateStr: string, endDateStr: string): string[] {
  const start = parseLocalDate(startDateStr);
  const end = parseLocalDate(endDateStr);
  
  if (start > end) {
    return [];
  }

  const result: string[] = [];
  const current = new Date(start.getTime());

  while (current <= end) {
    result.push(formatLocalDate(current));
    current.setDate(current.getDate() + 1);
  }

  return result;
}

/**
 * Checks if date string A is strictly before date string B.
 */
export function isDateBefore(dateA: string, dateB: string): boolean {
  return dateA < dateB;
}

/**
 * Checks if date string A is strictly after date string B.
 */
export function isDateAfter(dateA: string, dateB: string): boolean {
  return dateA > dateB;
}

/**
 * Checks if targetDate is between startDate and endDate (inclusive).
 */
export function isDateInRange(targetDate: string, startDate: string, endDate: string): boolean {
  return targetDate >= startDate && targetDate <= endDate;
}

/**
 * Gets previous calendar day in YYYY-MM-DD.
 */
export function getPreviousDay(dateString: string): string {
  const d = parseLocalDate(dateString);
  d.setDate(d.getDate() - 1);
  return formatLocalDate(d);
}

/**
 * Gets next calendar day in YYYY-MM-DD.
 */
export function getNextDay(dateString: string): string {
  const d = parseLocalDate(dateString);
  d.setDate(d.getDate() + 1);
  return formatLocalDate(d);
}

/**
 * Offsets a week start date by a given number of weeks (+1 for next week, -1 for prev week).
 */
export function offsetWeek(weekMondayString: string, deltaWeeks: number): string {
  const monday = parseLocalDate(weekMondayString);
  monday.setDate(monday.getDate() + deltaWeeks * 7);
  return formatLocalDate(monday);
}

/**
 * Returns human-readable label for a date string:
 * e.g., "Monday, November 5, 2026"
 */
export function formatFullDate(dateString: string): string {
  const date = parseLocalDate(dateString);
  const dayName = DAYS_OF_WEEK[date.getDay() === 0 ? 6 : date.getDay() - 1];
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  return `${dayName}, ${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

/**
 * Returns short date label: e.g. "Mon, Nov 5"
 */
export function formatShortDate(dateString: string): string {
  const date = parseLocalDate(dateString);
  const dayName = SHORT_DAYS_OF_WEEK[date.getDay() === 0 ? 6 : date.getDay() - 1];
  const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${dayName}, ${shortMonths[date.getMonth()]} ${date.getDate()}`;
}

/**
 * Formats duration in minutes to human readable string (e.g. "2h 30m", "45m", "0m")
 */
export function formatDurationMinutes(totalMinutes: number): string {
  if (totalMinutes == null || totalMinutes <= 0) {
    return '0m';
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.floor(totalMinutes % 60);

  if (hours > 0 && minutes > 0) {
    return `${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h`;
  }
  return `${minutes}m`;
}

/**
 * Converts hours and minutes into integer minutes.
 */
export function hoursAndMinutesToMinutes(hours: number, minutes: number): number {
  const h = Math.max(0, isNaN(hours) ? 0 : Math.floor(hours));
  const m = Math.max(0, isNaN(minutes) ? 0 : Math.floor(minutes));
  return h * 60 + m;
}

/**
 * Decomposes total integer minutes into { hours, minutes }
 */
export function minutesToHoursAndMinutes(totalMinutes: number): { hours: number; minutes: number } {
  if (!totalMinutes || totalMinutes < 0) {
    return { hours: 0, minutes: 0 };
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return { hours, minutes };
}
