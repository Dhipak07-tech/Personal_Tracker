import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { parseLocalDate, formatLocalDate } from '@daymark/shared';

interface MiniMonthPickerProps {
  selectedDate: string; // YYYY-MM-DD
  onSelectDate: (date: string) => void;
  onClose: () => void;
}

export const MiniMonthPicker: React.FC<MiniMonthPickerProps> = ({
  selectedDate,
  onSelectDate,
  onClose
}) => {
  const initial = parseLocalDate(selectedDate);
  const [currentYear, setCurrentYear] = useState(initial.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(initial.getMonth()); // 0-indexed

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(y => y - 1);
    } else {
      setCurrentMonth(m => m - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(y => y + 1);
    } else {
      setCurrentMonth(m => m + 1);
    }
  };

  // Compute days in month
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
  const startingDayOfWeek = (firstDayOfMonth.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const days: (string | null)[] = [];
  for (let i = 0; i < startingDayOfWeek; i++) {
    days.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dStr = formatLocalDate(new Date(currentYear, currentMonth, d));
    days.push(dStr);
  }

  return (
    <div className="absolute top-14 right-0 z-50 w-72 bg-paper-card dark:bg-charcoal-card rounded-xl shadow-xl border border-paper-border dark:border-charcoal-border p-4">
      <div className="flex items-center justify-between mb-3 pb-2 border-b border-paper-border dark:border-charcoal-border">
        <span className="font-serif font-semibold text-sm text-ink-primary dark:text-white">
          {monthNames[currentMonth]} {currentYear}
        </span>
        <div className="flex items-center space-x-1">
          <button
            onClick={prevMonth}
            className="p-1 rounded hover:bg-paper-subtle dark:hover:bg-charcoal-subtle text-ink-secondary dark:text-gray-400"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={nextMonth}
            className="p-1 rounded hover:bg-paper-subtle dark:hover:bg-charcoal-subtle text-ink-secondary dark:text-gray-400"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-paper-subtle dark:hover:bg-charcoal-subtle text-ink-muted dark:text-gray-500 ml-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs mb-1 text-ink-muted dark:text-gray-400 font-medium">
        <span>Mo</span>
        <span>Tu</span>
        <span>We</span>
        <span>Th</span>
        <span>Fr</span>
        <span>Sa</span>
        <span>Su</span>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((dayStr, idx) => {
          if (!dayStr) {
            return <div key={`empty-${idx}`} className="h-8" />;
          }
          const isSelected = dayStr === selectedDate;
          const dayNumber = parseInt(dayStr.split('-')[2], 10);
          return (
            <button
              key={dayStr}
              onClick={() => {
                onSelectDate(dayStr);
                onClose();
              }}
              className={`h-8 rounded text-xs flex items-center justify-center font-medium transition-all ${
                isSelected
                  ? 'bg-accent text-white font-semibold'
                  : 'hover:bg-paper-subtle dark:hover:bg-charcoal-subtle text-ink-primary dark:text-gray-200'
              }`}
            >
              {dayNumber}
            </button>
          );
        })}
      </div>
    </div>
  );
};

