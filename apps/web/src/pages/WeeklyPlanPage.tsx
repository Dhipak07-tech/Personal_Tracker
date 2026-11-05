import React, { useState } from 'react';
import {
  Plus,
  Check,
  Archive,
  Edit2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Sparkles
} from 'lucide-react';
import { WorkItem, validateWorkItemName, offsetWeek, parseLocalDate } from '@daymark/shared';
import { useData } from '../context/DataContext';

export const WeeklyPlanPage: React.FC = () => {
  const {
    selectedWeekStart,
    workItems,
    plannedItems,
    createWorkItem,
    updateWorkItem,
    toggleWeeklyPlanItem,
    navigateToPreviousWeek,
    navigateToNextWeek,
    navigateToToday,
    seedDemoScenario
  } = useData();

  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editingDescription, setEditingDescription] = useState('');

  const plannedIds = new Set(plannedItems.map((p: WorkItem) => p.id));
  const activeWorkItems = workItems.filter((w: WorkItem) => !w.is_archived);
  const archivedWorkItems = workItems.filter((w: WorkItem) => w.is_archived);

  const startDay = parseLocalDate(selectedWeekStart);
  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  const weekLabel = `Week of ${monthNames[startDay.getMonth()]} ${startDay.getDate()}, ${startDay.getFullYear()}`;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateWorkItemName(newName);
    if (!validation.isValid) {
      setNameError(validation.error || 'Invalid name');
      return;
    }
    setNameError(null);
    try {
      await createWorkItem(newName.trim(), newDescription.trim() || null);
      setNewName('');
      setNewDescription('');
    } catch (err: any) {
      setNameError(err.message || 'Failed to create work item');
    }
  };

  const startEditing = (item: WorkItem) => {
    setEditingId(item.id);
    setEditingName(item.name);
    setEditingDescription(item.description || '');
  };

  const saveEditing = async (id: string) => {
    const validation = validateWorkItemName(editingName);
    if (!validation.isValid) return;
    await updateWorkItem(id, {
      name: editingName.trim(),
      description: editingDescription.trim() || null
    });
    setEditingId(null);
  };

  const handleArchive = async (id: string, currentStatus: boolean) => {
    await updateWorkItem(id, { is_archived: !currentStatus });
  };

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto w-full">
      {/* Header & Week Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-paper-border dark:border-charcoal-border">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-gray-400">
            Weekly Planning
          </span>
          <h1 className="font-serif text-2xl font-bold text-ink-primary dark:text-white tracking-tight">
            {weekLabel}
          </h1>
          <p className="text-xs text-ink-secondary dark:text-gray-400 mt-0.5">
            Activities selected here automatically appear on all 7 days of this week.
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

      {/* Quick Seed Banner */}
      {workItems.length === 0 && (
        <div className="mb-6 p-4 rounded-xl bg-accent/5 dark:bg-accent-dark/20 border border-accent/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <Sparkles className="w-5 h-5 text-accent dark:text-accent-light shrink-0" />
            <div>
              <h4 className="text-xs font-semibold text-ink-primary dark:text-white">
                Quick Setup: Load Default Activities
              </h4>
              <p className="text-xs text-ink-secondary dark:text-gray-400">
                Instantly load the 4 standard activities: Java Development, Dance, Reading Book, College Work.
              </p>
            </div>
          </div>
          <button
            onClick={seedDemoScenario}
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-accent text-white hover:bg-accent-hover transition-colors shrink-0"
          >
            Load Activities
          </button>
        </div>
      )}

      {/* Grid: Create Activity & Weekly Activities List */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Create New Activity */}
        <div className="lg:col-span-1">
          <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-5 shadow-xs sticky top-6">
            <h2 className="font-serif font-semibold text-base text-ink-primary dark:text-white mb-3">
              Add New Activity
            </h2>
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-ink-secondary dark:text-gray-400 mb-1">
                  Activity Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Java Development, Dance..."
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-paper-border dark:border-charcoal-border bg-paper-bg dark:bg-charcoal-bg text-ink-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-accent"
                />
                {nameError && <p className="text-xs text-red-500 mt-1">{nameError}</p>}
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary dark:text-gray-400 mb-1">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Core microservices, reading chapters 4-5..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-paper-border dark:border-charcoal-border bg-paper-bg dark:bg-charcoal-bg text-ink-primary dark:text-white focus:outline-none focus:ring-1 focus:ring-accent resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2 px-3 rounded-lg bg-accent text-white text-xs font-medium hover:bg-accent-hover transition-colors shadow-xs flex items-center justify-center space-x-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Save to Plan</span>
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Master Activities & Weekly Inclusions */}
        <div className="lg:col-span-2 space-y-6">
          {/* Active Activities */}
          <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-paper-border dark:border-charcoal-border">
              <div>
                <h2 className="font-serif font-semibold text-base text-ink-primary dark:text-white">
                  Activities for This Week
                </h2>
                <p className="text-xs text-ink-secondary dark:text-gray-400">
                  Toggle checkmark to include or exclude an activity from this week's plan.
                </p>
              </div>
              <span className="text-xs px-2 py-0.5 rounded-full bg-paper-subtle dark:bg-charcoal-subtle text-ink-secondary dark:text-gray-400 font-medium">
                {plannedItems.length} active in week
              </span>
            </div>

            {activeWorkItems.length === 0 ? (
              <p className="text-xs text-ink-muted dark:text-gray-500 py-6 text-center">
                No activities created yet. Use the form on the left to add your first work item.
              </p>
            ) : (
              <div className="space-y-2.5">
                {activeWorkItems.map((item: WorkItem) => {
                  const isPlanned = plannedIds.has(item.id);
                  const isEditing = editingId === item.id;

                  if (isEditing) {
                    return (
                      <div
                        key={item.id}
                        className="p-3 rounded-lg border border-accent bg-paper-subtle dark:bg-charcoal-subtle space-y-2"
                      >
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          className="w-full text-xs px-2.5 py-1.5 rounded border border-paper-border dark:border-charcoal-border bg-paper-card dark:bg-charcoal-card text-ink-primary dark:text-white font-medium"
                        />
                        <input
                          type="text"
                          placeholder="Optional description"
                          value={editingDescription}
                          onChange={(e) => setEditingDescription(e.target.value)}
                          className="w-full text-xs px-2.5 py-1.5 rounded border border-paper-border dark:border-charcoal-border bg-paper-card dark:bg-charcoal-card text-ink-primary dark:text-white"
                        />
                        <div className="flex justify-end space-x-2 pt-1">
                          <button
                            onClick={() => setEditingId(null)}
                            className="px-2.5 py-1 text-xs text-ink-secondary dark:text-gray-400 hover:text-ink-primary"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => saveEditing(item.id)}
                            className="px-3 py-1 text-xs rounded bg-accent text-white font-medium"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between p-3 rounded-lg border transition-all ${
                        isPlanned
                          ? 'border-accent/40 bg-accent/5 dark:bg-accent-dark/15 shadow-xs'
                          : 'border-paper-border dark:border-charcoal-border bg-paper-bg dark:bg-charcoal-bg opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center space-x-3 min-w-0 flex-1">
                        <button
                          onClick={() => toggleWeeklyPlanItem(item.id)}
                          className={`w-6 h-6 rounded-md flex items-center justify-center transition-all ${
                            isPlanned
                              ? 'bg-accent text-white'
                              : 'border border-paper-border dark:border-charcoal-border bg-paper-card dark:bg-charcoal-card text-transparent hover:border-accent'
                          }`}
                          title={isPlanned ? 'Remove from this week' : 'Add to this week'}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <div className="min-w-0">
                          <span className="font-serif font-medium text-sm text-ink-primary dark:text-white truncate block">
                            {item.name}
                          </span>
                          {item.description && (
                            <span className="text-xs text-ink-secondary dark:text-gray-400 truncate block">
                              {item.description}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center space-x-1 shrink-0 ml-2">
                        <button
                          onClick={() => startEditing(item)}
                          className="p-1.5 rounded text-ink-muted hover:text-ink-primary dark:hover:text-white hover:bg-paper-subtle dark:hover:bg-charcoal-subtle transition-colors"
                          title="Edit activity"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleArchive(item.id, item.is_archived)}
                          className="p-1.5 rounded text-ink-muted hover:text-amber-600 hover:bg-paper-subtle dark:hover:bg-charcoal-subtle transition-colors"
                          title="Archive activity"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Archived Activities */}
          {archivedWorkItems.length > 0 && (
            <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-5 shadow-xs">
              <h3 className="font-serif font-medium text-sm text-ink-secondary dark:text-gray-400 mb-2">
                Archived Activities ({archivedWorkItems.length})
              </h3>
              <p className="text-xs text-ink-muted dark:text-gray-500 mb-3">
                Historical records remain intact. You can restore archived activities at any time.
              </p>
              <div className="space-y-2">
                {archivedWorkItems.map((item: WorkItem) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-paper-subtle dark:bg-charcoal-subtle border border-paper-border dark:border-charcoal-border text-xs"
                  >
                    <span className="line-through text-ink-muted dark:text-gray-500 font-medium">
                      {item.name}
                    </span>
                    <button
                      onClick={() => handleArchive(item.id, item.is_archived)}
                      className="text-xs text-accent dark:text-accent-light hover:underline font-medium"
                    >
                      Unarchive
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
