import { COMPLETION_STATUSES, UNFINISHED_REASONS } from '../constants';

export type CompletionStatus = (typeof COMPLETION_STATUSES)[number];
export type UnfinishedReason = (typeof UNFINISHED_REASONS)[number];

export type ThemePreference = 'light' | 'dark' | 'system';

export interface WorkItem {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface WeeklyPlan {
  id: string;
  user_id: string;
  week_start: string; // YYYY-MM-DD (Monday)
  created_at: string;
  updated_at: string;
}

export interface WeeklyPlanItem {
  id: string;
  weekly_plan_id: string;
  work_item_id: string;
  created_at: string;
  work_item?: WorkItem;
}

export interface DailyLog {
  id: string;
  user_id: string;
  work_item_id: string;
  log_date: string; // YYYY-MM-DD
  duration_minutes: number;
  status: CompletionStatus;
  reason: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Combined view model for an activity scheduled for a given date
 */
export interface PlannedActivityRow {
  workItem: WorkItem;
  log: DailyLog | null;
  isPlanned: boolean;
}

/**
 * Calculated completion metrics for a single day
 */
export interface DailyCompletionMetrics {
  date: string; // YYYY-MM-DD
  totalPlannedActivities: number;
  completedActivities: number;
  unfinishedActivities: number;
  inProgressActivities: number;
  notStartedActivities: number;
  totalDurationMinutes: number;
  completionPercentage: number | null; // null if no activities planned
  hasPlannedActivities: boolean;
  unfinishedItems: Array<{
    workItemId: string;
    workItemName: string;
    durationMinutes: number;
    reason: string | null;
    status: CompletionStatus;
  }>;
}

export type ComparisonStatus = 'improved' | 'unchanged' | 'decreased' | 'no_data';

/**
 * Neutral comparison between current day and previous calendar day
 */
export interface PreviousDayComparison {
  currentDate: string; // YYYY-MM-DD
  previousDate: string; // YYYY-MM-DD
  hasPreviousData: boolean;
  currentCompletionPercentage: number | null;
  previousCompletionPercentage: number | null;
  percentagePointDiff: number | null; // e.g. +25.0 or -12.5
  completedActivitiesDiff: number | null; // e.g. +1 or -2
  durationDiffMinutes: number | null; // e.g. +30 or -45
  status: ComparisonStatus;
  previousUnfinishedItems: Array<{
    workItemId: string;
    workItemName: string;
    reason: string | null;
  }>;
}

/**
 * Weekly performance summary
 */
export interface DaySummaryItem {
  date: string; // YYYY-MM-DD
  dayOfWeek: string; // Mon, Tue...
  metrics: DailyCompletionMetrics;
}

export interface WeeklyPerformanceMetrics {
  weekStart: string; // YYYY-MM-DD
  days: DaySummaryItem[];
  averageDailyCompletionPercentage: number | null; // Average of percentages for days with plans
  aggregateCompletionRate: number | null; // (total completed / total planned) * 100
  totalPlannedActivities: number;
  totalCompletedActivities: number;
  totalRecordedMinutes: number;
  daysWithDataCount: number;
  unfinishedSummary: Array<{
    date: string;
    workItemName: string;
    reason: string | null;
    durationMinutes: number;
  }>;
}
