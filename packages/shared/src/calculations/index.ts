import {
  DailyCompletionMetrics,
  DailyLog,
  PreviousDayComparison,
  WeeklyPerformanceMetrics,
  WorkItem,
  DaySummaryItem,
  ComparisonStatus
} from '../types';
import { SHORT_DAYS_OF_WEEK } from '../constants';
import { parseLocalDate, getPreviousDay } from '../date-utils';

/**
 * Calculates daily metrics for a given date given planned work items and logs.
 * Only unique work items that are in plannedWorkItems count towards completion percentage.
 * Deduplicates activities if the same activity is associated with multiple plans on the same date.
 */
export function calculateDailyMetrics(
  date: string,
  plannedWorkItems: WorkItem[],
  logs: DailyLog[]
): DailyCompletionMetrics {
  // Deduplicate planned work items by id
  const plannedMap = new Map<string, WorkItem>();
  for (const item of plannedWorkItems) {
    if (item && item.id) {
      plannedMap.set(item.id, item);
    }
  }
  const uniquePlanned = Array.from(plannedMap.values());

  // Map logs for the specific date
  const logMap = new Map<string, DailyLog>();
  for (const log of logs) {
    if (log.log_date === date) {
      logMap.set(log.work_item_id, log);
    }
  }

  let completedCount = 0;
  let unfinishedCount = 0;
  let inProgressCount = 0;
  let notStartedCount = 0;
  let totalDurationMinutes = 0;

  const unfinishedItems: DailyCompletionMetrics['unfinishedItems'] = [];

  // Iterate strictly over deduplicated planned items
  for (const item of uniquePlanned) {
    const log = logMap.get(item.id);
    const duration = log && log.duration_minutes >= 0 ? log.duration_minutes : 0;
    totalDurationMinutes += duration;

    const status = log?.status || 'not_started';

    if (status === 'completed') {
      completedCount++;
    } else if (status === 'not_completed') {
      unfinishedCount++;
      unfinishedItems.push({
        workItemId: item.id,
        workItemName: item.name,
        durationMinutes: duration,
        reason: log?.reason || null,
        status: 'not_completed'
      });
    } else if (status === 'in_progress') {
      inProgressCount++;
      unfinishedItems.push({
        workItemId: item.id,
        workItemName: item.name,
        durationMinutes: duration,
        reason: log?.reason || null,
        status: 'in_progress'
      });
    } else {
      notStartedCount++;
    }
  }

  // Also include time from any logs on this date that might be unplanned,
  // but DO NOT count them in completion percentage
  for (const log of logs) {
    if (log.log_date === date && !plannedMap.has(log.work_item_id)) {
      if (log.duration_minutes > 0) {
        totalDurationMinutes += log.duration_minutes;
      }
    }
  }

  const totalPlanned = uniquePlanned.length;
  const hasPlanned = totalPlanned > 0;
  
  // Rule: Completion Percentage = (Completed Planned Activities / Total Planned Activities) * 100
  // If no activities are planned, show null (not applicable / empty state)
  const completionPercentage = hasPlanned
    ? Math.round((completedCount / totalPlanned) * 100 * 10) / 10
    : null;

  return {
    date,
    totalPlannedActivities: totalPlanned,
    completedActivities: completedCount,
    unfinishedActivities: unfinishedCount,
    inProgressActivities: inProgressCount,
    notStartedActivities: notStartedCount,
    totalDurationMinutes,
    completionPercentage,
    hasPlannedActivities: hasPlanned,
    unfinishedItems
  };
}

/**
 * Calculates previous day comparison between current day and previous calendar day.
 */
export function calculatePreviousDayComparison(
  currentMetrics: DailyCompletionMetrics,
  previousMetrics: DailyCompletionMetrics | null
): PreviousDayComparison {
  const previousDate = getPreviousDay(currentMetrics.date);

  // If previous day has no data or no planned activities, do not interpret as zero performance
  if (
    !previousMetrics ||
    !previousMetrics.hasPlannedActivities ||
    previousMetrics.completionPercentage === null
  ) {
    return {
      currentDate: currentMetrics.date,
      previousDate,
      hasPreviousData: false,
      currentCompletionPercentage: currentMetrics.completionPercentage,
      previousCompletionPercentage: null,
      percentagePointDiff: null,
      completedActivitiesDiff: null,
      durationDiffMinutes: null,
      status: 'no_data',
      previousUnfinishedItems: []
    };
  }

  // If current day has no planned activities
  if (!currentMetrics.hasPlannedActivities || currentMetrics.completionPercentage === null) {
    return {
      currentDate: currentMetrics.date,
      previousDate,
      hasPreviousData: true,
      currentCompletionPercentage: null,
      previousCompletionPercentage: previousMetrics.completionPercentage,
      percentagePointDiff: null,
      completedActivitiesDiff: null,
      durationDiffMinutes: currentMetrics.totalDurationMinutes - previousMetrics.totalDurationMinutes,
      status: 'no_data',
      previousUnfinishedItems: previousMetrics.unfinishedItems.map((u) => ({
        workItemId: u.workItemId,
        workItemName: u.workItemName,
        reason: u.reason
      }))
    };
  }

  const percentagePointDiff =
    Math.round((currentMetrics.completionPercentage - previousMetrics.completionPercentage) * 10) / 10;
  const completedActivitiesDiff =
    currentMetrics.completedActivities - previousMetrics.completedActivities;
  const durationDiffMinutes =
    currentMetrics.totalDurationMinutes - previousMetrics.totalDurationMinutes;

  let status: ComparisonStatus = 'unchanged';
  if (percentagePointDiff > 0) {
    status = 'improved';
  } else if (percentagePointDiff < 0) {
    status = 'decreased';
  } else {
    // If completion percentage is identical, check if completed activities improved
    if (completedActivitiesDiff > 0) {
      status = 'improved';
    } else if (completedActivitiesDiff < 0) {
      status = 'decreased';
    } else {
      status = 'unchanged';
    }
  }

  const previousUnfinishedItems = previousMetrics.unfinishedItems.map((u) => ({
    workItemId: u.workItemId,
    workItemName: u.workItemName,
    reason: u.reason
  }));

  return {
    currentDate: currentMetrics.date,
    previousDate,
    hasPreviousData: true,
    currentCompletionPercentage: currentMetrics.completionPercentage,
    previousCompletionPercentage: previousMetrics.completionPercentage,
    percentagePointDiff,
    completedActivitiesDiff,
    durationDiffMinutes,
    status,
    previousUnfinishedItems
  };
}

export type PlannedItemsInput =
  | WorkItem[]
  | Record<string, WorkItem[]>
  | Map<string, WorkItem[]>
  | ((date: string) => WorkItem[]);

/**
 * Calculates weekly performance metrics across the 7 days of the week.
 * Supports date-based scheduled activities per day or fallback array.
 */
export function calculateWeeklyPerformance(
  weekStart: string,
  weekDays: string[],
  plannedWorkItemsInput: PlannedItemsInput,
  logs: DailyLog[]
): WeeklyPerformanceMetrics {
  const days: DaySummaryItem[] = [];
  let sumOfPercentages = 0;
  let countOfDaysWithPercentage = 0;
  let totalPlannedAcrossWeek = 0;
  let totalCompletedAcrossWeek = 0;
  let totalRecordedMinutes = 0;
  const unfinishedSummary: WeeklyPerformanceMetrics['unfinishedSummary'] = [];

  const resolvePlannedForDate = (dateStr: string): WorkItem[] => {
    if (typeof plannedWorkItemsInput === 'function') {
      return plannedWorkItemsInput(dateStr) || [];
    }
    if (plannedWorkItemsInput instanceof Map) {
      return plannedWorkItemsInput.get(dateStr) || [];
    }
    if (Array.isArray(plannedWorkItemsInput)) {
      return plannedWorkItemsInput;
    }
    if (typeof plannedWorkItemsInput === 'object' && plannedWorkItemsInput !== null) {
      return (plannedWorkItemsInput as Record<string, WorkItem[]>)[dateStr] || [];
    }
    return [];
  };

  for (const dateStr of weekDays) {
    const d = parseLocalDate(dateStr);
    const dayOfWeek = SHORT_DAYS_OF_WEEK[d.getDay() === 0 ? 6 : d.getDay() - 1];
    const plannedForDay = resolvePlannedForDate(dateStr);
    const metrics = calculateDailyMetrics(dateStr, plannedForDay, logs);

    days.push({
      date: dateStr,
      dayOfWeek,
      metrics
    });

    totalPlannedAcrossWeek += metrics.totalPlannedActivities;
    totalCompletedAcrossWeek += metrics.completedActivities;
    totalRecordedMinutes += metrics.totalDurationMinutes;

    // Daily completion percentage average excludes missing-data days
    if (metrics.completionPercentage !== null) {
      sumOfPercentages += metrics.completionPercentage;
      countOfDaysWithPercentage++;
    }

    // Collect unfinished items for summary
    for (const item of metrics.unfinishedItems) {
      unfinishedSummary.push({
        date: dateStr,
        workItemName: item.workItemName,
        reason: item.reason,
        durationMinutes: item.durationMinutes
      });
    }
  }

  // 1. Average of daily completion percentages (excluding missing-data days)
  const averageDailyCompletionPercentage =
    countOfDaysWithPercentage > 0
      ? Math.round((sumOfPercentages / countOfDaysWithPercentage) * 10) / 10
      : null;

  // 2. Aggregate completion rate across all planned activities in the week
  const aggregateCompletionRate =
    totalPlannedAcrossWeek > 0
      ? Math.round((totalCompletedAcrossWeek / totalPlannedAcrossWeek) * 100 * 10) / 10
      : null;

  return {
    weekStart,
    days,
    averageDailyCompletionPercentage,
    aggregateCompletionRate,
    totalPlannedActivities: totalPlannedAcrossWeek,
    totalCompletedActivities: totalCompletedAcrossWeek,
    totalRecordedMinutes,
    daysWithDataCount: countOfDaysWithPercentage,
    unfinishedSummary
  };
}
