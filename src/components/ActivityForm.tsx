import { useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import {
  ALL_WEEKDAYS,
  WEEKDAY_OPTIONS,
  formatVerboseDuration,
} from '../lib/date-utils'
import { validateEstimatedDuration } from '../lib/calculations'
import type { PlanningScope } from '../types/daymark'

export interface ActivityFormPayload {
  name: string
  description: string | null
  estimatedMinutes: number
  planningScope: PlanningScope
  weekdays: number[]
  planDate: string
}

interface ActivityFormProps {
  defaultScope: PlanningScope
  defaultDate: string
  lockScope?: PlanningScope
  busy?: boolean
  submitLabel?: string
  onCancel?: () => void
  onSubmit: (payload: ActivityFormPayload) => Promise<boolean | void>
}

export function ActivityForm({
  defaultScope,
  defaultDate,
  lockScope,
  busy = false,
  submitLabel = 'Save activity',
  onCancel,
  onSubmit,
}: ActivityFormProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [estHours, setEstHours] = useState('1')
  const [estMinutes, setEstMinutes] = useState('0')
  const [scope, setScope] = useState<PlanningScope>(lockScope ?? defaultScope)
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5])
  const [planDate, setPlanDate] = useState(defaultDate)
  const [formError, setFormError] = useState('')

  const activeScope = lockScope ?? scope
  const durationCheck = validateEstimatedDuration(estHours, estMinutes)

  const toggleWeekday = (iso: number) => {
    setFormError('')
    setWeekdays((current) =>
      current.includes(iso)
        ? current.filter((day) => day !== iso)
        : ALL_WEEKDAYS.filter((day) => day === iso || current.includes(day)),
    )
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setFormError('')

    if (!name.trim()) {
      setFormError('Activity name is required.')
      return
    }
    if (!durationCheck.valid) {
      setFormError(durationCheck.error ?? 'Enter a valid estimated duration.')
      return
    }
    if (activeScope === 'weekly' && weekdays.length === 0) {
      setFormError('Select at least one weekday for a weekly activity.')
      return
    }
    if (activeScope === 'daily' && !planDate) {
      setFormError('Select a date for a day-wise activity.')
      return
    }

    const ok = await onSubmit({
      name: name.trim(),
      description: description.trim() || null,
      estimatedMinutes: durationCheck.totalMinutes,
      planningScope: activeScope,
      weekdays: [...weekdays],
      planDate,
    })

    if (ok !== false) {
      setName('')
      setDescription('')
      setEstHours('1')
      setEstMinutes('0')
      setFormError('')
    }
  }

  return (
    <form className="activity-create-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
      <div className="activity-form-grid">
        <label className="field-label activity-name-field">
          ACTIVITY NAME *
          <input
            aria-label="Activity name"
            className="text-input"
            required
            placeholder={
              activeScope === 'daily'
                ? 'e.g. Complete Java Collections'
                : 'e.g. Java Practice'
            }
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              setFormError('')
            }}
          />
        </label>

        <label className="field-label activity-desc-field">
          DESCRIPTION (OPTIONAL)
          <input
            aria-label="Description"
            className="text-input"
            placeholder="A short note or focus area"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
      </div>

      <div className="activity-form-row">
        <div className="field-label">
          ESTIMATED DURATION *
          <div className="duration-inputs">
            <span className="minutes-input">
              <input
                aria-label="Estimated hours"
                type="number"
                min="0"
                max="24"
                step="1"
                required
                value={estHours}
                onChange={(event) => {
                  setEstHours(event.target.value)
                  setFormError('')
                }}
              />
              <em>hr</em>
            </span>
            <span className="minutes-input">
              <input
                aria-label="Estimated minutes"
                type="number"
                min="0"
                max="59"
                step="1"
                placeholder="0"
                value={estMinutes}
                onChange={(event) => {
                  setEstMinutes(event.target.value)
                  setFormError('')
                }}
              />
              <em>min</em>
            </span>
            <span className="duration-preview">
              {durationCheck.valid
                ? formatVerboseDuration(durationCheck.totalMinutes)
                : 'Enter > 0 min'}
            </span>
          </div>
        </div>

        {!lockScope && (
          <div className="field-label">
            PLANNING TYPE
            <div className="view-switch compact-switch" role="group" aria-label="Planning type">
              <button
                type="button"
                className={activeScope === 'weekly' ? 'selected' : ''}
                onClick={() => {
                  setScope('weekly')
                  setFormError('')
                }}
              >
                Weekly
              </button>
              <button
                type="button"
                className={activeScope === 'daily' ? 'selected' : ''}
                onClick={() => {
                  setScope('daily')
                  setFormError('')
                }}
              >
                Specific date
              </button>
            </div>
          </div>
        )}

        {activeScope === 'daily' && (
          <label className="field-label">
            DATE *
            <input
              aria-label="Activity date"
              type="date"
              className="text-input"
              required
              value={planDate}
              onChange={(event) => {
                setPlanDate(event.target.value)
                setFormError('')
              }}
            />
          </label>
        )}
      </div>

      {activeScope === 'weekly' && (
        <div className="weekday-picker-block">
          <div className="weekday-picker-head">
            <span className="field-label-inline">REPEAT ON WEEKDAYS *</span>
            <div className="weekday-presets">
              <button
                type="button"
                className="quiet-action"
                onClick={() => setWeekdays([1, 2, 3, 4, 5])}
              >
                Mon–Fri
              </button>
              <button
                type="button"
                className="quiet-action"
                onClick={() => setWeekdays([...ALL_WEEKDAYS])}
              >
                Daily
              </button>
            </div>
          </div>
          <div className="weekday-pills" role="group" aria-label="Select weekdays">
            {WEEKDAY_OPTIONS.map((day) => {
              const active = weekdays.includes(day.iso)
              return (
                <button
                  key={day.iso}
                  type="button"
                  aria-pressed={active}
                  className={`weekday-pill ${active ? 'selected' : ''}`}
                  onClick={() => toggleWeekday(day.iso)}
                >
                  {day.short}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {formError && (
        <div className="auth-message" role="alert">
          {formError}
        </div>
      )}

      <div className="activity-form-actions">
        {onCancel && (
          <button
            type="button"
            className="secondary-button"
            disabled={busy}
            onClick={onCancel}
          >
            Cancel
          </button>
        )}
        <button type="submit" className="primary-button" disabled={busy}>
          <Plus size={16} /> {busy ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
