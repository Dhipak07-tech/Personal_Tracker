import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  X,
  Check
} from 'lucide-react';
import {
  WorkItem,
  DailyLog,
  CompletionStatus,
  UNFINISHED_REASONS,
  minutesToHoursAndMinutes,
  hoursAndMinutesToMinutes,
  validateDurationMinutes,
  validateCompletionDuration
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

  // Completion Modal State
  const [isCompletionModalOpen, setIsCompletionModalOpen] = useState(false);
  const [modalHours, setModalHours] = useState<string>(initialTime.hours > 0 ? String(initialTime.hours) : '');
  const [modalMinutes, setModalMinutes] = useState<string>(initialTime.minutes > 0 ? String(initialTime.minutes) : '');
  const [modalError, setModalError] = useState<string | null>(null);
  const [isSubmittingCompletion, setIsSubmittingCompletion] = useState(false);
  const [showCompletionSuccess, setShowCompletionSuccess] = useState(false);

  // Sync internal states when log prop changes
  useEffect(() => {
    const t = minutesToHoursAndMinutes(log?.duration_minutes || 0);
    setHours(t.hours);
    setMinutes(t.minutes);
    setModalHours(t.hours > 0 ? String(t.hours) : '');
    setModalMinutes(t.minutes > 0 ? String(t.minutes) : '');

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

  const handleStatusClick = async (newStatus: CompletionStatus) => {
    if (newStatus === 'completed') {
      // If already completed, do nothing or allow editing directly on card
      if (currentStatus === 'completed') {
        return;
      }
      // Mandatory Condition: Open Completion Modal
      setModalError(null);
      const t = minutesToHoursAndMinutes(hoursAndMinutesToMinutes(hours, minutes));
      setModalHours(t.hours > 0 ? String(t.hours) : '');
      setModalMinutes(t.minutes > 0 ? String(t.minutes) : '');
      setIsCompletionModalOpen(true);
      return;
    }

    // For other statuses:
    let effectiveReason: string | null = null;
    if (newStatus === 'not_completed') {
      effectiveReason = selectedReasonPreset === 'Other' ? customReason : selectedReasonPreset || 'Other';
    }
    const totalMinutes = hoursAndMinutesToMinutes(hours, minutes);
    await logWork(item.id, totalMinutes, newStatus, effectiveReason, notes);
  };

  const handleConfirmCompletion = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    // Validate using shared completion duration validator
    const validation = validateCompletionDuration(modalHours, modalMinutes);
    if (!validation.isValid) {
      setModalError(validation.error || 'Please enter valid hours and minutes.');
      return;
    }

    const hNum = parseInt(modalHours || '0', 10);
    const mNum = parseInt(modalMinutes || '0', 10);
    const totalMinutes = hNum * 60 + mNum;

    setIsSubmittingCompletion(true);
    try {
      await logWork(item.id, totalMinutes, 'completed', null, notes);
      setHours(hNum);
      setMinutes(mNum);
      setIsCompletionModalOpen(false);
      setShowCompletionSuccess(true);
      setTimeout(() => setShowCompletionSuccess(false), 2500);
    } catch (err: any) {
      setModalError(err.message || 'Failed to save completed status. Please try again.');
    } finally {
      setIsSubmittingCompletion(false);
    }
  };

  const handleCancelCompletion = () => {
    setIsCompletionModalOpen(false);
    setModalError(null);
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
    <>
      <div
        className={`border rounded-xl transition-all shadow-xs p-4 sm:p-5 mb-3.5 relative ${config.border} ${config.bg}`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Activity Name & Description */}
          <div className="flex-1 min-w-0 pr-8">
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

              {showCompletionSuccess && (
                <span className="text-[11px] font-semibold text-status-completed bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md flex items-center space-x-1 animate-fade-in">
                  <Check className="w-3 h-3" />
                  <span>Marked Completed</span>
                </span>
              )}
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
                type="button"
                onClick={() => handleStatusClick('not_started')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                  currentStatus === 'not_started'
                    ? 'bg-paper-card dark:bg-charcoal-card text-ink-primary dark:text-white shadow-xs'
                    : 'text-ink-secondary dark:text-gray-400 hover:text-ink-primary dark:hover:text-white'
                }`}
              >
                Not started
              </button>
              <button
                type="button"
                onClick={() => handleStatusClick('in_progress')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                  currentStatus === 'in_progress'
                    ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 shadow-xs'
                    : 'text-ink-secondary dark:text-gray-400 hover:text-ink-primary dark:hover:text-white'
                }`}
              >
                In progress
              </button>
              <button
                type="button"
                onClick={() => handleStatusClick('completed')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                  currentStatus === 'completed'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-status-completed shadow-xs font-semibold'
                    : 'text-ink-secondary dark:text-gray-400 hover:text-ink-primary dark:hover:text-white'
                }`}
                title="Click to complete activity (requires time spent entry)"
              >
                Completed
              </button>
              <button
                type="button"
                onClick={() => handleStatusClick('not_completed')}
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

        {/* Unfinished Work Reason Input */}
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

      {/* Mandatory Completion Time Entry Modal */}
      {isCompletionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-2xl p-5 sm:p-6 shadow-xl animate-scale-in">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-paper-border dark:border-charcoal-border">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-status-completed" />
                <h3 className="font-serif font-bold text-base text-ink-primary dark:text-white">
                  Complete Activity
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCancelCompletion}
                className="p-1 rounded text-ink-muted hover:text-ink-primary dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Activity Name */}
            <div className="mb-4">
              <span className="text-[11px] uppercase font-semibold text-ink-muted dark:text-gray-400 block mb-0.5">
                Activity
              </span>
              <p className="text-sm font-medium text-ink-primary dark:text-white font-serif">
                {item.name}
              </p>
            </div>

            {/* Error Message */}
            {modalError && (
              <div className="mb-4 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-xs flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmCompletion} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-secondary dark:text-gray-400 mb-1.5">
                  Actual Time Spent *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center space-x-2 bg-paper-bg dark:bg-charcoal-bg px-3 py-2 rounded-lg border border-paper-border dark:border-charcoal-border">
                    <input
                      type="number"
                      min="0"
                      max="24"
                      placeholder="0"
                      value={modalHours}
                      onChange={(e) => setModalHours(e.target.value)}
                      className="w-full text-sm font-semibold text-center bg-transparent text-ink-primary dark:text-white focus:outline-none"
                      autoFocus
                    />
                    <span className="text-xs text-ink-secondary dark:text-gray-400 font-medium">hours</span>
                  </div>

                  <div className="flex items-center space-x-2 bg-paper-bg dark:bg-charcoal-bg px-3 py-2 rounded-lg border border-paper-border dark:border-charcoal-border">
                    <input
                      type="number"
                      min="0"
                      max="59"
                      placeholder="00"
                      value={modalMinutes}
                      onChange={(e) => setModalMinutes(e.target.value)}
                      className="w-full text-sm font-semibold text-center bg-transparent text-ink-primary dark:text-white focus:outline-none"
                    />
                    <span className="text-xs text-ink-secondary dark:text-gray-400 font-medium">mins</span>
                  </div>
                </div>
                <p className="text-[11px] text-ink-muted dark:text-gray-500 mt-1.5">
                  At least 1 minute must be recorded to confirm completion.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-paper-border dark:border-charcoal-border">
                <button
                  type="button"
                  onClick={handleCancelCompletion}
                  className="px-3.5 py-2 rounded-lg border border-paper-border dark:border-charcoal-border text-xs text-ink-secondary dark:text-gray-300 hover:text-ink-primary font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCompletion}
                  className="px-4 py-2 rounded-lg bg-status-completed hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shadow-xs disabled:opacity-50 flex items-center space-x-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isSubmittingCompletion ? 'Saving...' : 'Confirm Completion'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
