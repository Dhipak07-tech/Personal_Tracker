import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon
} from 'lucide-react';
import {
  SHORT_DAYS_OF_WEEK,
  parseLocalDate,
  calculateDailyMetrics
} from '@daymark/shared';
import { useData } from '../../context/DataContext';
import { MiniMonthPicker } from './MiniMonthPicker';

export const WeekHeader: React.FC = () => {
  const {
    selectedDate,
    selectedWeekStart,
    weekDays,
    scheduledForWeek,
    dailyLogs,
    setSelectedDate,
    navigateToToday,
    navigateToPreviousWeek,
    navigateToNextWeek
  } = useData();

  const [showMonthPicker, setShowMonthPicker] = useState(false);

  // Compute label for week (e.g. "Nov 2 – Nov 8, 2026")
  const startDay = parseLocalDate(weekDays[0]);
  const endDay = parseLocalDate(weekDays[6]);
  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  const weekLabel = `${monthNames[startDay.getMonth()]} ${startDay.getDate()} – ${
    monthNames[endDay.getMonth()]
  } ${endDay.getDate()}, ${endDay.getFullYear()}`;

  const todayStr = new Date().toISOString().split('T')[0];

  return (
    <div className="bg-paper-card dark:bg-charcoal-card border-b border-paper-border dark:border-charcoal-border p-4 md:px-8">
      {/* Top Navigation Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center space-x-2">
          <h2 className="font-serif text-lg font-semibold text-ink-primary dark:text-white tracking-tight">
            {weekLabel}
          </h2>

          <div className="relative">
            <button
              onClick={() => setShowMonthPicker(!showMonthPicker)}
              className="p-1.5 rounded-md text-ink-secondary dark:text-gray-400 hover:text-ink-primary dark:hover:text-white hover:bg-paper-subtle dark:hover:bg-charcoal-subtle transition-colors"
              title="Open Month Calendar"
            >
              <CalendarIcon className="w-4 h-4" />
            </button>

            {showMonthPicker && (
              <MiniMonthPicker
                selectedDate={selectedDate}
                onSelectDate={(date) => setSelectedDate(date)}
                onClose={() => setShowMonthPicker(false)}
              />
            )}
          </div>
        </div>

        {/* Navigation Controls */}
        <div className="flex items-center space-x-1.5 self-end sm:self-auto">
          <button
            onClick={navigateToToday}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-paper-border dark:border-charcoal-border hover:bg-paper-subtle dark:hover:bg-charcoal-subtle text-ink-primary dark:text-gray-200 transition-colors"
          >
            Today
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

      {/* Week Day Pills (Monday to Sunday) */}
      <div className="grid grid-cols-7 gap-2">
        {weekDays.map((dateStr, idx) => {
          const isSelected = dateStr === selectedDate;
          const isToday = dateStr === todayStr;
          const dayNumber = parseLocalDate(dateStr).getDate();
          const dayName = SHORT_DAYS_OF_WEEK[idx];

          // Compute metrics for this specific day pill using its scheduled activities
          const plannedForDate = scheduledForWeek[dateStr] || [];
          const dayMetrics = calculateDailyMetrics(dateStr, plannedForDate, dailyLogs);
          const hasCompletion = dayMetrics.completionPercentage !== null;
          const percentage = dayMetrics.completionPercentage;

          return (
            <button
              key={dateStr}
              onClick={() => setSelectedDate(dateStr)}
              className={`flex flex-col items-center justify-between p-2.5 rounded-xl border transition-all text-center relative group ${
                isSelected
                  ? 'border-accent bg-accent/5 dark:bg-accent-dark/20 text-accent dark:text-white font-medium shadow-xs'
                  : 'border-paper-border dark:border-charcoal-border bg-paper-bg dark:bg-charcoal-bg hover:border-ink-muted/50 dark:hover:border-gray-600 text-ink-secondary dark:text-gray-400'
              }`}
            >
              {/* Day Name */}
              <span className="text-[11px] uppercase tracking-wider font-medium opacity-80">
                {dayName}
              </span>

              {/* Day Number */}
              <div className="relative my-1">
                <span
                  className={`text-base font-semibold block ${
                    isSelected ? 'text-ink-primary dark:text-white' : ''
                  }`}
                >
                  {dayNumber}
                </span>
                {isToday && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-accent dark:bg-accent-light" />
                )}
              </div>

              {/* Daily Completion Percentage or Pill */}
              <div className="h-5 flex items-center justify-center">
                {hasCompletion ? (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                      percentage === 100
                        ? 'bg-status-completedBg text-status-completed font-semibold'
                        : percentage! > 0
                        ? 'bg-accent/10 text-accent dark:text-gray-300'
                        : 'text-ink-muted dark:text-gray-500'
                    }`}
                  >
                    {percentage}%
                  </span>
                ) : (
                  <span className="text-[10px] text-ink-muted/40 dark:text-gray-600">—</span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
