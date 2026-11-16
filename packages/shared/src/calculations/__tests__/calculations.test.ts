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
  minutesToHoursAndMinutes,
  getDateRange,
  isDateInRange
} from '../../date-utils';
import {
  validateDurationMinutes,
  validateWorkItemName,
  validateReason,
  validateDateRange,
  validatePlanName,
  validateCompletionDuration
} from '../../validation';
import { WorkItem, DailyLog } from '../../types';

describe('Daymark Calculations & Completion Validation Logic', () => {
  const dummyUser = 'user-123';

  const activities: WorkItem[] = [
    { id: 'item-1', user_id: dummyUser, name: 'Java Development', description: 'Core project', is_archived: false, created_at: '', updated_at: '' },
    { id: 'item-2', user_id: dummyUser, name: 'Dance', description: 'Class', is_archived: false, created_at: '', updated_at: '' },
    { id: 'item-3', user_id: dummyUser, name: 'Reading Book', description: 'Clean Code', is_archived: false, created_at: '', updated_at: '' },
    { id: 'item-4', user_id: dummyUser, name: 'College Work', description: 'Assignments', is_archived: false, created_at: '', updated_at: '' }
  ];

  it('validates completion duration according to Section 3 rules', () => {
    // Valid cases from prompt table
    assert.strictEqual(validateCompletionDuration(2, 0).isValid, true);
    assert.strictEqual(validateCompletionDuration('2', '0').isValid, true);
    assert.strictEqual(validateCompletionDuration(0, 45).isValid, true);
    assert.strictEqual(validateCompletionDuration('0', '45').isValid, true);
    assert.strictEqual(validateCompletionDuration(1, 30).isValid, true);

    // Invalid cases from prompt table
    assert.strictEqual(validateCompletionDuration(0, 0).isValid, false);
    assert.strictEqual(validateCompletionDuration('0', '0').isValid, false);
    assert.strictEqual(validateCompletionDuration('', '').isValid, false);
    assert.strictEqual(validateCompletionDuration(-1, 0).isValid, false);
    assert.strictEqual(validateCompletionDuration('-1', '0').isValid, false);
    assert.strictEqual(validateCompletionDuration(0, 75).isValid, false);
    assert.strictEqual(validateCompletionDuration(1, -15).isValid, false);
    assert.strictEqual(validateCompletionDuration(1.5, 0).isValid, false);
    assert.strictEqual(validateCompletionDuration(0, 12.5).isValid, false);
  });

  it('calculates 75% completion for 3 completed out of 4 planned items', () => {
    const mondayLogs: DailyLog[] = [
      { id: 'log-1', user_id: dummyUser, work_item_id: 'item-1', log_date: '2026-11-13', duration_minutes: 120, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' },
      { id: 'log-2', user_id: dummyUser, work_item_id: 'item-2', log_date: '2026-11-13', duration_minutes: 0, status: 'not_completed', reason: 'Unexpected work', notes: null, created_at: '', updated_at: '' },
      { id: 'log-3', user_id: dummyUser, work_item_id: 'item-3', log_date: '2026-11-13', duration_minutes: 60, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' },
      { id: 'log-4', user_id: dummyUser, work_item_id: 'item-4', log_date: '2026-11-13', duration_minutes: 30, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' }
    ];

    const metrics = calculateDailyMetrics('2026-11-13', activities, mondayLogs);

    assert.strictEqual(metrics.totalPlannedActivities, 4);
    assert.strictEqual(metrics.completedActivities, 3);
    assert.strictEqual(metrics.unfinishedActivities, 1);
    assert.strictEqual(metrics.totalDurationMinutes, 210);
    assert.strictEqual(metrics.completionPercentage, 75);
    assert.strictEqual(metrics.unfinishedItems.length, 1);
    assert.strictEqual(metrics.unfinishedItems[0].workItemName, 'Dance');
  });

  it('deduplicates planned activities if multiple plans schedule the same activity on the same date', () => {
    const duplicateActivities = [activities[0], activities[1], activities[0]];
    const logs: DailyLog[] = [
      { id: 'log-1', user_id: dummyUser, work_item_id: 'item-1', log_date: '2026-11-13', duration_minutes: 60, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' },
      { id: 'log-2', user_id: dummyUser, work_item_id: 'item-2', log_date: '2026-11-13', duration_minutes: 45, status: 'completed', reason: null, notes: null, created_at: '', updated_at: '' }
    ];

    const metrics = calculateDailyMetrics('2026-11-13', duplicateActivities, logs);
    assert.strictEqual(metrics.totalPlannedActivities, 2);
    assert.strictEqual(metrics.completedActivities, 2);
    assert.strictEqual(metrics.completionPercentage, 100);
  });

  it('generates date range correctly for date range plans', () => {
    const dates = getDateRange('2026-11-13', '2026-11-20');
    assert.strictEqual(dates.length, 8);
    assert.strictEqual(dates[0], '2026-11-13');
    assert.strictEqual(dates[7], '2026-11-20');
  });

  it('validates date range rejects end date earlier than start date', () => {
    const invalid = validateDateRange('2026-11-20', '2026-11-13');
    assert.strictEqual(invalid.isValid, false);
    assert.strictEqual(invalid.error, 'End date cannot be earlier than start date.');

    const valid = validateDateRange('2026-11-13', '2026-11-20');
    assert.strictEqual(valid.isValid, true);
  });
});
