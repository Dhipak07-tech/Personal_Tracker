import React, { useState } from 'react';
import {
  Plus,
  Calendar as CalendarIcon,
  Layers,
  Edit2,
  Trash2,
  Check,
  X,
  AlertCircle,
  Sparkles,
  Filter
} from 'lucide-react';
import {
  Plan,
  PlanType,
  PlanFilter,
  WorkItem,
  validateDateRange,
  validateWorkItemName,
  validatePlanName,
  getTodayDateString,
  formatShortDate
} from '@daymark/shared';
import { useData } from '../context/DataContext';

export const MyPlansPage: React.FC = () => {
  const {
    plans,
    workItems,
    selectedDate,
    createPlan,
    updatePlan,
    deletePlan,
    createWorkItem,
    seedDemoScenario
  } = useData();

  const [activeFilter, setActiveFilter] = useState<PlanFilter>('all');
  const [modalType, setModalType] = useState<'DAILY' | 'DATE_RANGE' | null>(null);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);

  // Form states
  const [planName, setPlanName] = useState('');
  const [startDate, setStartDate] = useState(getTodayDateString());
  const [endDate, setEndDate] = useState(getTodayDateString());
  const [selectedActivityIds, setSelectedActivityIds] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  // Quick new activity creation inside modal
  const [newActivityName, setNewActivityName] = useState('');
  const [newActivityDesc, setNewActivityDesc] = useState('');
  const [showAddActivityInput, setShowAddActivityInput] = useState(false);

  const openCreateModal = (type: 'DAILY' | 'DATE_RANGE') => {
    setEditingPlan(null);
    setModalType(type);
    setPlanName('');
    const baseDate = selectedDate || getTodayDateString();
    setStartDate(baseDate);
    setEndDate(baseDate);
    setSelectedActivityIds([]);
    setFormError(null);
    setShowAddActivityInput(false);
  };

  const openEditModal = (plan: Plan) => {
    setEditingPlan(plan);
    setModalType(plan.plan_type);
    setPlanName(plan.name || '');
    setStartDate(plan.start_date);
    setEndDate(plan.end_date);
    const existingIds = (plan.items || []).map(i => i.id);
    setSelectedActivityIds(existingIds);
    setFormError(null);
    setShowAddActivityInput(false);
  };

  const closeModal = () => {
    setModalType(null);
    setEditingPlan(null);
    setFormError(null);
  };

  const toggleActivitySelection = (id: string) => {
    setSelectedActivityIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleQuickAddActivity = async () => {
    const valid = validateWorkItemName(newActivityName);
    if (!valid.isValid) {
      setFormError(valid.error || 'Invalid activity name');
      return;
    }
    setFormError(null);
    try {
      const created = await createWorkItem(newActivityName.trim(), newActivityDesc.trim() || null);
      setSelectedActivityIds(prev => [...prev, created.id]);
      setNewActivityName('');
      setNewActivityDesc('');
      setShowAddActivityInput(false);
    } catch (e: any) {
      setFormError(e.message || 'Failed to create activity');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (modalType === 'DATE_RANGE') {
      const rangeCheck = validateDateRange(startDate, endDate);
      if (!rangeCheck.isValid) {
        setFormError(rangeCheck.error || 'Invalid date range');
        return;
      }
    }

    if (selectedActivityIds.length === 0) {
      setFormError('Please select at least one activity for this plan.');
      return;
    }

    try {
      if (editingPlan) {
        await updatePlan(editingPlan.id, {
          name: planName.trim() || null,
          start_date: startDate,
          end_date: modalType === 'DAILY' ? startDate : endDate,
          work_item_ids: selectedActivityIds
        });
      } else {
        await createPlan({
          name: planName.trim() || null,
          plan_type: modalType!,
          start_date: startDate,
          end_date: modalType === 'DAILY' ? startDate : endDate,
          work_item_ids: selectedActivityIds
        });
      }
      closeModal();
    } catch (e: any) {
      setFormError(e.message || 'Failed to save plan');
    }
  };

  // Filter plans
  const today = getTodayDateString();
  const filteredPlans = plans.filter(p => {
    if (activeFilter === 'daily') return p.plan_type === 'DAILY';
    if (activeFilter === 'date_range') return p.plan_type === 'DATE_RANGE';
    if (activeFilter === 'upcoming') return p.end_date >= today;
    if (activeFilter === 'past') return p.end_date < today;
    return true;
  });

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-paper-border dark:border-charcoal-border">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-gray-400">
            Flexible Scheduling
          </span>
          <h1 className="font-serif text-2xl font-bold text-ink-primary dark:text-white tracking-tight">
            My Plans
          </h1>
          <p className="text-xs text-ink-secondary dark:text-gray-400 mt-0.5">
            Create date-specific daily plans or date-range plans for your work activities.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-2.5">
          <button
            onClick={() => openCreateModal('DAILY')}
            className="px-3 py-1.5 rounded-lg border border-paper-border dark:border-charcoal-border hover:bg-paper-subtle dark:hover:bg-charcoal-subtle text-ink-primary dark:text-gray-200 text-xs font-medium transition-colors flex items-center space-x-1.5"
          >
            <CalendarIcon className="w-3.5 h-3.5 text-accent dark:text-accent-light" />
            <span>+ Add Daily Plan</span>
          </button>
          <button
            onClick={() => openCreateModal('DATE_RANGE')}
            className="px-3.5 py-1.5 rounded-lg bg-accent text-white text-xs font-medium hover:bg-accent-hover transition-colors shadow-xs flex items-center space-x-1.5"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>+ Add Date Range Plan</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center space-x-1.5 mb-6 overflow-x-auto pb-1 text-xs">
        <Filter className="w-3.5 h-3.5 text-ink-muted mr-1 shrink-0" />
        {[
          { id: 'all', label: `All Plans (${plans.length})` },
          { id: 'daily', label: 'Daily Plans' },
          { id: 'date_range', label: 'Date Range Plans' },
          { id: 'upcoming', label: 'Upcoming' },
          { id: 'past', label: 'Past' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveFilter(tab.id as PlanFilter)}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 ${
              activeFilter === tab.id
                ? 'bg-accent/10 text-accent dark:bg-white/10 dark:text-white font-semibold'
                : 'text-ink-secondary dark:text-gray-400 hover:text-ink-primary dark:hover:text-white hover:bg-paper-subtle dark:hover:bg-charcoal-subtle'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Plan Listing */}
      {filteredPlans.length === 0 ? (
        <div className="text-center py-16 px-4 rounded-xl border border-dashed border-paper-border dark:border-charcoal-border bg-paper-card dark:bg-charcoal-card">
          <Layers className="w-10 h-10 mx-auto text-ink-muted mb-3 opacity-60" />
          <h3 className="font-serif font-medium text-ink-primary dark:text-white text-base mb-1">
            No plans found in this view
          </h3>
          <p className="text-xs text-ink-secondary dark:text-gray-400 max-w-sm mx-auto mb-5">
            Use the buttons above to create a plan for a single date or across a custom date range.
          </p>
          {plans.length === 0 && (
            <button
              onClick={seedDemoScenario}
              className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-accent/10 text-accent dark:text-accent-light text-xs font-medium hover:bg-accent/20 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Load Sample 4-Activity Plan</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPlans.map(plan => {
            const isDaily = plan.plan_type === 'DAILY';
            const items = plan.items || [];

            return (
              <div
                key={plan.id}
                className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-4 sm:p-5 transition-all shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                {/* Plan Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2.5 mb-1.5">
                    <span
                      className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full ${
                        isDaily
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40'
                          : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40'
                      }`}
                    >
                      {isDaily ? 'Daily Plan' : 'Date Range Plan'}
                    </span>
                    <h3 className="font-serif font-semibold text-base text-ink-primary dark:text-white truncate">
                      {plan.name || (isDaily ? `Plan for ${plan.start_date}` : `Plan ${plan.start_date} to ${plan.end_date}`)}
                    </h3>
                  </div>

                  {/* Dates & count */}
                  <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary dark:text-gray-400 mb-2">
                    <div className="flex items-center space-x-1">
                      <CalendarIcon className="w-3.5 h-3.5 text-ink-muted" />
                      <span>
                        {isDaily
                          ? formatShortDate(plan.start_date)
                          : `${formatShortDate(plan.start_date)} → ${formatShortDate(plan.end_date)}`}
                      </span>
                    </div>
                    <span>•</span>
                    <span>{items.length} {items.length === 1 ? 'activity' : 'activities'}</span>
                  </div>

                  {/* Activity tags */}
                  <div className="flex flex-wrap gap-1.5">
                    {items.map(item => (
                      <span
                        key={item.id}
                        className="text-[11px] px-2 py-0.5 rounded-md bg-paper-subtle dark:bg-charcoal-subtle text-ink-primary dark:text-gray-300 border border-paper-border dark:border-charcoal-border"
                      >
                        {item.name}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center space-x-2 self-end md:self-center shrink-0">
                  <button
                    onClick={() => openEditModal(plan)}
                    className="p-1.5 rounded-lg border border-paper-border dark:border-charcoal-border hover:bg-paper-subtle dark:hover:bg-charcoal-subtle text-ink-secondary dark:text-gray-300 text-xs transition-colors"
                    title="Edit Plan"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => deletePlan(plan.id)}
                    className="p-1.5 rounded-lg border border-paper-border dark:border-charcoal-border hover:bg-red-50 dark:hover:bg-red-950/30 text-ink-muted hover:text-red-600 dark:hover:text-red-400 text-xs transition-colors"
                    title="Delete Plan"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Plan Modal (Daily or Date Range) */}
      {modalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-2xl p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-paper-border dark:border-charcoal-border">
              <h2 className="font-serif font-bold text-lg text-ink-primary dark:text-white">
                {editingPlan
                  ? `Edit ${modalType === 'DAILY' ? 'Daily' : 'Date Range'} Plan`
                  : modalType === 'DAILY'
                  ? 'Create Daily Plan'
                  : 'Create Date Range Plan'}
              </h2>
              <button
                onClick={closeModal}
                className="p-1 rounded-md text-ink-muted hover:text-ink-primary dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Plan Name */}
              <div>
                <label className="block text-xs font-medium text-ink-secondary dark:text-gray-400 mb-1">
                  Plan Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder={modalType === 'DAILY' ? 'e.g. Focused Sprint, Saturday Routine...' : 'e.g. Personal Development, Exam Prep...'}
                  value={planName}
                  onChange={e => setPlanName(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-paper-border dark:border-charcoal-border bg-paper-bg dark:bg-charcoal-bg text-ink-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>

              {/* Dates */}
              {modalType === 'DAILY' ? (
                <div>
                  <label className="block text-xs font-medium text-ink-secondary dark:text-gray-400 mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={e => {
                      setStartDate(e.target.value);
                      setEndDate(e.target.value);
                    }}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-paper-border dark:border-charcoal-border bg-paper-bg dark:bg-charcoal-bg text-ink-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-accent"
                  />
                  <p className="text-[11px] text-ink-muted dark:text-gray-500 mt-1">
                    Activities will appear exclusively on this date.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary dark:text-gray-400 mb-1">
                      Start Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={e => setStartDate(e.target.value)}
                      className="w-full text-xs px-3 py-2 rounded-lg border border-paper-border dark:border-charcoal-border bg-paper-bg dark:bg-charcoal-bg text-ink-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-accent"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary dark:text-gray-400 mb-1">
                      End Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={endDate}
                      onChange={e => setEndDate(e.target.value)}
                      className="w-full text-xs px-3 py-2 rounded-lg border border-paper-border dark:border-charcoal-border bg-paper-bg dark:bg-charcoal-bg text-ink-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-accent"
                    />
                  </div>
                </div>
              )}

              {/* Activities Selection */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-medium text-ink-secondary dark:text-gray-400">
                    Select Activities for this Plan *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowAddActivityInput(!showAddActivityInput)}
                    className="text-xs text-accent dark:text-accent-light hover:underline font-medium"
                  >
                    {showAddActivityInput ? 'Cancel' : '+ New Activity'}
                  </button>
                </div>

                {/* Inline quick create activity */}
                {showAddActivityInput && (
                  <div className="p-3 mb-2 rounded-lg border border-accent/40 bg-accent/5 dark:bg-accent-dark/20 space-y-2 text-xs">
                    <input
                      type="text"
                      placeholder="Activity name (e.g. Java Development)..."
                      value={newActivityName}
                      onChange={e => setNewActivityName(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded border border-paper-border dark:border-charcoal-border bg-paper-card dark:bg-charcoal-card text-ink-primary dark:text-white"
                    />
                    <input
                      type="text"
                      placeholder="Optional description..."
                      value={newActivityDesc}
                      onChange={e => setNewActivityDesc(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded border border-paper-border dark:border-charcoal-border bg-paper-card dark:bg-charcoal-card text-ink-primary dark:text-white"
                    />
                    <div className="flex justify-end space-x-2 pt-1">
                      <button
                        type="button"
                        onClick={handleQuickAddActivity}
                        className="px-3 py-1 rounded bg-accent text-white font-medium"
                      >
                        Add to list
                      </button>
                    </div>
                  </div>
                )}

                {/* List of selectable work items */}
                <div className="max-h-48 overflow-y-auto space-y-1.5 p-1 border border-paper-border dark:border-charcoal-border rounded-lg bg-paper-bg dark:bg-charcoal-bg">
                  {workItems.length === 0 ? (
                    <p className="text-xs text-ink-muted dark:text-gray-500 p-3 text-center">
                      No activities created yet. Click "+ New Activity" above to create one.
                    </p>
                  ) : (
                    workItems.filter(w => !w.is_archived).map(item => {
                      const isSelected = selectedActivityIds.includes(item.id);
                      return (
                        <div
                          key={item.id}
                          onClick={() => toggleActivitySelection(item.id)}
                          className={`flex items-center space-x-2.5 p-2 rounded-md cursor-pointer transition-colors text-xs ${
                            isSelected
                              ? 'bg-accent/10 dark:bg-accent-dark/20 text-accent dark:text-white font-medium'
                              : 'hover:bg-paper-subtle dark:hover:bg-charcoal-subtle text-ink-secondary dark:text-gray-300'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-accent border-accent text-white'
                                : 'border-paper-border dark:border-charcoal-border bg-paper-card dark:bg-charcoal-card text-transparent'
                            }`}
                          >
                            <Check className="w-3 h-3" />
                          </div>
                          <span className="truncate">{item.name}</span>
                          {item.description && (
                            <span className="text-[11px] text-ink-muted truncate">
                              — {item.description}
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex justify-end space-x-2 pt-2 border-t border-paper-border dark:border-charcoal-border">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-lg border border-paper-border dark:border-charcoal-border text-xs text-ink-secondary dark:text-gray-300 hover:text-ink-primary font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-accent text-white text-xs font-medium hover:bg-accent-hover transition-colors shadow-xs"
                >
                  {editingPlan ? 'Update Plan' : 'Save Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

