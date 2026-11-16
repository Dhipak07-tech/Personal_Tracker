import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  HelpCircle,
  Clock,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { formatDurationMinutes, formatShortDate } from '@daymark/shared';
import { useData } from '../../context/DataContext';

export const PreviousDayComparisonCard: React.FC = () => {
  const { previousDayComparison } = useData();

  const {
    previousDate,
    hasPreviousData,
    currentCompletionPercentage,
    previousCompletionPercentage,
    percentagePointDiff,
    completedActivitiesDiff,
    durationDiffMinutes,
    status,
    previousUnfinishedItems
  } = previousDayComparison;

  if (!hasPreviousData) {
    return (
      <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-4 text-xs text-ink-secondary dark:text-gray-400 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <HelpCircle className="w-4 h-4 text-ink-muted" />
          <span>No previous day data ({formatShortDate(previousDate)}) to compare against.</span>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-paper-subtle dark:bg-charcoal-subtle text-ink-muted text-[11px]">
          No previous-day data
        </span>
      </div>
    );
  }

  // Determine badge styling for status
  let badgeText = 'Unchanged';
  let badgeColor = 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300';
  let Icon = Minus;

  if (status === 'improved') {
    badgeText = 'Improved';
    badgeColor = 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50';
    Icon = TrendingUp;
  } else if (status === 'decreased') {
    badgeText = 'Decreased';
    badgeColor = 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50';
    Icon = TrendingDown;
  }

  const sign = (val: number | null) => {
    if (val === null || val === 0) return '';
    return val > 0 ? `+${val}` : `${val}`;
  };

  const formatDeltaDuration = (minutes: number | null) => {
    if (minutes === null || minutes === 0) return '0m';
    const absStr = formatDurationMinutes(Math.abs(minutes));
    return minutes > 0 ? `+${absStr}` : `-${absStr}`;
  };

  return (
    <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-4 mb-6 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 pb-2.5 border-b border-paper-border dark:border-charcoal-border">
        <div className="flex items-center space-x-2">
          <span className="font-serif font-medium text-sm text-ink-primary dark:text-white">
            Comparison with Previous Day
          </span>
          <span className="text-xs text-ink-secondary dark:text-gray-400">
            ({formatShortDate(previousDate)})
          </span>
        </div>

        <div className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium self-start sm:self-auto ${badgeColor}`}>
          <Icon className="w-3.5 h-3.5" />
          <span>{badgeText}</span>
        </div>
      </div>

      {/* Comparison Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs mb-3">
        {/* Completion Percentage Change */}
        <div className="p-2.5 rounded-lg bg-paper-bg dark:bg-charcoal-bg border border-paper-border dark:border-charcoal-border">
          <div className="text-ink-secondary dark:text-gray-400 mb-1">Completion Difference</div>
          <div className="flex items-baseline space-x-2">
            <span className="text-base font-semibold text-ink-primary dark:text-white">
              {sign(percentagePointDiff)} pp
            </span>
            <span className="text-ink-muted dark:text-gray-500">
              ({previousCompletionPercentage}% → {currentCompletionPercentage}%)
            </span>
          </div>
        </div>

        {/* Completed Activities Difference */}
        <div className="p-2.5 rounded-lg bg-paper-bg dark:bg-charcoal-bg border border-paper-border dark:border-charcoal-border">
          <div className="text-ink-secondary dark:text-gray-400 mb-1">Completed Activities</div>
          <div className="flex items-baseline space-x-2">
            <span className="text-base font-semibold text-ink-primary dark:text-white">
              {sign(completedActivitiesDiff)}
            </span>
            <span className="text-ink-muted dark:text-gray-500">
              {completedActivitiesDiff && completedActivitiesDiff > 0 ? 'more activities' : 'difference'}
            </span>
          </div>
        </div>

        {/* Time Spent Difference */}
        <div className="p-2.5 rounded-lg bg-paper-bg dark:bg-charcoal-bg border border-paper-border dark:border-charcoal-border">
          <div className="text-ink-secondary dark:text-gray-400 mb-1">Time Spent Difference</div>
          <div className="flex items-baseline space-x-2">
            <span className="text-base font-semibold text-ink-primary dark:text-white">
              {formatDeltaDuration(durationDiffMinutes)}
            </span>
            <span className="text-ink-muted dark:text-gray-500">recorded time</span>
          </div>
        </div>
      </div>

      {/* Previous day unfinished activities if any */}
      {previousUnfinishedItems.length > 0 && (
        <div className="mt-3 pt-2.5 border-t border-paper-border dark:border-charcoal-border/50">
          <div className="text-xs text-ink-secondary dark:text-gray-400 mb-1.5 flex items-center space-x-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-status-incomplete" />
            <span className="font-medium">Unfinished work from {formatShortDate(previousDate)}:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {previousUnfinishedItems.map((item) => (
              <div
                key={item.workItemId}
                className="text-[11px] px-2.5 py-1 rounded-md bg-amber-50/60 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 border border-amber-200/50 dark:border-amber-900/30 flex items-center space-x-1.5"
              >
                <span className="font-medium">{item.workItemName}</span>
                {item.reason && (
                  <span className="opacity-75 italic">({item.reason})</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

