import React from 'react';
import { CheckCircle2, Clock, ListChecks, AlertTriangle } from 'lucide-react';
import { formatDurationMinutes } from '@daymark/shared';
import { useData } from '../../context/DataContext';

export const DailySummaryCard: React.FC = () => {
  const { selectedDayMetrics } = useData();

  const {
    totalPlannedActivities,
    completedActivities,
    unfinishedActivities,
    inProgressActivities,
    totalDurationMinutes,
    completionPercentage,
    hasPlannedActivities
  } = selectedDayMetrics;

  if (!hasPlannedActivities) {
    return (
      <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-5 mb-6">
        <div className="flex items-center space-x-3 text-ink-muted dark:text-gray-400">
          <ListChecks className="w-5 h-5" />
          <span className="text-sm">No planned activities for this date. Visit Weekly Plan to add items.</span>
        </div>
      </div>
    );
  }

  const percentage = completionPercentage ?? 0;

  return (
    <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-5 mb-6 shadow-xs">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
        {/* Big percentage & completion status */}
        <div className="flex items-baseline space-x-3">
          <span className="text-3xl font-serif font-bold tracking-tight text-ink-primary dark:text-white">
            {percentage}%
          </span>
          <span className="text-sm text-ink-secondary dark:text-gray-400 font-medium">
            Daily Completion
          </span>
        </div>

        {/* Counts & Time */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center space-x-1.5 bg-paper-bg dark:bg-charcoal-bg px-2.5 py-1.5 rounded-lg border border-paper-border dark:border-charcoal-border">
            <CheckCircle2 className="w-3.5 h-3.5 text-status-completed" />
            <span className="text-ink-secondary dark:text-gray-400">Completed:</span>
            <span className="font-semibold text-ink-primary dark:text-white">
              {completedActivities} / {totalPlannedActivities}
            </span>
          </div>

          <div className="flex items-center space-x-1.5 bg-paper-bg dark:bg-charcoal-bg px-2.5 py-1.5 rounded-lg border border-paper-border dark:border-charcoal-border">
            <Clock className="w-3.5 h-3.5 text-accent dark:text-accent-light" />
            <span className="text-ink-secondary dark:text-gray-400">Time Spent:</span>
            <span className="font-semibold text-ink-primary dark:text-white">
              {formatDurationMinutes(totalDurationMinutes)}
            </span>
          </div>

          {unfinishedActivities > 0 && (
            <div className="flex items-center space-x-1.5 bg-status-incompleteBg/60 text-status-incomplete px-2.5 py-1.5 rounded-lg border border-amber-200/50 dark:border-amber-900/30">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span className="font-medium">
                {unfinishedActivities} unfinished
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-paper-subtle dark:bg-charcoal-subtle h-2.5 rounded-full overflow-hidden border border-paper-border dark:border-charcoal-border">
        <div
          className={`h-full transition-all duration-300 ease-out ${
            percentage === 100
              ? 'bg-status-completed'
              : percentage >= 50
              ? 'bg-accent dark:bg-accent-light'
              : 'bg-stone-500 dark:bg-gray-400'
          }`}
          style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
        />
      </div>
    </div>
  );
};

