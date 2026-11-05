import React from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Calendar as CalendarIcon, ArrowRight } from 'lucide-react';
import { formatFullDate, WorkItem } from '@daymark/shared';
import { useData } from '../context/DataContext';
import { WeekHeader } from '../components/Calendar/WeekHeader';
import { DailySummaryCard } from '../components/Calendar/DailySummaryCard';
import { PreviousDayComparisonCard } from '../components/Calendar/PreviousDayComparisonCard';
import { DayActivityCard } from '../components/Calendar/DayActivityCard';

export const CalendarPage: React.FC = () => {
  const {
    selectedDate,
    plannedItems,
    dailyLogs,
    loading
  } = useData();

  const fullDateLabel = formatFullDate(selectedDate);

  // Map logs for the selected date
  const logsMap = new Map();
  for (const log of dailyLogs) {
    if (log.log_date === selectedDate) {
      logsMap.set(log.work_item_id, log);
    }
  }

  return (
    <div className="flex flex-col min-h-full">
      {/* Week Header */}
      <WeekHeader />

      {/* Main Content Area */}
      <div className="flex-1 p-4 md:p-8 max-w-5xl mx-auto w-full">
        {/* Selected Date Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-gray-400">
              Selected Day
            </span>
            <h1 className="font-serif text-2xl font-bold text-ink-primary dark:text-white tracking-tight">
              {fullDateLabel}
            </h1>
          </div>

          <Link
            to="/weekly-plan"
            className="inline-flex items-center space-x-1.5 text-xs font-medium text-accent dark:text-gray-300 hover:underline self-start sm:self-auto"
          >
            <span>Manage Weekly Plan</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Daily Summary Card (Section 8: Completion Percentage) */}
        <DailySummaryCard />

        {/* Previous Day Comparison (Section 9: Comparison) */}
        <PreviousDayComparisonCard />

        {/* Planned Activities Section */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-serif text-lg font-semibold text-ink-primary dark:text-white">
              Planned Activities
            </h2>
            <span className="text-xs text-ink-secondary dark:text-gray-400">
              {plannedItems.length} {plannedItems.length === 1 ? 'activity' : 'activities'} scheduled
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-24 rounded-xl bg-paper-subtle dark:bg-charcoal-subtle animate-pulse"
                />
              ))}
            </div>
          ) : plannedItems.length === 0 ? (
            <div className="text-center py-12 px-4 rounded-xl border border-dashed border-paper-border dark:border-charcoal-border bg-paper-card dark:bg-charcoal-card">
              <CalendarIcon className="w-10 h-10 mx-auto text-ink-muted mb-3 opacity-60" />
              <h3 className="font-serif font-medium text-ink-primary dark:text-white text-base mb-1">
                No activities planned for this week
              </h3>
              <p className="text-xs text-ink-secondary dark:text-gray-400 max-w-sm mx-auto mb-4">
                Plan your work activities in the Weekly Plan module to track daily progress, duration, and completion.
              </p>
              <Link
                to="/weekly-plan"
                className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-accent text-white text-xs font-medium hover:bg-accent-hover transition-colors shadow-xs"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Configure Weekly Plan</span>
              </Link>
            </div>
          ) : (
            <div>
              {plannedItems.map((item: WorkItem) => {
                const log = logsMap.get(item.id) || null;
                return (
                  <DayActivityCard
                    key={`${selectedDate}-${item.id}`}
                    item={item}
                    log={log}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
