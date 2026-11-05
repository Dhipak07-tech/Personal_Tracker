import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateDailyMetrics,
  calculatePreviousDayComparison,
  calculateWeeklyPerformance
} from '../index';
import {
  getMondayOfWeek,
  getPreviousDay,
  getNextDay,
  formatDurationMinutes,
  hoursAndMinutesToMinutes,
  minutesToHoursAndMinutes
} from '../../date-utils';
import {
  validateDurationMinutes,
  validateWorkItemName,
  validateReason
} from '../../validation';
import { WorkItem, DailyLog } from '../../types';

describe('Daymark Calculations & Business Logic', () => {
  const dummyUser = 'user-123';

  const activities: WorkItem[] = [
    { id: 'item-1', user_id: dummyUser, name: 'Java Development', description: 'Core project', is_archived: false, created_at: '', updated_at: '' },
    { id: 'item-2', user_id: dummyUser, name: 'Dance', description: 'Class', is_archived: false, created_at: '', updated_at: '' },
    { id: 'item-3', user_id: dummyUser, name: 'Reading Book', description: 'Clean Code', is_archived: false, created_at: '', updated_at: '' },
    { id: 'item-4', user_id: dummyUser, name: 'College Work', description: 'Assignments', is_archived: false, created_at: '', updated_at: '' }
  ];

  it('calculates 75% completion for 3 completed out of 4 planned items (Scenario from Section 8)', () => {
    const mondayLogs: DailyLog[] = [
      {
        id: 'log-1',
        user_id: dummyUser,
        work_item_id: 'item-1', // Java Development
        log_date: '2026-11-02',
        duration_minutes: 120, // 2 hours
        status: 'completed',
        reason: null,
        notes: null,
        created_at: '',
        updated_at: ''
      },
      {
        id: 'log-2',
        user_id: dummyUser,
        work_item_id: 'item-2', // Dance
        log_date: '2026-11-02',
        duration_minutes: 0,
        status: 'not_completed',
        reason: 'Unexpected work',
        notes: null,
        created_at: '',
        updated_at: ''
      },
      {
        id: 'log-3',
        user_id: dummyUser,
        work_item_id: 'item-3', // Reading Book
        log_date: '2026-11-02',
        duration_minutes: 60, // 1 hour
        status: 'completed',
        reason: null,
        notes: null,
        created_at: '',
        updated_at: ''
      },
      {
        id: 'log-4',
        user_id: dummyUser,
        work_item_id: 'item-4', // College Work
        log_date: '2026-11-02',
        duration_minutes: 30, // 30 minutes
        status: 'completed',
        reason: null,
        notes: null,
        created_at: '',
        updated_at: ''
      }
    ];

    const metrics = calculateDailyMetrics('2026-11-02', activities, mondayLogs);

    assert.strictEqual(metrics.totalPlannedActivities, 4);
    assert.strictEqual(metrics.completedActivities, 3);
    assert.strictEqual(metrics.unfinishedActivities, 1);
    assert.strictEqual(metrics.totalDurationMinutes, 210); // 120 + 0 + 60 + 30 = 210 mins (3h 30m)
    assert.strictEqual(metrics.completionPercentage, 75);
    assert.strictEqual(metrics.unfinishedItems.length, 1);
    assert.strictEqual(metrics.unfinishedItems[0].workItemName, 'Dance');
    assert.strictEqual(metrics.unfinishedItems[0].reason, 'Unexpected work');
  });

  it('keeps Tuesday records independent and calculates 100% completion with +25 percentage point improvement', () => {
    const mondayLogs: DailyLog[] = [
      { id: '1', user_id: dummyUser, work_item_id: 'item-1', log_date: '2026-11-02', duration_minutes: 120, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' },
      { id: '2', user_id: dummyUser, work_item_id: 'item-2', log_date: '2026-11-02', duration_minutes: 0, status: 'not_completed', reason: 'Fatigue', notes: null, created_at: '', updated_at: '' },
      { id: '3', user_id: dummyUser, work_item_id: 'item-3', log_date: '2026-11-02', duration_minutes: 60, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' },
      { id: '4', user_id: dummyUser, work_item_id: 'item-4', log_date: '2026-11-02', duration_minutes: 30, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' }
    ];

    const tuesdayLogs: DailyLog[] = [
      { id: '5', user_id: dummyUser, work_item_id: 'item-1', log_date: '2026-11-03', duration_minutes: 90, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' },
      { id: '6', user_id: dummyUser, work_item_id: 'item-2', log_date: '2026-11-03', duration_minutes: 60, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' },
      { id: '7', user_id: dummyUser, work_item_id: 'item-3', log_date: '2026-11-03', duration_minutes: 45, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' },
      { id: '8', user_id: dummyUser, work_item_id: 'item-4', log_date: '2026-11-03', duration_minutes: 45, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' }
    ];

    const mondayMetrics = calculateDailyMetrics('2026-11-02', activities, mondayLogs);
    const tuesdayMetrics = calculateDailyMetrics('2026-11-03', activities, tuesdayLogs);

    assert.strictEqual(tuesdayMetrics.completionPercentage, 100);
    assert.strictEqual(tuesdayMetrics.completedActivities, 4);
    assert.strictEqual(tuesdayMetrics.totalDurationMinutes, 240); // 4 hours

    const comparison = calculatePreviousDayComparison(tuesdayMetrics, mondayMetrics);
    assert.strictEqual(comparison.hasPreviousData, true);
    assert.strictEqual(comparison.currentCompletionPercentage, 100);
    assert.strictEqual(comparison.previousCompletionPercentage, 75);
    assert.strictEqual(comparison.percentagePointDiff, 25);
    assert.strictEqual(comparison.completedActivitiesDiff, 1);
    assert.strictEqual(comparison.durationDiffMinutes, 30); // 240 - 210 = 30 mins
    assert.strictEqual(comparison.status, 'improved');
    assert.strictEqual(comparison.previousUnfinishedItems.length, 1);
    assert.strictEqual(comparison.previousUnfinishedItems[0].workItemName, 'Dance');
    assert.strictEqual(comparison.previousUnfinishedItems[0].reason, 'Fatigue');
  });

  it('handles zero planned activities without errors or division by zero', () => {
    const metrics = calculateDailyMetrics('2026-11-04', [], []);
    assert.strictEqual(metrics.totalPlannedActivities, 0);
    assert.strictEqual(metrics.completedActivities, 0);
    assert.strictEqual(metrics.completionPercentage, null);
    assert.strictEqual(metrics.hasPlannedActivities, false);
  });

  it('handles missing previous-day data gracefully and marks status as no_data', () => {
    const mondayMetrics = calculateDailyMetrics('2026-11-02', activities, []);
    const comparison = calculatePreviousDayComparison(mondayMetrics, null);

    assert.strictEqual(comparison.hasPreviousData, false);
    assert.strictEqual(comparison.previousCompletionPercentage, null);
    assert.strictEqual(comparison.percentagePointDiff, null);
    assert.strictEqual(comparison.status, 'no_data');
  });

  it('correctly calculates weekly average excluding missing days vs aggregate rate', () => {
    const weekStart = '2026-11-02';
    const weekDays = [
      '2026-11-02', // Mon: 75% (3/4)
      '2026-11-03', // Tue: 100% (4/4)
      '2026-11-04', // Wed: 50% (2/4)
      '2026-11-05', // Thu: no logs (0/4 -> 0%)
      '2026-11-06', // Fri: no logs
      '2026-11-07', // Sat: no logs
      '2026-11-08'  // Sun: no logs
    ];

    const logs: DailyLog[] = [
      // Mon: 3 completed
      { id: '1', user_id: dummyUser, work_item_id: 'item-1', log_date: '2026-11-02', duration_minutes: 60, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' },
      { id: '2', user_id: dummyUser, work_item_id: 'item-2', log_date: '2026-11-02', duration_minutes: 60, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' },
      { id: '3', user_id: dummyUser, work_item_id: 'item-3', log_date: '2026-11-02', duration_minutes: 60, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' },
      { id: '4', user_id: dummyUser, work_item_id: 'item-4', log_date: '2026-11-02', duration_minutes: 0, status: 'not_completed', reason: 'Time', notes: null, created_at: '', updated_at: '' },
      // Tue: 4 completed
      { id: '5', user_id: dummyUser, work_item_id: 'item-1', log_date: '2026-11-03', duration_minutes: 60, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' },
      { id: '6', user_id: dummyUser, work_item_id: 'item-2', log_date: '2026-11-03', duration_minutes: 60, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' },
      { id: '7', user_id: dummyUser, work_item_id: 'item-3', log_date: '2026-11-03', duration_minutes: 60, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' },
      { id: '8', user_id: dummyUser, work_item_id: 'item-4', log_date: '2026-11-03', duration_minutes: 60, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' }
    ];

    const weekly = calculateWeeklyPerformance(weekStart, weekDays, activities, logs);

    assert.strictEqual(weekly.totalPlannedActivities, 28); // 4 items * 7 days
    assert.strictEqual(weekly.totalCompletedActivities, 7); // 3 (Mon) + 4 (Tue)
    // Aggregate = (7 / 28) * 100 = 25%
    assert.strictEqual(weekly.aggregateCompletionRate, 25);
  });

  it('validates duration rejects negative numbers and non-integers', () => {
    assert.strictEqual(validateDurationMinutes(-5).isValid, false);
    assert.strictEqual(validateDurationMinutes(12.5).isValid, false);
    assert.strictEqual(validateDurationMinutes(0).isValid, true);
    assert.strictEqual(validateDurationMinutes(120).isValid, true);
  });

  it('validates work item name requirements', () => {
    assert.strictEqual(validateWorkItemName('').isValid, false);
    assert.strictEqual(validateWorkItemName('   ').isValid, false);
    assert.strictEqual(validateWorkItemName('Java Development').isValid, true);
  });

  it('validates reasons for incomplete work', () => {
    assert.strictEqual(validateReason('not_completed', '').isValid, false);
    assert.strictEqual(validateReason('not_completed', '   ').isValid, false);
    assert.strictEqual(validateReason('not_completed', 'Lack of time').isValid, true);
    assert.strictEqual(validateReason('completed', null).isValid, true);
  });

  it('formats duration correctly', () => {
    assert.strictEqual(formatDurationMinutes(0), '0m');
    assert.strictEqual(formatDurationMinutes(30), '30m');
    assert.strictEqual(formatDurationMinutes(60), '1h');
    assert.strictEqual(formatDurationMinutes(150), '2h 30m');
    assert.deepStrictEqual(minutesToHoursAndMinutes(150), { hours: 2, minutes: 30 });
    assert.strictEqual(hoursAndMinutesToMinutes(2, 30), 150);
  });

  it('calculates Monday of week correctly without timezone shifts', () => {
    // 2026-11-05 is a Thursday -> Monday should be 2026-11-02
    assert.strictEqual(getMondayOfWeek('2026-11-05'), '2026-11-02');
    // 2026-11-08 is a Sunday -> Monday should be 2026-11-02
    assert.strictEqual(getMondayOfWeek('2026-11-08'), '2026-11-02');
    // 2026-11-02 is a Monday -> Monday should be 2026-11-02
    assert.strictEqual(getMondayOfWeek('2026-11-02'), '2026-11-02');
    assert.strictEqual(getPreviousDay('2026-11-02'), '2026-11-01');
    assert.strictEqual(getNextDay('2026-11-02'), '2026-11-03');
  });
});
