import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  FileText
} from 'lucide-react';
import {
  WorkItem,
  DailyLog,
  CompletionStatus,
  UNFINISHED_REASONS,
  COMPLETION_STATUSES,
  formatDurationMinutes,
  minutesToHoursAndMinutes,
  hoursAndMinutesToMinutes,
  validateDurationMinutes
} from '@daymark/shared';
import { useData } from '../../context/DataContext';

interface DayActivityCardProps {
  item: WorkItem;
  log: DailyLog | null;
}

export const DayActivityCard: React.FC<DayActivityCardProps> = ({ item, log }) => {
  const { logWork } = useData();

  const currentStatus: CompletionStatus = log?.status || 'not_started';
  const currentDuration = log?.duration_minutes || 0;
  const currentReason = log?.reason || '';
  const currentNotes = log?.notes || '';

  const initialTime = minutesToHoursAndMinutes(currentDuration);
  const [hours, setHours] = useState<number>(initialTime.hours);
  const [minutes, setMinutes] = useState<number>(initialTime.minutes);

  const [selectedReasonPreset, setSelectedReasonPreset] = useState<string>(() => {
    if (!currentReason) return '';
    return (UNFINISHED_REASONS as readonly string[]).includes(currentReason) ? currentReason : 'Other';
  });
  const [customReason, setCustomReason] = useState<string>(() => {
    if (!currentReason) return '';
    return (UNFINISHED_REASONS as readonly string[]).includes(currentReason) ? '' : currentReason;
  });

  const [notes, setNotes] = useState<string>(currentNotes);
  const [showNotes, setShowNotes] = useState<boolean>(!!currentNotes);

  // Sync internal states when log prop changes
  useEffect(() => {
    const t = minutesToHoursAndMinutes(log?.duration_minutes || 0);
    setHours(t.hours);
    setMinutes(t.minutes);
    const r = log?.reason || '';
    if ((UNFINISHED_REASONS as readonly string[]).includes(r)) {
      setSelectedReasonPreset(r);
      setCustomReason('');
    } else if (r) {
      setSelectedReasonPreset('Other');
      setCustomReason(r);
    } else {
      setSelectedReasonPreset('');
      setCustomReason('');
    }
    setNotes(log?.notes || '');
    if (log?.notes) {
      setShowNotes(true);
    }
  }, [log]);

  const handleStatusChange = async (newStatus: CompletionStatus) => {
    let effectiveReason: string | null = null;
    if (newStatus === 'not_completed') {
      effectiveReason = selectedReasonPreset === 'Other' ? customReason : selectedReasonPreset || 'Other';
    }
    const totalMinutes = hoursAndMinutesToMinutes(hours, minutes);
    await logWork(item.id, totalMinutes, newStatus, effectiveReason, notes);
  };

  const handleTimeCommit = async (h: number, m: number) => {
    const totalMinutes = hoursAndMinutesToMinutes(h, m);
    if (!validateDurationMinutes(totalMinutes).isValid) return;
    let effectiveReason: string | null = null;
    if (currentStatus === 'not_completed') {
      effectiveReason = selectedReasonPreset === 'Other' ? customReason : selectedReasonPreset;
    }
    await logWork(item.id, totalMinutes, currentStatus, effectiveReason, notes);
  };

  const handleReasonPresetChange = async (val: string) => {
    setSelectedReasonPreset(val);
    const effectiveReason = val === 'Other' ? customReason : val;
    const totalMinutes = hoursAndMinutesToMinutes(hours, minutes);
    await logWork(item.id, totalMinutes, 'not_completed', effectiveReason, notes);
  };

  const handleCustomReasonBlur = async () => {
    const totalMinutes = hoursAndMinutesToMinutes(hours, minutes);
    await logWork(item.id, totalMinutes, 'not_completed', customReason, notes);
  };

  const handleNotesBlur = async () => {
    const totalMinutes = hoursAndMinutesToMinutes(hours, minutes);
    let effectiveReason: string | null = null;
    if (currentStatus === 'not_completed') {
      effectiveReason = selectedReasonPreset === 'Other' ? customReason : selectedReasonPreset;
    }
    await logWork(item.id, totalMinutes, currentStatus, effectiveReason, notes);
  };

  // Status visual configurations
  const statusStyles: Record<CompletionStatus, { border: string; bg: string; text: string }> = {
    not_started: {
      border: 'border-paper-border dark:border-charcoal-border',
      bg: 'bg-paper-card dark:bg-charcoal-card',
      text: 'text-ink-secondary dark:text-gray-400'
    },
    in_progress: {
      border: 'border-blue-200 dark:border-blue-900/50',
      bg: 'bg-paper-card dark:bg-charcoal-card',
      text: 'text-blue-700 dark:text-blue-400'
    },
    completed: {
      border: 'border-emerald-300 dark:border-emerald-900/50',
      bg: 'bg-paper-card dark:bg-charcoal-card',
      text: 'text-emerald-700 dark:text-emerald-400'
    },
    not_completed: {
      border: 'border-amber-300 dark:border-amber-900/50',
      bg: 'bg-paper-card dark:bg-charcoal-card',
      text: 'text-amber-700 dark:text-amber-400'
    }
  };

  const config = statusStyles[currentStatus];

  return (
    <div
      className={`border rounded-xl transition-all shadow-xs p-4 sm:p-5 mb-3.5 ${config.border} ${config.bg}`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Activity Name & Description */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2.5">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                currentStatus === 'completed'
                  ? 'bg-status-completed'
                  : currentStatus === 'not_completed'
                  ? 'bg-status-incomplete'
                  : currentStatus === 'in_progress'
                  ? 'bg-blue-500'
                  : 'bg-gray-300 dark:bg-gray-600'
              }`}
            />
            <h3 className="font-serif font-medium text-base text-ink-primary dark:text-white truncate">
              {item.name}
            </h3>
          </div>
          {item.description && (
            <p className="text-xs text-ink-secondary dark:text-gray-400 mt-1 pl-5">
              {item.description}
            </p>
          )}
        </div>

        {/* Status Selector & Time Input controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Status Buttons */}
          <div className="flex items-center bg-paper-bg dark:bg-charcoal-bg p-1 rounded-lg border border-paper-border dark:border-charcoal-border text-xs">
            <button
              onClick={() => handleStatusChange('not_started')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                currentStatus === 'not_started'
                  ? 'bg-paper-card dark:bg-charcoal-card text-ink-primary dark:text-white shadow-xs'
                  : 'text-ink-secondary dark:text-gray-400 hover:text-ink-primary dark:hover:text-white'
              }`}
            >
              Not started
            </button>
            <button
              onClick={() => handleStatusChange('in_progress')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                currentStatus === 'in_progress'
                  ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 shadow-xs'
                  : 'text-ink-secondary dark:text-gray-400 hover:text-ink-primary dark:hover:text-white'
              }`}
            >
              In progress
            </button>
            <button
              onClick={() => handleStatusChange('completed')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                currentStatus === 'completed'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-status-completed shadow-xs font-semibold'
                  : 'text-ink-secondary dark:text-gray-400 hover:text-ink-primary dark:hover:text-white'
              }`}
            >
              Completed
            </button>
            <button
              onClick={() => handleStatusChange('not_completed')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                currentStatus === 'not_completed'
                  ? 'bg-amber-50 dark:bg-amber-950/50 text-status-incomplete shadow-xs font-semibold'
                  : 'text-ink-secondary dark:text-gray-400 hover:text-ink-primary dark:hover:text-white'
              }`}
            >
              Not completed
            </button>
          </div>

          {/* Time Entry: Hours and Minutes */}
          <div className="flex items-center space-x-1.5 bg-paper-bg dark:bg-charcoal-bg px-2.5 py-1 rounded-lg border border-paper-border dark:border-charcoal-border text-xs">
            <Clock className="w-3.5 h-3.5 text-ink-muted shrink-0" />
            <input
              type="number"
              min="0"
              max="24"
              value={hours === 0 ? '' : hours}
              placeholder="0"
              onChange={(e) => {
                const val = parseInt(e.target.value, 10) || 0;
                setHours(val);
                handleTimeCommit(val, minutes);
              }}
              className="w-8 text-center bg-transparent text-ink-primary dark:text-white font-medium focus:outline-none focus:ring-1 focus:ring-accent rounded"
            />
            <span className="text-ink-secondary dark:text-gray-400">h</span>
            <input
              type="number"
              min="0"
              max="59"
              step="5"
              value={minutes === 0 ? '' : minutes}
              placeholder="0"
              onChange={(e) => {
                const val = parseInt(e.target.value, 10) || 0;
                setMinutes(val);
                handleTimeCommit(hours, val);
              }}
              className="w-8 text-center bg-transparent text-ink-primary dark:text-white font-medium focus:outline-none focus:ring-1 focus:ring-accent rounded"
            />
            <span className="text-ink-secondary dark:text-gray-400">m</span>
          </div>

          {/* Toggle note button */}
          <button
            onClick={() => setShowNotes(!showNotes)}
            className={`p-1.5 rounded-lg border border-paper-border dark:border-charcoal-border text-xs transition-colors ${
              showNotes || notes
                ? 'bg-accent/10 text-accent dark:text-accent-light'
                : 'text-ink-muted hover:text-ink-primary dark:hover:text-white'
            }`}
            title="Add notes"
          >
            <FileText className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Unfinished Work Reason Input: shown when Not Completed is active */}
      {currentStatus === 'not_completed' && (
        <div className="mt-3.5 pt-3 border-t border-amber-200/50 dark:border-amber-900/40">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
            <span className="text-xs font-medium text-amber-800 dark:text-amber-300 flex items-center space-x-1 shrink-0">
              <AlertCircle className="w-3.5 h-3.5 text-status-incomplete" />
              <span>Reason for incomplete:</span>
            </span>

            <select
              value={selectedReasonPreset}
              onChange={(e) => handleReasonPresetChange(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-paper-border dark:border-charcoal-border bg-paper-card dark:bg-charcoal-card text-ink-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-accent"
            >
              <option value="">Select a reason...</option>
              {UNFINISHED_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            {selectedReasonPreset === 'Other' && (
              <input
                type="text"
                placeholder="Specify reason..."
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                onBlur={handleCustomReasonBlur}
                className="flex-1 text-xs px-2.5 py-1.5 rounded-lg border border-paper-border dark:border-charcoal-border bg-paper-card dark:bg-charcoal-card text-ink-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-accent"
              />
            )}
          </div>
        </div>
      )}

      {/* Optional Note Section */}
      {showNotes && (
        <div className="mt-3 pt-3 border-t border-paper-border dark:border-charcoal-border">
          <input
            type="text"
            placeholder="Add an optional note about today's progress..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={handleNotesBlur}
            className="w-full text-xs px-3 py-1.5 rounded-lg border border-paper-border dark:border-charcoal-border bg-paper-bg dark:bg-charcoal-bg text-ink-primary dark:text-white placeholder:text-ink-muted focus:outline-none focus:ring-1 focus:ring-accent"
          />
        </div>
      )}
    </div>
  );
};
