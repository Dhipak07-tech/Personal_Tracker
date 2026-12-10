import { useState, type FormEvent } from 'react'
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Pencil,
  Trash2,
  X,
} from 'lucide-react'
import {
  ALL_WEEKDAYS,
  WEEKDAY_OPTIONS,
  addDays,
  formatVerboseDuration,
  formatWeekdaySummary,
  fromDateKey,
  isoWeekdayOf,
  normalizeWeekdays,
  splitMinutes,
  toDateKey,
} from '../lib/date-utils'
import {
  resolvePlannedItemsForDate,
  validateEstimatedDuration,
} from '../lib/calculations'
import { formatSupabaseError, supabase } from '../lib/supabase'
import { ActivityForm, type ActivityFormPayload } from '../components/ActivityForm'
import { ConfirmDialog } from '../components/ConfirmDialog'
import type { DayOverride, Plan, WorkItem } from '../types/daymark'

interface PlanPageProps {
  userId: string
  items: WorkItem[]
  plan?: Plan
  plans: Record<string, Plan>
  overrides: DayOverride[]
  weekStart: string
  selectedDate: string
  onSelectDate: (nextDate: string) => void
  onShiftWeek: (days: number) => void
  onReload: () => Promise<void>
}

export function PlanPage({
  userId,
  items,
  plan,
  plans,
  overrides,
  weekStart,
  selectedDate,
  onSelectDate,
  onShiftWeek,
  onReload,
}: PlanPageProps) {
  const [tab, setTab] = useState<'weekly' | 'daily'>('weekly')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editEstHours, setEditEstHours] = useState('0')
  const [editEstMinutes, setEditEstMinutes] = useState('30')
  const [editError, setEditError] = useState('')
  const [archiveTarget, setArchiveTarget] = useState<WorkItem | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [successNotice, setSuccessNotice] = useState('')

  const planItems = plan?.weekly_plan_items ?? []
  const planItemMap = new Map(planItems.map((entry) => [entry.work_item_id, entry]))
  const selectedIds = planItems.map((entry) => entry.work_item_id)

  const activeWeeklyItems = items.filter(
    (item) => !item.is_archived && item.planning_scope !== 'daily',
  )
  const archived = items.filter((item) => item.is_archived)

  // Day-wise view resolved items for selectedDate
  const dayPlanObj = plans[toDateKey(fromDateKey(selectedDate))] ?? plan
  const dayWeekPlan =
    plans[
      toDateKey(
        addDays(
          fromDateKey(selectedDate),
          -((fromDateKey(selectedDate).getDay() + 6) % 7),
        ),
      )
    ] ?? dayPlanObj
  const dayOverrides = overrides.filter((entry) => entry.plan_date === selectedDate)
  const itemDefaultsMap = new Map(
    items.map((item) => [
      item.id,
      {
        estimated_minutes: item.estimated_minutes,
        planning_scope: item.planning_scope,
      },
    ]),
  )
  const archivedIds = new Set(archived.map((item) => item.id))
  const resolvedDayEntries = resolvePlannedItemsForDate(
    (dayWeekPlan?.weekly_plan_items ?? []).filter(
      (entry) => !archivedIds.has(entry.work_item_id),
    ),
    isoWeekdayOf(selectedDate),
    dayOverrides.filter((entry) => !archivedIds.has(entry.work_item_id)),
    [],
    itemDefaultsMap,
  )

  const ensureWeekPlanId = async (): Promise<string | null> => {
    if (!supabase) return null
    if (plan?.id) return plan.id
    const { data, error } = await supabase
      .from('weekly_plans')
      .upsert({ user_id: userId, week_start: weekStart }, { onConflict: 'user_id,week_start' })
      .select('id')
      .single()
    if (error) {
      setNotice(formatSupabaseError(error))
      return null
    }
    return data.id
  }

  const setIncluded = async (
    item: WorkItem,
    checked: boolean,
    weekdays: number[] = [...ALL_WEEKDAYS],
  ) => {
    if (!supabase || busy) return
    setBusy(true)
    setNotice('')
    setSuccessNotice('')
    try {
      const planId = await ensureWeekPlanId()
      if (!planId) return

      const result = checked
        ? await supabase
            .from('weekly_plan_items')
            .upsert(
              {
                weekly_plan_id: planId,
                work_item_id: item.id,
                weekdays: normalizeWeekdays(weekdays),
              },
              { onConflict: 'weekly_plan_id,work_item_id' },
            )
        : await supabase
            .from('weekly_plan_items')
            .delete()
            .eq('weekly_plan_id', planId)
            .eq('work_item_id', item.id)

      if (result.error) {
        setNotice(formatSupabaseError(result.error))
      } else {
        await onReload()
      }
    } catch (err) {
      setNotice(formatSupabaseError(err))
    } finally {
      setBusy(false)
    }
  }

  const toggleItemWeekday = async (item: WorkItem, iso: number) => {
    if (!supabase || busy) return
    const currentEntry = planItemMap.get(item.id)
    if (!currentEntry) return
    const currentDays = normalizeWeekdays(currentEntry.weekdays)
    const nextDays = currentDays.includes(iso)
      ? currentDays.filter((day) => day !== iso)
      : ALL_WEEKDAYS.filter((day) => day === iso || currentDays.includes(day))

    if (nextDays.length === 0) {
      setNotice('Keep at least one weekday selected, or uncheck the activity to remove it from this week.')
      return
    }

    setBusy(true)
    setNotice('')
    setSuccessNotice('')
    try {
      const planId = await ensureWeekPlanId()
      if (!planId) return
      const { error } = await supabase
        .from('weekly_plan_items')
        .update({ weekdays: nextDays })
        .eq('weekly_plan_id', planId)
        .eq('work_item_id', item.id)
      if (error) {
        setNotice(formatSupabaseError(error))
      } else {
        await onReload()
      }
    } catch (err) {
      setNotice(formatSupabaseError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleCreateActivity = async (payload: ActivityFormPayload): Promise<boolean> => {
    if (!supabase || busy) return false
    setBusy(true)
    setNotice('')
    setSuccessNotice('')
    try {
      const { data: createdItem, error: createError } = await supabase
        .from('work_items')
        .insert({
          user_id: userId,
          name: payload.name,
          description: payload.description,
          estimated_minutes: payload.estimatedMinutes,
          planning_scope: payload.planningScope,
        })
        .select('id')
        .single()

      if (createError) {
        setNotice(formatSupabaseError(createError))
        return false
      }

      if (payload.planningScope === 'weekly') {
        const planId = await ensureWeekPlanId()
        if (!planId) return false
        const { error: linkError } = await supabase
          .from('weekly_plan_items')
          .upsert(
            {
              weekly_plan_id: planId,
              work_item_id: createdItem.id,
              weekdays: normalizeWeekdays(payload.weekdays),
            },
            { onConflict: 'weekly_plan_id,work_item_id' },
          )
        if (linkError) {
          setNotice(formatSupabaseError(linkError))
          return false
        }
        setSuccessNotice(
          `Added "${payload.name}" (${formatVerboseDuration(payload.estimatedMinutes)}, ${formatWeekdaySummary(payload.weekdays)}).`,
        )
      } else {
        const { error: overrideError } = await supabase
          .from('daily_plan_overrides')
          .upsert(
            {
              user_id: userId,
              work_item_id: createdItem.id,
              plan_date: payload.planDate,
              included: true,
              estimated_minutes: payload.estimatedMinutes,
            },
            { onConflict: 'user_id,plan_date,work_item_id' },
          )
        if (overrideError) {
          setNotice(formatSupabaseError(overrideError))
          return false
        }
        onSelectDate(payload.planDate)
        setSuccessNotice(
          `Added "${payload.name}" (${formatVerboseDuration(payload.estimatedMinutes)}) for ${payload.planDate}.`,
        )
      }

      await onReload()
      return true
    } catch (err) {
      setNotice(formatSupabaseError(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  const startEdit = (item: WorkItem) => {
    const { hours, minutes } = splitMinutes(item.estimated_minutes)
    setEditingId(item.id)
    setEditName(item.name)
    setEditDescription(item.description ?? '')
    setEditEstHours(String(hours))
    setEditEstMinutes(String(minutes))
    setEditError('')
    setNotice('')
  }

  const saveEdit = async (event: FormEvent, item: WorkItem) => {
    event.preventDefault()
    if (!supabase || busy) return
    if (!editName.trim()) {
      setEditError('Activity name is required.')
      return
    }
    const check = validateEstimatedDuration(editEstHours, editEstMinutes)
    if (!check.valid) {
      setEditError(check.error ?? 'Enter a valid estimated duration.')
      return
    }

    setBusy(true)
    setNotice('')
    setEditError('')
    setSuccessNotice('')
    try {
      const { error } = await supabase
        .from('work_items')
        .update({
          name: editName.trim(),
          description: editDescription.trim() || null,
          estimated_minutes: check.totalMinutes,
        })
        .eq('id', item.id)
      if (error) {
        setNotice(formatSupabaseError(error))
      } else {
        setEditingId(null)
        await onReload()
      }
    } catch (err) {
      setNotice(formatSupabaseError(err))
    } finally {
      setBusy(false)
    }
  }

  const archiveItem = async (item: WorkItem, isArchived: boolean) => {
    if (!supabase || busy) return
    setBusy(true)
    setNotice('')
    setSuccessNotice('')
    try {
      const { error } = await supabase
        .from('work_items')
        .update({ is_archived: isArchived })
        .eq('id', item.id)
      if (error) {
        setNotice(formatSupabaseError(error))
      } else {
        setArchiveTarget(null)
        await onReload()
      }
    } catch (err) {
      setNotice(formatSupabaseError(err))
    } finally {
      setBusy(false)
    }
  }

  const removeFromSelectedDate = async (workItemId: string) => {
    if (!supabase || busy) return
    setBusy(true)
    setNotice('')
    setSuccessNotice('')
    try {
      const { error } = await supabase.from('daily_plan_overrides').upsert(
        {
          user_id: userId,
          work_item_id: workItemId,
          plan_date: selectedDate,
          included: false,
        },
        { onConflict: 'user_id,plan_date,work_item_id' },
      )
      if (error) {
        setNotice(formatSupabaseError(error))
      } else {
        await onReload()
      }
    } catch (err) {
      setNotice(formatSupabaseError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">WEEKLY RHYTHMS &amp; DAY-WISE PLANS</p>
          <h1>Planning</h1>
          <p className="subheading">
            Schedule recurring weekly habits by weekday or plan activities for a specific date.
          </p>
        </div>
        <div className="view-switch" role="group" aria-label="Planning mode">
          <button
            type="button"
            className={tab === 'weekly' ? 'selected' : ''}
            onClick={() => setTab('weekly')}
          >
            Weekly Plan
          </button>
          <button
            type="button"
            className={tab === 'daily' ? 'selected' : ''}
            onClick={() => setTab('daily')}
          >
            Day-wise Plan
          </button>
        </div>
      </div>

      {notice && (
        <div className="notice error-notice" role="alert">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="Dismiss">
            <X size={15} />
          </button>
        </div>
      )}

      {successNotice && (
        <div className="notice success-notice" role="status">
          <span>{successNotice}</span>
          <button type="button" onClick={() => setSuccessNotice('')} aria-label="Dismiss">
            <X size={15} />
          </button>
        </div>
      )}

      {tab === 'weekly' ? (
        <>
          <div className="plan-week-label">
            <CalendarDays size={19} /> Week of{' '}
            {new Intl.DateTimeFormat('en', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            }).format(fromDateKey(weekStart))}
            <span> · {selectedIds.length} scheduled</span>
            <div className="week-shift-controls">
              <button
                type="button"
                className="icon-button"
                aria-label="Previous week"
                onClick={() => onShiftWeek(-7)}
              >
                <ArrowLeft size={15} />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label="Next week"
                onClick={() => onShiftWeek(7)}
              >
                <ArrowRight size={15} />
              </button>
            </div>
          </div>

          <section className="work-panel plan-panel">
            <div className="panel-title">
              <div>
                <h2>Weekly activities</h2>
                <p>
                  Choose which activities run this week and pick the specific weekdays for each.
                </p>
              </div>
              <span className="item-count">{activeWeeklyItems.length} active</span>
            </div>

            {activeWeeklyItems.length ? (
              activeWeeklyItems.map((item) => {
                const planEntry = planItemMap.get(item.id)
                const isChecked = Boolean(planEntry)
                const entryDays = normalizeWeekdays(planEntry?.weekdays)

                return editingId === item.id ? (
                  <form
                    key={item.id}
                    className="plan-item plan-item-edit"
                    onSubmit={(event) => void saveEdit(event, item)}
                  >
                    <div className="edit-item-stack">
                      <div className="add-item-fields">
                        <input
                          aria-label="Edit activity name"
                          required
                          value={editName}
                          onChange={(event) => {
                            setEditName(event.target.value)
                            setEditError('')
                          }}
                        />
                        <input
                          aria-label="Edit activity description"
                          placeholder="Description (optional)"
                          value={editDescription}
                          onChange={(event) => setEditDescription(event.target.value)}
                        />
                      </div>
                      <div className="duration-inputs">
                        <span className="minutes-input">
                          <input
                            aria-label="Edit estimated hours"
                            type="number"
                            min="0"
                            max="24"
                            step="1"
                            value={editEstHours}
                            onChange={(event) => {
                              setEditEstHours(event.target.value)
                              setEditError('')
                            }}
                          />
                          <em>hr</em>
                        </span>
                        <span className="minutes-input">
                          <input
                            aria-label="Edit estimated minutes"
                            type="number"
                            min="0"
                            max="59"
                            step="1"
                            value={editEstMinutes}
                            onChange={(event) => {
                              setEditEstMinutes(event.target.value)
                              setEditError('')
                            }}
                          />
                          <em>min</em>
                        </span>
                      </div>
                      {editError && <div className="auth-message">{editError}</div>}
                    </div>
                    <div className="edit-actions">
                      <button
                        type="submit"
                        className="primary-button compact"
                        disabled={busy}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="secondary-button compact"
                        disabled={busy}
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div key={item.id} className="plan-item">
                    <label className="plan-checkbox">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(event) =>
                          void setIncluded(item, event.target.checked, entryDays)
                        }
                        disabled={busy}
                      />
                      <span>
                        <Check size={14} />
                      </span>
                    </label>
                    <div className="plan-item-copy">
                      <div className="plan-item-title-row">
                        <strong>{item.name}</strong>
                        <span className="estimate-badge">
                          Est. {formatVerboseDuration(item.estimated_minutes)}
                        </span>
                        {isChecked && (
                          <span className="weekday-badge">
                            {formatWeekdaySummary(entryDays)}
                          </span>
                        )}
                      </div>
                      {item.description && <small>{item.description}</small>}
                      {isChecked && (
                        <div
                          className="inline-weekday-pills"
                          role="group"
                          aria-label={`${item.name} weekdays`}
                        >
                          {WEEKDAY_OPTIONS.map((day) => {
                            const selected = entryDays.includes(day.iso)
                            return (
                              <button
                                key={day.iso}
                                type="button"
                                aria-label={`${item.name} ${day.label}`}
                                aria-pressed={selected}
                                disabled={busy}
                                className={`mini-weekday-pill ${selected ? 'selected' : ''}`}
                                onClick={() => void toggleItemWeekday(item, day.iso)}
                              >
                                {day.short}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="quiet-action"
                      disabled={busy}
                      title="Edit activity"
                      aria-label={`Edit ${item.name}`}
                      onClick={() => startEdit(item)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="quiet-action"
                      disabled={busy}
                      title="Archive activity"
                      aria-label={`Archive ${item.name}`}
                      onClick={() => setArchiveTarget(item)}
                    >
                      <Archive size={16} />
                    </button>
                  </div>
                )
              })
            ) : (
              <div className="plan-empty">
                No weekly activities yet. Create your first weekly activity below.
              </div>
            )}

            <div className="form-divider-section">
              <h3>Add new activity</h3>
              <ActivityForm
                defaultScope="weekly"
                defaultDate={selectedDate}
                busy={busy}
                submitLabel="Add activity"
                onSubmit={handleCreateActivity}
              />
            </div>
          </section>
        </>
      ) : (
        <>
          <div className="plan-week-label">
            <CalendarDays size={19} />
            <span>
              Day-wise plan for{' '}
              <strong>
                {new Intl.DateTimeFormat('en', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                }).format(fromDateKey(selectedDate))}
              </strong>
            </span>
            <div className="week-shift-controls">
              <input
                aria-label="Select day-wise plan date"
                type="date"
                className="text-input compact-date"
                value={selectedDate}
                onChange={(event) => event.target.value && onSelectDate(event.target.value)}
              />
            </div>
          </div>

          <section className="work-panel plan-panel">
            <div className="panel-title">
              <div>
                <h2>Activities for this date</h2>
                <p>
                  Combines day-wise activities created for this date with weekly activities scheduled on this weekday.
                </p>
              </div>
              <span className="item-count">{resolvedDayEntries.length} planned</span>
            </div>

            {resolvedDayEntries.length ? (
              resolvedDayEntries.map((entry) => {
                const item = items.find((candidate) => candidate.id === entry.work_item_id)
                if (!item) return null
                return (
                  <div key={entry.work_item_id} className="plan-item">
                    <div className="plan-item-copy">
                      <div className="plan-item-title-row">
                        <strong>{item.name}</strong>
                        <span className={`source-badge ${entry.source}`}>
                          {entry.source === 'weekly' ? 'Weekly' : 'Day-wise'}
                        </span>
                        <span className="estimate-badge">
                          Est. {formatVerboseDuration(entry.estimated_minutes)}
                        </span>
                      </div>
                      {item.description && <small>{item.description}</small>}
                    </div>
                    <button
                      type="button"
                      className="quiet-action"
                      disabled={busy}
                      title="Remove from this date"
                      aria-label={`Remove ${item.name} from ${selectedDate}`}
                      onClick={() => void removeFromSelectedDate(item.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )
              })
            ) : (
              <div className="plan-empty">
                No activities scheduled for this date yet. Add a day-wise activity below.
              </div>
            )}

            <div className="form-divider-section">
              <h3>Add day-wise activity</h3>
              <ActivityForm
                defaultScope="daily"
                defaultDate={selectedDate}
                busy={busy}
                submitLabel="Add activity"
                onSubmit={handleCreateActivity}
              />
            </div>
          </section>
        </>
      )}

      {archived.length > 0 && (
        <section className="work-panel plan-panel range-panel">
          <div className="panel-title">
            <div>
              <h2>Archived activities</h2>
              <p>Historical logs stay attached to these items.</p>
            </div>
            <button
              type="button"
              className="quiet-action"
              onClick={() => setShowArchived((prev) => !prev)}
            >
              {showArchived ? 'Hide' : `Show (${archived.length})`}
            </button>
          </div>
          {showArchived &&
            archived.map((item) => (
              <div key={item.id} className="plan-item">
                <div className="plan-item-copy">
                  <div className="plan-item-title-row">
                    <strong>{item.name}</strong>
                    <span className="estimate-badge">
                      Est. {formatVerboseDuration(item.estimated_minutes)}
                    </span>
                  </div>
                  {item.description && <small>{item.description}</small>}
                </div>
                <button
                  type="button"
                  className="secondary-button compact"
                  disabled={busy}
                  onClick={() => void archiveItem(item, false)}
                >
                  <ArchiveRestore size={14} /> Restore
                </button>
              </div>
            ))}
        </section>
      )}

      <p className="page-note">
        Weekly activities appear only on their selected weekdays. Day-wise activities appear strictly on their chosen date. Historical daily logs remain attached to their original date.
      </p>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={`Archive "${archiveTarget?.name ?? ''}"?`}
        message="This hides the activity from active selection while keeping all of your historical daily logs and performance statistics intact."
        confirmLabel="Archive activity"
        danger
        busy={busy}
        onConfirm={() => archiveTarget && void archiveItem(archiveTarget, true)}
        onCancel={() => setArchiveTarget(null)}
      />
    </>
  )
}
