import React from 'react';
import {
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  BarChart3
} from 'lucide-react';
import {
  formatDurationMinutes,
  formatShortDate,
  parseLocalDate,
  DaySummaryItem
} from '@daymark/shared';
import { useData } from '../context/DataContext';

export const PerformancePage: React.FC = () => {
  const {
    selectedWeekStart,
    weeklyPerformance,
    navigateToPreviousWeek,
    navigateToNextWeek,
    navigateToToday,
    setSelectedDate
  } = useData();

  const {
    days,
    averageDailyCompletionPercentage,
    aggregateCompletionRate,
    totalPlannedActivities,
    totalCompletedActivities,
    totalRecordedMinutes,
    daysWithDataCount,
    unfinishedSummary
  } = weeklyPerformance;

  const startDay = parseLocalDate(selectedWeekStart);
  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  const weekLabel = `Week of ${monthNames[startDay.getMonth()]} ${startDay.getDate()}, ${startDay.getFullYear()}`;

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-paper-border dark:border-charcoal-border">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-gray-400">
            Performance Summary
          </span>
          <h1 className="font-serif text-2xl font-bold text-ink-primary dark:text-white tracking-tight">
            {weekLabel}
          </h1>
          <p className="text-xs text-ink-secondary dark:text-gray-400 mt-0.5">
            Clear, honest metrics for your weekly planned work and time spent.
          </p>
        </div>

        <div className="flex items-center space-x-2 self-start sm:self-auto">
          <button
            onClick={navigateToToday}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-paper-border dark:border-charcoal-border hover:bg-paper-subtle dark:hover:bg-charcoal-subtle text-ink-primary dark:text-gray-200 transition-colors"
          >
            Current Week
          </button>
          <div className="flex items-center border border-paper-border dark:border-charcoal-border rounded-lg overflow-hidden bg-paper-bg dark:bg-charcoal-bg">
            <button
              onClick={navigateToPreviousWeek}
              className="p-1.5 hover:bg-paper-card dark:hover:bg-charcoal-card text-ink-secondary dark:text-gray-400 hover:text-ink-primary dark:hover:text-white transition-colors"
              title="Previous Week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="w-[1px] h-4 bg-paper-border dark:border-charcoal-border" />
            <button
              onClick={navigateToNextWeek}
              className="p-1.5 hover:bg-paper-card dark:hover:bg-charcoal-card text-ink-secondary dark:text-gray-400 hover:text-ink-primary dark:hover:text-white transition-colors"
              title="Next Week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Primary Key Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {/* Weekly Daily Average */}
        <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-5 shadow-xs">
          <span className="text-xs font-medium text-ink-secondary dark:text-gray-400 block mb-1">
            Daily Average Completion
          </span>
          <div className="text-2xl font-serif font-bold text-ink-primary dark:text-white">
            {averageDailyCompletionPercentage !== null ? `${averageDailyCompletionPercentage}%` : '—'}
          </div>
          <span className="text-[11px] text-ink-muted dark:text-gray-500 mt-1 block">
            Across {daysWithDataCount} days with saved records
          </span>
        </div>

        {/* Aggregate Completion Rate */}
        <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-5 shadow-xs">
          <span className="text-xs font-medium text-ink-secondary dark:text-gray-400 block mb-1">
            Aggregate Completion Rate
          </span>
          <div className="text-2xl font-serif font-bold text-accent dark:text-accent-light">
            {aggregateCompletionRate !== null ? `${aggregateCompletionRate}%` : '—'}
          </div>
          <span className="text-[11px] text-ink-muted dark:text-gray-500 mt-1 block">
            {totalCompletedActivities} completed / {totalPlannedActivities} planned
          </span>
        </div>

        {/* Total Time Recorded */}
        <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-5 shadow-xs">
          <span className="text-xs font-medium text-ink-secondary dark:text-gray-400 block mb-1">
            Total Time Spent
          </span>
          <div className="text-2xl font-serif font-bold text-ink-primary dark:text-white">
            {formatDurationMinutes(totalRecordedMinutes)}
          </div>
          <span className="text-[11px] text-ink-muted dark:text-gray-500 mt-1 block">
            Recorded across planned work
          </span>
        </div>

        {/* Completed Activities */}
        <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-5 shadow-xs">
          <span className="text-xs font-medium text-ink-secondary dark:text-gray-400 block mb-1">
            Completed Activities
          </span>
          <div className="text-2xl font-serif font-bold text-status-completed">
            {totalCompletedActivities}
          </div>
          <span className="text-[11px] text-ink-muted dark:text-gray-500 mt-1 block">
            Planned tasks finished
          </span>
        </div>
      </div>

      {/* Minimal Weekly Trend Chart */}
      <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-6 shadow-xs mb-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="font-serif font-semibold text-base text-ink-primary dark:text-white">
              Daily Completion Trend
            </h2>
            <p className="text-xs text-ink-secondary dark:text-gray-400">
              Monday through Sunday performance visualization.
            </p>
          </div>
          <BarChart3 className="w-5 h-5 text-ink-muted" />
        </div>

        {/* Clean SVG Bar Chart */}
        <div className="h-44 flex items-end justify-between gap-3 pt-6 pb-2 border-b border-paper-border dark:border-charcoal-border px-2">
          {days.map((d: DaySummaryItem) => {
            const hasData = d.metrics.completionPercentage !== null;
            const pct = d.metrics.completionPercentage || 0;
            const heightPercent = hasData ? Math.max(8, pct) : 0;

            return (
              <div
                key={d.date}
                className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer"
                onClick={() => setSelectedDate(d.date)}
              >
                {/* Tooltip on hover */}
                <div className="opacity-0 group-hover:opacity-100 transition-opacity text-[11px] font-medium text-ink-primary dark:text-white mb-1.5">
                  {hasData ? `${pct}%` : 'No data'}
                </div>

                {/* Bar */}
                <div className="w-full max-w-[40px] bg-paper-subtle dark:bg-charcoal-subtle h-32 rounded-t-md relative overflow-hidden flex items-end">
                  {hasData && (
                    <div
                      className={`w-full rounded-t-md transition-all duration-300 ${
                        pct === 100
                          ? 'bg-status-completed'
                          : pct >= 50
                          ? 'bg-accent dark:bg-accent-light'
                          : 'bg-stone-400 dark:bg-stone-500'
                      }`}
                      style={{ height: `${heightPercent}%` }}
                    />
                  )}
                </div>

                {/* Day label */}
                <span className="text-xs font-medium text-ink-secondary dark:text-gray-400 mt-2">
                  {d.dayOfWeek}
                </span>
                <span className="text-[10px] text-ink-muted dark:text-gray-500">
                  {parseLocalDate(d.date).getDate()}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Day by Day Breakdown & Unfinished Registry */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Day Breakdown Table */}
        <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-5 shadow-xs">
          <h2 className="font-serif font-semibold text-base text-ink-primary dark:text-white mb-3">
            Day-by-Day Breakdown
          </h2>
          <div className="space-y-2.5">
            {days.map((d: DaySummaryItem) => {
              const { completionPercentage, completedActivities, totalPlannedActivities, totalDurationMinutes } =
                d.metrics;
              const hasData = completionPercentage !== null;

              return (
                <div
                  key={d.date}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-paper-bg dark:bg-charcoal-bg border border-paper-border dark:border-charcoal-border text-xs"
                >
                  <div className="flex items-center space-x-2">
                    <span className="w-7 font-semibold text-ink-primary dark:text-white">
                      {d.dayOfWeek}
                    </span>
                    <span className="text-ink-muted dark:text-gray-500">
                      {formatShortDate(d.date)}
                    </span>
                  </div>

                  <div className="flex items-center space-x-4">
                    <span className="text-ink-secondary dark:text-gray-400">
                      {completedActivities}/{totalPlannedActivities} done
                    </span>
                    <span className="text-ink-secondary dark:text-gray-400">
                      {formatDurationMinutes(totalDurationMinutes)}
                    </span>
                    <span
                      className={`w-12 text-right font-medium ${
                        hasData
                          ? completionPercentage === 100
                            ? 'text-status-completed font-semibold'
                            : 'text-ink-primary dark:text-white'
                          : 'text-ink-muted'
                      }`}
                    >
                      {hasData ? `${completionPercentage}%` : '—'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Unfinished Activities Registry */}
        <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-serif font-semibold text-base text-ink-primary dark:text-white">
              Unfinished Activities & Reasons
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-status-incomplete font-medium">
              {unfinishedSummary.length} logged
            </span>
          </div>

          {unfinishedSummary.length === 0 ? (
            <p className="text-xs text-ink-muted dark:text-gray-500 py-8 text-center">
              No incomplete activities recorded for this week.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {unfinishedSummary.map((item, idx: number) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg border border-amber-200/50 dark:border-amber-900/40 bg-amber-50/40 dark:bg-amber-950/20 text-xs"
                >
                  <div className="flex items-center justify-between font-medium text-amber-950 dark:text-amber-200 mb-1">
                    <span>{item.workItemName}</span>
                    <span className="text-[11px] text-ink-muted dark:text-gray-400">
                      {formatShortDate(item.date)} • {formatDurationMinutes(item.durationMinutes)} spent
                    </span>
                  </div>
                  <div className="text-[11px] text-amber-800/90 dark:text-amber-300">
                    <span className="font-semibold">Reason:</span> {item.reason || 'None specified'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
