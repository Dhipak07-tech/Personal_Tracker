import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  PlusCircle,
  Calendar as CalendarIcon,
  ArrowRight,
  Layers,
  X,
  Plus
} from 'lucide-react';
import { formatFullDate, WorkItem } from '@daymark/shared';
import { useData } from '../context/DataContext';
import { WeekHeader } from '../components/Calendar/WeekHeader';
import { DailySummaryCard } from '../components/Calendar/DailySummaryCard';
import { PreviousDayComparisonCard } from '../components/Calendar/PreviousDayComparisonCard';
import { DayActivityCard } from '../components/Calendar/DayActivityCard';

export const CalendarPage: React.FC = () => {
  const {
    selectedDate,
    scheduledForSelectedDate,
    workItems,
    dailyLogs,
    loading,
    removeActivityFromDate,
    addActivityToDate,
    createPlan
  } = useData();

  const navigate = useNavigate();
  const fullDateLabel = formatFullDate(selectedDate);

  const [showAddActivityModal, setShowAddActivityModal] = useState(false);
  const [selectedWorkItemId, setSelectedWorkItemId] = useState('');

  // Map logs for the selected date
  const logsMap = new Map();
  for (const log of dailyLogs) {
    if (log.log_date === selectedDate) {
      logsMap.set(log.work_item_id, log);
    }
  }

  const handleAddActivityToDay = async () => {
    if (!selectedWorkItemId) return;
    await addActivityToDate(selectedDate, selectedWorkItemId);
    setSelectedWorkItemId('');
    setShowAddActivityModal(false);
  };

  const handleRemoveFromDate = async (itemId: string) => {
    await removeActivityFromDate(selectedDate, itemId);
  };

  return (
    <div className="flex flex-col min-h-full">
      {/* Week Header */}
      <WeekHeader />

      {/* Main Content Area */}
      <div className="flex-1 p-4 md:p-8 max-w-5xl mx-auto w-full">
        {/* Selected Date Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-gray-400">
              Selected Day
            </span>
            <h1 className="font-serif text-2xl font-bold text-ink-primary dark:text-white tracking-tight">
              {fullDateLabel}
            </h1>
          </div>

          <div className="flex items-center space-x-2 self-start sm:self-auto">
            <Link
              to="/plans"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-paper-border dark:border-charcoal-border hover:bg-paper-subtle dark:hover:bg-charcoal-subtle text-ink-secondary dark:text-gray-300 text-xs font-medium transition-colors"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>My Plans</span>
            </Link>

            <button
              onClick={() => setShowAddActivityModal(true)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-accent text-white text-xs font-medium hover:bg-accent-hover transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Add Activity to Day</span>
            </button>
          </div>
        </div>

        {/* Daily Summary Card (Completion Percentage) */}
        <DailySummaryCard />

        {/* Previous Day Comparison */}
        <PreviousDayComparisonCard />

        {/* Planned Activities Section */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-serif text-lg font-semibold text-ink-primary dark:text-white">
              Scheduled for This Day
            </h2>
            <span className="text-xs text-ink-secondary dark:text-gray-400">
              {scheduledForSelectedDate.length} {scheduledForSelectedDate.length === 1 ? 'activity' : 'activities'} planned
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
          ) : scheduledForSelectedDate.length === 0 ? (
            <div className="text-center py-12 px-4 rounded-xl border border-dashed border-paper-border dark:border-charcoal-border bg-paper-card dark:bg-charcoal-card">
              <CalendarIcon className="w-10 h-10 mx-auto text-ink-muted mb-3 opacity-60" />
              <h3 className="font-serif font-medium text-ink-primary dark:text-white text-base mb-1">
                No activities planned for {fullDateLabel}
              </h3>
              <p className="text-xs text-ink-secondary dark:text-gray-400 max-w-sm mx-auto mb-4">
                Plan specific activities for this date or schedule a date range in My Plans.
              </p>
              <div className="flex items-center justify-center space-x-3">
                <Link
                  to="/plans"
                  className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-accent text-white text-xs font-medium hover:bg-accent-hover transition-colors shadow-xs"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Add Plan for This Date</span>
                </Link>
              </div>
            </div>
          ) : (
            <div>
              {scheduledForSelectedDate.map((item: WorkItem) => {
                const log = logsMap.get(item.id) || null;
                return (
                  <div key={`${selectedDate}-${item.id}`} className="relative group">
                    <DayActivityCard
                      item={item}
                      log={log}
                    />
                    {/* Quick remove from this date button */}
                    <button
                      onClick={() => handleRemoveFromDate(item.id)}
                      className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 p-1 rounded-md text-ink-muted hover:text-red-500 hover:bg-paper-subtle dark:hover:bg-charcoal-subtle transition-all text-[11px] flex items-center space-x-1"
                      title="Remove activity from this date only"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Quick Add Activity to Day Modal */}
      {showAddActivityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="w-full max-w-md bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-paper-border dark:border-charcoal-border">
              <h3 className="font-serif font-bold text-base text-ink-primary dark:text-white">
                Add Activity to {fullDateLabel}
              </h3>
              <button
                onClick={() => setShowAddActivityModal(false)}
                className="p-1 rounded text-ink-muted hover:text-ink-primary dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-secondary dark:text-gray-400 mb-1">
                  Choose Activity
                </label>
                <select
                  value={selectedWorkItemId}
                  onChange={e => setSelectedWorkItemId(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-paper-border dark:border-charcoal-border bg-paper-bg dark:bg-charcoal-bg text-ink-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-accent"
                >
                  <option value="">Select an activity...</option>
                  {workItems
                    .filter(w => !w.is_archived && !scheduledForSelectedDate.some(s => s.id === w.id))
                    .map(w => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-paper-border dark:border-charcoal-border">
                <Link
                  to="/plans"
                  onClick={() => setShowAddActivityModal(false)}
                  className="text-xs text-accent dark:text-accent-light hover:underline"
                >
                  Go to My Plans
                </Link>

                <div className="flex space-x-2">
                  <button
                    onClick={() => setShowAddActivityModal(false)}
                    className="px-3 py-1.5 rounded-lg border border-paper-border dark:border-charcoal-border text-xs text-ink-secondary dark:text-gray-300"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAddActivityToDay}
                    disabled={!selectedWorkItemId}
                    className="px-3.5 py-1.5 rounded-lg bg-accent text-white text-xs font-medium disabled:opacity-40"
                  >
                    Add to Day
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
