import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Clock3,
  Download,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  Sun,
  Target,
  WifiOff,
  X,
} from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import {
  addDays,
  combineDuration,
  formatDuration,
  formatVerboseDuration,
  fromDateKey,
  isoWeekdayOf,
  mondayOf,
  monthCells,
  moveMonth,
  normalizeWeekdays,
  splitMinutes,
  toDateKey,
  weekDates,
} from './lib/date-utils'
import {
  attachItemNames,
  average,
  isValidDuration,
  percentagePointChange,
  replaceDayLog,
  resolvePlannedItemsForDate,
  summarizeDay,
  validateDayEntry,
  type DailyEntry,
  type PlannedActivity,
  type WorkStatus,
} from './lib/calculations'
import { formatSupabaseError, hasSupabaseConfig, supabase } from './lib/supabase'
import { APK_RELEASE } from './lib/release-info'
import { ActivityForm, type ActivityFormPayload } from './components/ActivityForm'
import { ConfirmDialog } from './components/ConfirmDialog'
import { AuthScreen } from './pages/AuthScreen'
import { DownloadPage } from './pages/DownloadPage'
import { PlanPage } from './pages/PlanPage'
import type { CalendarView, DayOverride, Log, Page, Plan, WorkItem } from './types/daymark'
import './App.css'

const nav = [
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'plan', label: 'Weekly plan', icon: Target },
  { id: 'performance', label: 'Performance', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
] as const

const statuses: Array<{ value: WorkStatus; label: string }> = [
  { value: 'not_started', label: 'Not started' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'not_completed', label: 'Not completed' },
]

const statusLabel = (status: WorkStatus) =>
  statuses.find((item) => item.value === status)?.label ?? 'Not started'

const getTodayKey = () => toDateKey(new Date())

const hasRecoveryInUrl = () => {
  if (typeof window === 'undefined') return false
  return (
    window.location.hash.includes('type=recovery') ||
    window.location.search.includes('type=recovery')
  )
}

function App() {
  const [routePath, setRoutePath] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname || '/' : '/',
  )
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(() => !supabase)
  const [authRecovery, setAuthRecovery] = useState(() => hasRecoveryInUrl())
  const [page, setPage] = useState<Page>('calendar')
  const [todayDateKey, setTodayDateKey] = useState(getTodayKey)
  const [selectedDate, setSelectedDate] = useState(getTodayKey)
  const [view, setView] = useState<CalendarView>('week')
  const [theme, setTheme] = useState(() => localStorage.getItem('daymark-theme') ?? 'system')
  const [items, setItems] = useState<WorkItem[]>([])
  const [plans, setPlans] = useState<Record<string, Plan>>({})
  const [overrides, setOverrides] = useState<DayOverride[]>([])
  const [logs, setLogs] = useState<Log[]>([])
  const [isLoadingData, setIsLoadingData] = useState(false)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [error, setError] = useState('')
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [extraActivityId, setExtraActivityId] = useState('')
  const [dayOverrideBusy, setDayOverrideBusy] = useState(false)
  const [showQuickAdd, setShowQuickAdd] = useState(false)
  const [quickAddBusy, setQuickAddBusy] = useState(false)
  const loadSeqRef = useRef(0)

  const navigate = useCallback((nextPath: string) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath)
    }
    setRoutePath(nextPath)
  }, [])

  useEffect(() => {
    const onPopState = () => {
      setRoutePath(window.location.pathname || '/')
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    const refreshToday = () => {
      const nextToday = getTodayKey()
      setTodayDateKey((prev) => (prev === nextToday ? prev : nextToday))
    }
    const timer = window.setInterval(refreshToday, 60_000)
    window.addEventListener('focus', refreshToday)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refreshToday)
    }
  }, [])

  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (!active) return
        if (sessionError) {
          setError(formatSupabaseError(sessionError))
        }
        setSession(data.session)
        setAuthReady(true)
      })
      .catch((err) => {
        if (!active) return
        setError(formatSupabaseError(err))
        setAuthReady(true)
      })

    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'PASSWORD_RECOVERY') {
        setAuthRecovery(true)
      }
      if (event === 'SIGNED_OUT') {
        setItems([])
        setPlans({})
        setOverrides([])
        setLogs([])
        setAuthRecovery(false)
        setSaveState('idle')
      }
    })
    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      const resolved = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
      document.documentElement.dataset.theme = resolved
      const themeMeta = document.querySelector('meta[name="theme-color"]')
      if (themeMeta) {
        themeMeta.setAttribute('content', resolved === 'dark' ? '#202226' : '#f6f6f3')
      }
    }
    applyTheme()
    localStorage.setItem('daymark-theme', theme)
    media.addEventListener('change', applyTheme)
    return () => media.removeEventListener('change', applyTheme)
  }, [theme])

  const selected = useMemo(() => fromDateKey(selectedDate), [selectedDate])
  const weekStart = useMemo(() => toDateKey(mondayOf(selected)), [selected])
  const week = useMemo(() => weekDates(selected), [selected])
  const monthGrid = useMemo(() => monthCells(selected), [selected])
  const plan = plans[weekStart]

  const itemDefaultsMap = useMemo(
    () =>
      new Map(
        items.map((item) => [
          item.id,
          {
            estimated_minutes: item.estimated_minutes ?? 30,
            planning_scope: item.planning_scope ?? 'weekly',
          },
        ]),
      ),
    [items],
  )

  const archivedIds = useMemo(
    () => new Set(items.filter((item) => item.is_archived).map((item) => item.id)),
    [items],
  )

  const dayLogs = useMemo(
    () => logs.filter((log) => log.log_date === selectedDate),
    [logs, selectedDate],
  )

  const dayOverrides = useMemo(
    () => overrides.filter((entry) => entry.plan_date === selectedDate),
    [overrides, selectedDate],
  )

  const plannedEntries = useMemo(
    () =>
      resolvePlannedItemsForDate(
        (plan?.weekly_plan_items ?? []).filter((entry) => !archivedIds.has(entry.work_item_id)),
        isoWeekdayOf(selectedDate),
        dayOverrides.filter((entry) => !archivedIds.has(entry.work_item_id)),
        dayLogs,
        itemDefaultsMap,
      ),
    [plan, selectedDate, dayOverrides, dayLogs, itemDefaultsMap, archivedIds],
  )

  const plannedIds = useMemo(
    () => plannedEntries.map((entry) => entry.work_item_id),
    [plannedEntries],
  )

  const summary = useMemo(
    () => summarizeDay(plannedEntries, dayLogs),
    [plannedEntries, dayLogs],
  )

  const fetchRangeData = useCallback(
    async (clearError = true) => {
      if (!supabase || !session) return
      const seq = ++loadSeqRef.current
      if (clearError) {
        setError('')
      }
      setIsLoadingData(true)

      try {
        const current = fromDateKey(selectedDate)
        const weekStartKey = toDateKey(mondayOf(current))
        const weekEndKey = toDateKey(addDays(fromDateKey(weekStartKey), 6))
        const priorDate = toDateKey(addDays(current, -1))
        const cells = monthCells(current)
        const rangeStart =
          view === 'month'
            ? toDateKey(cells[0]) < priorDate
              ? toDateKey(cells[0])
              : priorDate
            : priorDate < weekStartKey
              ? priorDate
              : weekStartKey
        const rangeEnd = view === 'month' ? toDateKey(cells[cells.length - 1]) : weekEndKey

        const weekStartsToFetch = Array.from(
          new Set([
            weekStartKey,
            toDateKey(mondayOf(fromDateKey(priorDate))),
            ...(view === 'month'
              ? cells.map((cell) => toDateKey(mondayOf(cell)))
              : []),
          ]),
        )

        const [itemResult, plansResult, logResult, overrideResult] = await Promise.all([
          supabase
            .from('work_items')
            .select('id,name,description,is_archived,estimated_minutes,planning_scope')
            .order('created_at'),
          supabase
            .from('weekly_plans')
            .select('id,week_start,weekly_plan_items(work_item_id,weekdays)')
            .in('week_start', weekStartsToFetch),
          supabase
            .from('daily_logs')
            .select(
              'work_item_id,log_date,duration_minutes,estimated_minutes,status,reason,notes',
            )
            .gte('log_date', rangeStart)
            .lte('log_date', rangeEnd),
          supabase
            .from('daily_plan_overrides')
            .select('work_item_id,plan_date,included,estimated_minutes')
            .gte('plan_date', rangeStart)
            .lte('plan_date', rangeEnd),
        ])

        if (seq !== loadSeqRef.current) return

        const failure =
          itemResult.error ??
          plansResult.error ??
          logResult.error ??
          overrideResult.error

        if (failure) {
          setError(formatSupabaseError(failure))
          return
        }

        const nextItems = ((itemResult.data ?? []) as Array<Partial<WorkItem> & { id: string; name: string }>).map(
          (item) => ({
            id: item.id,
            name: item.name,
            description: item.description ?? null,
            is_archived: Boolean(item.is_archived),
            estimated_minutes: item.estimated_minutes ?? 30,
            planning_scope: item.planning_scope ?? 'weekly',
          }),
        )
        const nextPlansList = (plansResult.data ?? []) as Plan[]
        const withNames = attachItemNames((logResult.data ?? []) as Log[], nextItems)
        const nextOverrides = (overrideResult.data ?? []) as DayOverride[]

        setItems(nextItems)
        setPlans((currentPlans) => {
          const next = { ...currentPlans }
          for (const ws of weekStartsToFetch) {
            delete next[ws]
          }
          for (const loadedPlan of nextPlansList) {
            next[loadedPlan.week_start] = loadedPlan
          }
          return next
        })
        setLogs((currentLogs) => [
          ...currentLogs.filter((log) => log.log_date < rangeStart || log.log_date > rangeEnd),
          ...withNames,
        ])
        setOverrides((currentOverrides) => [
          ...currentOverrides.filter(
            (entry) => entry.plan_date < rangeStart || entry.plan_date > rangeEnd,
          ),
          ...nextOverrides,
        ])
      } catch (err) {
        if (seq !== loadSeqRef.current) return
        setError(formatSupabaseError(err))
      } finally {
        if (seq === loadSeqRef.current) {
          setIsLoadingData(false)
        }
      }
    },
    [session, selectedDate, view],
  )

  useEffect(() => {
    if (!session) return
    const handle = window.setTimeout(() => {
      void fetchRangeData(false)
    }, 0)
    return () => window.clearTimeout(handle)
  }, [session, fetchRangeData])

  const weekLogs = useMemo(
    () => logs.filter((log) => week.some((date) => toDateKey(date) === log.log_date)),
    [logs, week],
  )

  const getPlannedEntriesForDateKey = useCallback(
    (dateKey: string, dateLogs: Log[]): PlannedActivity[] => {
      const datePlan = plans[toDateKey(mondayOf(fromDateKey(dateKey)))]
      const dateOverrides = overrides.filter(
        (entry) => entry.plan_date === dateKey && !archivedIds.has(entry.work_item_id),
      )
      return resolvePlannedItemsForDate(
        (datePlan?.weekly_plan_items ?? []).filter(
          (entry) => !archivedIds.has(entry.work_item_id),
        ),
        isoWeekdayOf(dateKey),
        dateOverrides,
        dateLogs,
        itemDefaultsMap,
      )
    },
    [plans, overrides, itemDefaultsMap, archivedIds],
  )

  const summaries = useMemo(
    () =>
      week.map((date) => {
        const key = toDateKey(date)
        const dateLogs = weekLogs.filter((log) => log.log_date === key)
        const entries = getPlannedEntriesForDateKey(key, dateLogs)
        return { date, key, ...summarizeDay(entries, dateLogs) }
      }),
    [week, weekLogs, getPlannedEntriesForDateKey],
  )

  const monthSummaries = useMemo(() => {
    const map = new Map<string, ReturnType<typeof summarizeDay>>()
    for (const date of monthGrid) {
      const key = toDateKey(date)
      const dateLogs = logs.filter((log) => log.log_date === key)
      const entries = getPlannedEntriesForDateKey(key, dateLogs)
      map.set(key, summarizeDay(entries, dateLogs))
    }
    return map
  }, [monthGrid, logs, getPlannedEntriesForDateKey])

  const availableExtraItems = useMemo(
    () =>
      items.filter(
        (item) =>
          !item.is_archived &&
          item.planning_scope !== 'daily' &&
          !plannedIds.includes(item.id),
      ),
    [items, plannedIds],
  )

  const updateLog = (id: string, update: Partial<DailyEntry>) => {
    const item = items.find((entry) => entry.id === id)
    if (!item) return
    setLogs((current) => {
      const existing = current.find(
        (log) => log.log_date === selectedDate && log.work_item_id === id,
      )
      const next: Log = {
        work_item_id: id,
        duration_minutes: 0,
        estimated_minutes: item.estimated_minutes,
        status: 'not_started',
        reason: null,
        notes: null,
        ...existing,
        ...update,
        log_date: selectedDate,
        name: item.name,
      }
      return replaceDayLog(current, next)
    })
    setSaveState('idle')
  }

  const toggleDateOverride = async (workItemId: string, included: boolean) => {
    if (!supabase || !session || dayOverrideBusy) return
    setDayOverrideBusy(true)
    setError('')
    try {
      const itemEstimate = items.find((entry) => entry.id === workItemId)?.estimated_minutes ?? null
      const { error: overrideError } = await supabase.from('daily_plan_overrides').upsert(
        {
          user_id: session.user.id,
          work_item_id: workItemId,
          plan_date: selectedDate,
          included,
          estimated_minutes: included ? itemEstimate : null,
        },
        { onConflict: 'user_id,plan_date,work_item_id' },
      )
      if (overrideError) {
        setError(formatSupabaseError(overrideError))
        return
      }
      setOverrides((current) => [
        ...current.filter(
          (entry) => !(entry.plan_date === selectedDate && entry.work_item_id === workItemId),
        ),
        {
          work_item_id: workItemId,
          plan_date: selectedDate,
          included,
          estimated_minutes: included ? itemEstimate : null,
        },
      ])
      if (included) {
        setExtraActivityId('')
      }
    } catch (err) {
      setError(formatSupabaseError(err))
    } finally {
      setDayOverrideBusy(false)
    }
  }

  const handleQuickCreateActivity = async (
    payload: ActivityFormPayload,
  ): Promise<boolean> => {
    if (!supabase || !session || quickAddBusy) return false
    setQuickAddBusy(true)
    setError('')
    try {
      const { data: createdItem, error: createError } = await supabase
        .from('work_items')
        .insert({
          user_id: session.user.id,
          name: payload.name,
          description: payload.description,
          estimated_minutes: payload.estimatedMinutes,
          planning_scope: payload.planningScope,
        })
        .select('id')
        .single()

      if (createError) {
        setError(formatSupabaseError(createError))
        return false
      }

      if (payload.planningScope === 'weekly') {
        let planId = plan?.id
        if (!planId) {
          const { data: newPlan, error: planErr } = await supabase
            .from('weekly_plans')
            .upsert(
              { user_id: session.user.id, week_start: weekStart },
              { onConflict: 'user_id,week_start' },
            )
            .select('id')
            .single()
          if (planErr) {
            setError(formatSupabaseError(planErr))
            return false
          }
          planId = newPlan.id
        }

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
          setError(formatSupabaseError(linkError))
          return false
        }
      } else {
        const { error: overrideError } = await supabase
          .from('daily_plan_overrides')
          .upsert(
            {
              user_id: session.user.id,
              work_item_id: createdItem.id,
              plan_date: payload.planDate,
              included: true,
              estimated_minutes: payload.estimatedMinutes,
            },
            { onConflict: 'user_id,plan_date,work_item_id' },
          )
        if (overrideError) {
          setError(formatSupabaseError(overrideError))
          return false
        }
        setSelectedDate(payload.planDate)
      }

      setShowQuickAdd(false)
      await fetchRangeData(true)
      return true
    } catch (err) {
      setError(formatSupabaseError(err))
      return false
    } finally {
      setQuickAddBusy(false)
    }
  }

  const saveDay = async () => {
    if (!supabase || !session || saveState === 'saving') return
    setSaveState('saving')
    setError('')

    const records = plannedEntries.map((plannedItem) => {
      const current = dayLogs.find((entry) => entry.work_item_id === plannedItem.work_item_id)
      return {
        user_id: session.user.id,
        work_item_id: plannedItem.work_item_id,
        log_date: selectedDate,
        duration_minutes: current?.duration_minutes ?? 0,
        estimated_minutes: plannedItem.estimated_minutes,
        status: current?.status ?? ('not_started' as WorkStatus),
        reason:
          current?.status === 'not_completed' ? current.reason?.trim() || '' : null,
        notes: current?.notes?.trim() ? current.notes.trim() : null,
      }
    })

    for (const record of records) {
      const itemName = items.find((entry) => entry.id === record.work_item_id)?.name
      const validationError = validateDayEntry(record, itemName)
      if (validationError) {
        setSaveState('error')
        setError(validationError)
        return
      }
      if (!isValidDuration(record.duration_minutes)) {
        setSaveState('error')
        setError('Time must be a non-negative whole number of minutes.')
        return
      }
    }

    try {
      const { data, error: saveError } = await supabase
        .from('daily_logs')
        .upsert(records, { onConflict: 'user_id,log_date,work_item_id' })
        .select(
          'work_item_id,log_date,duration_minutes,estimated_minutes,status,reason,notes',
        )

      if (saveError) {
        setSaveState('error')
        setError(formatSupabaseError(saveError))
        return
      }

      const savedWithNames = attachItemNames((data ?? []) as Log[], items)
      setLogs((current) => [
        ...current.filter((log) => log.log_date !== selectedDate),
        ...savedWithNames,
      ])
      setSaveState('saved')
    } catch (err) {
      setSaveState('error')
      setError(formatSupabaseError(err))
    }
  }

  const performSignOut = async () => {
    if (!supabase || signingOut) return
    setSigningOut(true)
    try {
      const { error: signOutError } = await supabase.auth.signOut()
      if (signOutError) {
        setError(formatSupabaseError(signOutError))
      }
    } catch (err) {
      setError(formatSupabaseError(err))
    } finally {
      setSigningOut(false)
      setConfirmSignOut(false)
    }
  }

  if (routePath === '/download' || routePath.startsWith('/download/')) {
    return (
      <DownloadPage
        isSignedIn={Boolean(session)}
        onOpenWebApp={() => navigate('/')}
      />
    )
  }

  if (!authReady) {
    return <div className="loading-screen">Opening Daymark…</div>
  }

  if (!hasSupabaseConfig) {
    return <SetupScreen onOpenDownload={() => navigate('/download')} />
  }

  if (authRecovery) {
    return (
      <AuthScreen
        modeOverride="update_password"
        onCompleteRecovery={() => {
          setAuthRecovery(false)
          if (window.location.hash) {
            window.history.replaceState({}, '', window.location.pathname)
          }
        }}
        onOpenDownload={() => navigate('/download')}
      />
    )
  }

  if (!session) {
    return <AuthScreen onOpenDownload={() => navigate('/download')} />
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          className="brand"
          href="#calendar"
          onClick={(event) => {
            event.preventDefault()
            setPage('calendar')
          }}
        >
          <span className="brand-mark">d</span>
          <span>
            daymark<span className="brand-period">.</span>
          </span>
        </a>
        <div className="side-caption">YOUR SPACE</div>
        <nav className="main-nav" aria-label="Primary">
          {nav.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`nav-link ${page === id ? 'active' : ''}`}
              onClick={() => setPage(id)}
            >
              <Icon size={19} strokeWidth={1.8} />
              {label}
              {page === id && <span className="nav-active-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer-links">
          <a
            href="/download"
            className="quiet-link"
            onClick={(event) => {
              event.preventDefault()
              navigate('/download')
            }}
          >
            <Download size={16} /> Android APK
          </a>
        </div>
        <div className="sidebar-bottom">
          <span className="avatar">{session.user.email?.slice(0, 1).toUpperCase()}</span>
          <div className="user-copy">
            <strong>My workspace</strong>
            <small>{session.user.email}</small>
          </div>
          <button
            type="button"
            className="icon-button subtle"
            title="Sign out"
            aria-label="Sign out"
            onClick={() => setConfirmSignOut(true)}
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <div className="eyebrow">PERSONAL WORK TRACKER</div>
            <div className="top-date">
              {new Intl.DateTimeFormat('en', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              }).format(fromDateKey(todayDateKey))}
            </div>
          </div>
          <div className="topbar-actions">
            {isLoadingData && <span className="sync-pill">Syncing…</span>}
            <button
              type="button"
              className="today-button"
              onClick={() => {
                setSelectedDate(todayDateKey)
                setPage('calendar')
              }}
            >
              Today <span>↗</span>
            </button>
          </div>
        </header>

        <div className="page-wrap">
          {!isOnline && (
            <div className="notice offline-notice" role="status">
              <div className="notice-copy">
                <WifiOff size={15} />
                <span>
                  You appear to be offline. Changes are kept in this window until your connection returns.
                </span>
              </div>
              <button
                type="button"
                className="secondary-button compact"
                onClick={() => void fetchRangeData(true)}
              >
                <RefreshCw size={13} /> Retry
              </button>
            </div>
          )}

          {error && (
            <div className="notice error-notice" role="alert">
              <span>{error}</span>
              <div className="notice-actions">
                <button
                  type="button"
                  className="quiet-action"
                  onClick={() => void fetchRangeData(true)}
                >
                  Retry
                </button>
                <button type="button" onClick={() => setError('')} aria-label="Dismiss error">
                  <X size={15} />
                </button>
              </div>
            </div>
          )}

          {page === 'calendar' && (
            <>
              <div className="page-heading">
                <div>
                  <p className="eyebrow">YOUR WEEK, AT A GLANCE</p>
                  <h1>Calendar</h1>
                  <p className="subheading">A little structure for the things that matter.</p>
                </div>
                <div className="view-switch" role="group" aria-label="Calendar view">
                  <button
                    type="button"
                    className={view === 'day' ? 'selected' : ''}
                    onClick={() => setView('day')}
                  >
                    Day
                  </button>
                  <button
                    type="button"
                    className={view === 'week' ? 'selected' : ''}
                    onClick={() => setView('week')}
                  >
                    Week
                  </button>
                  <button
                    type="button"
                    className={view === 'month' ? 'selected' : ''}
                    onClick={() => setView('month')}
                  >
                    Month
                  </button>
                </div>
              </div>

              <section className="calendar-panel">
                <div className="calendar-toolbar">
                  <div className="month-title">
                    {new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(
                      selected,
                    )}
                  </div>
                  <div className="calendar-controls">
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Previous"
                      onClick={() => {
                        setSaveState('idle')
                        setSelectedDate(
                          toDateKey(
                            view === 'day'
                              ? addDays(selected, -1)
                              : view === 'week'
                                ? addDays(selected, -7)
                                : moveMonth(selected, -1),
                          ),
                        )
                      }}
                    >
                      <ArrowLeft size={16} />
                    </button>
                    <span>
                      {view === 'day'
                        ? new Intl.DateTimeFormat('en', {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                          }).format(selected)
                        : view === 'week'
                          ? `${new Intl.DateTimeFormat('en', {
                              month: 'short',
                              day: 'numeric',
                            }).format(week[0])} — ${new Intl.DateTimeFormat('en', {
                              month: 'short',
                              day: 'numeric',
                            }).format(week[6])}`
                          : selected.getFullYear()}
                    </span>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Next"
                      onClick={() => {
                        setSaveState('idle')
                        setSelectedDate(
                          toDateKey(
                            view === 'day'
                              ? addDays(selected, 1)
                              : view === 'week'
                                ? addDays(selected, 7)
                                : moveMonth(selected, 1),
                          ),
                        )
                      }}
                    >
                      <ArrowRight size={16} />
                    </button>
                    <input
                      className="date-input"
                      aria-label="Choose date"
                      type="date"
                      value={selectedDate}
                      onChange={(event) => {
                        if (event.target.value) {
                          setSaveState('idle')
                          setSelectedDate(event.target.value)
                        }
                      }}
                    />
                  </div>
                </div>

                {view === 'day' ? (
                  <div className="day-focus-card">
                    <div>
                      <span className="weekday">
                        {new Intl.DateTimeFormat('en', { weekday: 'long' }).format(selected)}
                      </span>
                      <div className="day-focus-number">{selected.getDate()}</div>
                    </div>
                    <div className="day-focus-stats">
                      <strong>
                        {summary.percentage === null
                          ? 'No activities planned'
                          : `${summary.percentage}% complete`}
                      </strong>
                      <span>
                        {summary.completed} of {summary.planned} completed ·{' '}
                        {formatVerboseDuration(summary.duration)} actual /{' '}
                        {formatVerboseDuration(summary.estimatedDuration)} est.
                      </span>
                    </div>
                  </div>
                ) : view === 'week' ? (
                  <div className="week-grid">
                    {summaries.map(({ date, key, percentage, planned }) => (
                      <button
                        key={key}
                        type="button"
                        className={`day-cell ${key === selectedDate ? 'chosen' : ''} ${
                          key === todayDateKey ? 'is-today' : ''
                        }`}
                        onClick={() => {
                          setSaveState('idle')
                          setSelectedDate(key)
                        }}
                      >
                        <span className="weekday">
                          {new Intl.DateTimeFormat('en', { weekday: 'short' }).format(date)}
                        </span>
                        <span className="day-number">{date.getDate()}</span>
                        <span className="day-progress">
                          {percentage !== null ? (
                            <>
                              <i className={percentage === 100 ? 'green-dot' : 'blue-dot'} />
                              {percentage}%
                            </>
                          ) : planned ? (
                            <>
                              <i className="amber-dot" />
                              Planned
                            </>
                          ) : (
                            <span className="muted-dash">—</span>
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="month-grid">
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name) => (
                      <div className="month-day-name" key={name}>
                        {name}
                      </div>
                    ))}
                    {monthGrid.map((date) => {
                      const key = toDateKey(date)
                      const cellSummary = monthSummaries.get(key)
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`month-day ${
                            date.getMonth() !== selected.getMonth() ? 'outside' : ''
                          } ${key === selectedDate ? 'chosen' : ''} ${
                            key === todayDateKey ? 'is-today' : ''
                          }`}
                          onClick={() => {
                            setSaveState('idle')
                            setSelectedDate(key)
                          }}
                        >
                          <span>{date.getDate()}</span>
                          {cellSummary?.recorded ? (
                            <i
                              className={
                                cellSummary.percentage === 100 ? 'green-dot' : 'blue-dot'
                              }
                            />
                          ) : cellSummary?.planned ? (
                            <i className="amber-dot" />
                          ) : null}
                        </button>
                      )
                    })}
                  </div>
                )}

                <div className="calendar-legend">
                  <span>
                    <i className="green-dot" />
                    Saved progress
                  </span>
                  <span>
                    <i className="amber-dot" />
                    Planned
                  </span>
                  <span>Week starts Monday</span>
                </div>
              </section>

              <div className="section-heading">
                <div>
                  <p className="eyebrow">
                    {new Intl.DateTimeFormat('en', {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                    }).format(selected)}
                  </p>
                  <h2>Today’s work</h2>
                </div>
                <div className="section-actions">
                  <button
                    type="button"
                    className="secondary-button compact"
                    onClick={() => setShowQuickAdd((prev) => !prev)}
                  >
                    <Plus size={15} /> Add Activity
                  </button>
                  <button
                    type="button"
                    className="text-action"
                    onClick={() => setPage('plan')}
                  >
                    Edit weekly plan <ArrowRight size={15} />
                  </button>
                </div>
              </div>

              {showQuickAdd && (
                <section className="work-panel quick-add-panel">
                  <div className="panel-title">
                    <div>
                      <h2>Add activity</h2>
                      <p>
                        Create a day-wise activity for this date or add a recurring weekly habit.
                      </p>
                    </div>
                  </div>
                  <ActivityForm
                    key={selectedDate}
                    defaultScope="daily"
                    defaultDate={selectedDate}
                    busy={quickAddBusy}
                    submitLabel="Save activity"
                    onCancel={() => setShowQuickAdd(false)}
                    onSubmit={handleQuickCreateActivity}
                  />
                </section>
              )}

              <section className="work-panel">
                {plannedEntries.length ? (
                  <>
                    <div className="daily-summary">
                      <div className="summary-copy">
                        <strong>
                          {summary.percentage === null
                            ? 'Ready when you are'
                            : `${summary.percentage}% complete`}
                        </strong>
                        <span>
                          Est. {formatVerboseDuration(summary.estimatedDuration)} · Actual{' '}
                          {formatVerboseDuration(summary.duration)}
                        </span>
                      </div>
                      <div className="summary-breakdown">
                        <span>Planned: {summary.planned}</span>
                        <span>Completed: {summary.completed}</span>
                        <span>In progress: {summary.inProgress}</span>
                        <span>Not completed: {summary.notCompleted}</span>
                      </div>
                      <div className="progress-track">
                        <span style={{ width: `${summary.percentage ?? 0}%` }} />
                      </div>
                    </div>

                    <div className="work-list">
                      {plannedEntries.map((plannedItem) => {
                        const id = plannedItem.work_item_id
                        const item = items.find((entry) => entry.id === id)
                        if (!item) return null
                        const log = dayLogs.find((entry) => entry.work_item_id === id)
                        const status = log?.status ?? 'not_started'
                        const actualMinutes = log?.duration_minutes ?? 0
                        const { hours, minutes } = splitMinutes(actualMinutes)
                        return (
                          <article
                            key={id}
                            className={`work-row ${status === 'completed' ? 'done' : ''}`}
                          >
                            <div className="work-icon">
                              {status === 'completed' ? (
                                <CheckCircle2 size={21} />
                              ) : status === 'in_progress' ? (
                                <Clock3 size={21} />
                              ) : (
                                <Circle size={21} />
                              )}
                            </div>
                            <div className="work-main">
                              <div className="work-title-line">
                                <strong>{item.name}</strong>
                                <span className={`source-badge ${plannedItem.source}`}>
                                  {plannedItem.source === 'weekly' ? 'Weekly' : 'Day-wise'}
                                </span>
                                {item.description && <span>{item.description}</span>}
                                <button
                                  type="button"
                                  className="quiet-action remove-date-btn"
                                  disabled={dayOverrideBusy}
                                  title="Remove from this date only"
                                  onClick={() => void toggleDateOverride(id, false)}
                                >
                                  {plannedItem.source === 'weekly' ? 'Skip today' : 'Remove'}
                                </button>
                              </div>

                              <div className="duration-comparison-bar">
                                <span>
                                  Estimated:{' '}
                                  <strong>
                                    {formatVerboseDuration(plannedItem.estimated_minutes)}
                                  </strong>
                                </span>
                                <span>
                                  Actual:{' '}
                                  <strong>{formatVerboseDuration(actualMinutes)}</strong>
                                </span>
                              </div>

                              <div className="work-edit-grid">
                                <div className="field-label">
                                  ACTUAL TIME SPENT
                                  <div className="duration-inputs">
                                    <span className="minutes-input">
                                      <input
                                        aria-label={`${item.name} hours`}
                                        type="number"
                                        min="0"
                                        max="24"
                                        step="1"
                                        value={hours}
                                        onChange={(event) => {
                                          const nextHours = Math.max(
                                            0,
                                            Math.min(
                                              24,
                                              Math.floor(Number(event.target.value) || 0),
                                            ),
                                          )
                                          updateLog(id, {
                                            duration_minutes: combineDuration(
                                              nextHours,
                                              minutes,
                                            ),
                                          })
                                        }}
                                      />
                                      <em>hr</em>
                                    </span>
                                    <span className="minutes-input">
                                      <input
                                        aria-label={`${item.name} minutes`}
                                        type="number"
                                        min="0"
                                        max="59"
                                        step="1"
                                        value={minutes}
                                        onChange={(event) => {
                                          const rawMins = Math.max(
                                            0,
                                            Math.floor(Number(event.target.value) || 0),
                                          )
                                          const carryHours = Math.floor(rawMins / 60)
                                          updateLog(id, {
                                            duration_minutes: combineDuration(
                                              hours + carryHours,
                                              rawMins % 60,
                                            ),
                                          })
                                        }}
                                      />
                                      <em>min</em>
                                    </span>
                                  </div>
                                </div>
                                <label className="field-label">
                                  STATUS
                                  <span className="select-wrap">
                                    <select
                                      aria-label={`${item.name} status`}
                                      value={status}
                                      onChange={(event) =>
                                        updateLog(id, {
                                          status: event.target.value as WorkStatus,
                                          reason:
                                            event.target.value === 'not_completed'
                                              ? (log?.reason ?? '')
                                              : null,
                                        })
                                      }
                                    >
                                      {statuses.map((option) => (
                                        <option key={option.value} value={option.value}>
                                          {option.label}
                                        </option>
                                      ))}
                                    </select>
                                    <ChevronDown size={14} />
                                  </span>
                                </label>
                                {status === 'not_completed' && (
                                  <label className="field-label reason-field">
                                    WHY IT DIDN’T HAPPEN *
                                    <input
                                      required
                                      className="text-input"
                                      placeholder="Required: add context for tomorrow-you…"
                                      value={log?.reason ?? ''}
                                      onChange={(event) =>
                                        updateLog(id, { reason: event.target.value })
                                      }
                                    />
                                  </label>
                                )}
                                <label className="field-label reason-field">
                                  NOTE
                                  <input
                                    className="text-input"
                                    placeholder="A short note (optional)"
                                    value={log?.notes ?? ''}
                                    onChange={(event) =>
                                      updateLog(id, { notes: event.target.value })
                                    }
                                  />
                                </label>
                              </div>
                            </div>
                            <span className={`status-pill ${status}`}>{statusLabel(status)}</span>
                          </article>
                        )
                      })}
                    </div>

                    {availableExtraItems.length > 0 && (
                      <div className="date-extra-row">
                        <span className="select-wrap wide-select">
                          <select
                            aria-label="Add activity for this date only"
                            value={extraActivityId}
                            onChange={(event) => setExtraActivityId(event.target.value)}
                          >
                            <option value="">Include an existing weekly activity for today…</option>
                            {availableExtraItems.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name} ({formatVerboseDuration(item.estimated_minutes)})
                              </option>
                            ))}
                          </select>
                          <ChevronDown size={14} />
                        </span>
                        <button
                          type="button"
                          className="secondary-button compact"
                          disabled={!extraActivityId || dayOverrideBusy}
                          onClick={() =>
                            extraActivityId && void toggleDateOverride(extraActivityId, true)
                          }
                        >
                          <Plus size={14} /> Include today
                        </button>
                      </div>
                    )}

                    <div className="save-row">
                      <span className={`save-message ${saveState}`}>
                        {saveState === 'saved' ? (
                          <>
                            <Check size={14} /> Saved just now
                          </>
                        ) : saveState === 'saving' ? (
                          'Saving changes…'
                        ) : saveState === 'error' ? (
                          'Could not save changes'
                        ) : (
                          'Changes are ready to save'
                        )}
                      </span>
                      <button
                        type="button"
                        className="primary-button"
                        disabled={saveState === 'saving'}
                        onClick={() => void saveDay()}
                      >
                        {saveState === 'saving' ? 'Saving…' : 'Save day'}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="empty-plan">
                    <div className="empty-icon">
                      <CalendarDays size={22} />
                    </div>
                    <h3>A clear day, full of possibility.</h3>
                    <p>
                      Add a day-wise activity for this date or schedule recurring weekly activities on this weekday.
                    </p>
                    <div className="empty-actions">
                      <div className="empty-btn-pair">
                        <button
                          type="button"
                          className="primary-button"
                          onClick={() => setShowQuickAdd(true)}
                        >
                          <Plus size={15} /> Add Activity
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => setPage('plan')}
                        >
                          Build weekly plan <ArrowRight size={15} />
                        </button>
                      </div>
                      {availableExtraItems.length > 0 && (
                        <div className="date-extra-inline">
                          <span className="select-wrap wide-select">
                            <select
                              aria-label="Include activity for this date"
                              value={extraActivityId}
                              onChange={(event) => setExtraActivityId(event.target.value)}
                            >
                              <option value="">Or include a weekly activity today…</option>
                              {availableExtraItems.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.name}
                                </option>
                              ))}
                            </select>
                            <ChevronDown size={14} />
                          </span>
                          <button
                            type="button"
                            className="secondary-button compact"
                            disabled={!extraActivityId || dayOverrideBusy}
                            onClick={() =>
                              extraActivityId && void toggleDateOverride(extraActivityId, true)
                            }
                          >
                            Add
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </section>

              <Comparison
                selectedDate={selectedDate}
                selected={summary}
                logs={logs}
                getPlannedEntriesForDateKey={getPlannedEntriesForDateKey}
              />
            </>
          )}

          {page === 'plan' && (
            <PlanPage
              userId={session.user.id}
              items={items}
              plan={plan}
              plans={plans}
              overrides={overrides}
              weekStart={weekStart}
              selectedDate={selectedDate}
              onSelectDate={(nextDate) => setSelectedDate(nextDate)}
              onShiftWeek={(days) => setSelectedDate(toDateKey(addDays(selected, days)))}
              onReload={() => fetchRangeData(true)}
            />
          )}

          {page === 'performance' && (
            <PerformancePage
              selected={summary}
              summaries={summaries}
              weekLogs={weekLogs}
              onShiftWeek={(days) => setSelectedDate(toDateKey(addDays(selected, days)))}
            />
          )}

          {page === 'settings' && (
            <SettingsPage
              theme={theme}
              setTheme={setTheme}
              email={session.user.email ?? ''}
              onSignOut={() => setConfirmSignOut(true)}
              onOpenDownload={() => navigate('/download')}
            />
          )}
        </div>
      </main>

      <ConfirmDialog
        open={confirmSignOut}
        title="Sign out of Daymark?"
        message="Any unsaved changes on the current day should be saved first. You can sign back in anytime."
        confirmLabel="Sign out"
        busy={signingOut}
        onConfirm={() => void performSignOut()}
        onCancel={() => setConfirmSignOut(false)}
      />
    </div>
  )
}

function SetupScreen({ onOpenDownload }: { onOpenDownload: () => void }) {
  return (
    <div className="gate-screen">
      <div className="gate-card">
        <div className="brand gate-brand">
          <span className="brand-mark">d</span>
          <span>
            daymark<span className="brand-period">.</span>
          </span>
        </div>
        <p className="eyebrow">A MORE INTENTIONAL WEEK</p>
        <h1>Make room for the work that matters.</h1>
        <p className="gate-copy">
          Daymark keeps your weekly plan and daily progress in one quiet, focused space.
        </p>
        <div className="notice setup-notice">
          <strong>One small setup step</strong>
          <span>
            Add your Supabase project URL and publishable key to <code>.env.local</code>, then run the database migrations in <code>supabase/migrations</code>.
          </span>
        </div>
        <div className="gate-foot">Your data stays in your private Supabase project.</div>
        <div className="auth-footer-link">
          <a
            href="/download"
            className="quiet-link"
            onClick={(event) => {
              event.preventDefault()
              onOpenDownload()
            }}
          >
            <Download size={14} /> View Android download page
          </a>
        </div>
      </div>
    </div>
  )
}

function Comparison({
  selectedDate,
  selected,
  logs,
  getPlannedEntriesForDateKey,
}: {
  selectedDate: string
  selected: ReturnType<typeof summarizeDay>
  logs: Log[]
  getPlannedEntriesForDateKey: (dateKey: string, dateLogs: Log[]) => PlannedActivity[]
}) {
  const prevKey = toDateKey(addDays(fromDateKey(selectedDate), -1))
  const prevLogs = logs.filter((log) => log.log_date === prevKey)
  const prevEntries = getPlannedEntriesForDateKey(prevKey, prevLogs)
  const previous = summarizeDay(prevEntries, prevLogs)

  if (!previous.recorded) {
    return (
      <section className="comparison-panel">
        <div className="comparison-icon">
          <ArrowRight size={16} />
        </div>
        <div>
          <p className="eyebrow">DAY-TO-DAY REFLECTION</p>
          <strong>No previous-day data available.</strong>
          <p>Once you save yesterday’s plan, your comparison will appear here.</p>
        </div>
      </section>
    )
  }

  const delta =
    selected.percentage === null
      ? null
      : percentagePointChange(selected.percentage, previous.percentage ?? 0)

  return (
    <section className="comparison-panel">
      <div className="comparison-icon">
        <ArrowRight size={16} />
      </div>
      <div className="comparison-content">
        <p className="eyebrow">DAY-TO-DAY REFLECTION</p>
        <strong>
          {delta === null
            ? 'Today is still taking shape.'
            : delta > 0
              ? 'A little more of your plan came together.'
              : delta < 0
                ? 'A different kind of day.'
                : 'Your completion was steady.'}
        </strong>
        <div className="comparison-stats">
          <span>
            {previous.percentage}% → {selected.percentage ?? '—'}% completion
          </span>
          <span>
            {delta === null
              ? 'Awaiting today’s data'
              : `${delta > 0 ? '+' : ''}${delta} percentage points`}
          </span>
          <span>
            {previous.completed} of {previous.planned} → {selected.completed} of{' '}
            {selected.planned} activities
          </span>
        </div>
      </div>
    </section>
  )
}

function PerformancePage({
  selected,
  summaries,
  weekLogs,
  onShiftWeek,
}: {
  selected: ReturnType<typeof summarizeDay>
  summaries: Array<{
    date: Date
    key: string
    percentage: number | null
    planned: number
    completed: number
    unfinished: number
    duration: number
    estimatedDuration: number
    recorded: boolean
  }>
  weekLogs: Log[]
  onShiftWeek: (days: number) => void
}) {
  const mean = average(summaries.map((day) => (day.recorded ? day.percentage : null)))
  const planned = summaries.reduce((total, day) => total + (day.recorded ? day.planned : 0), 0)
  const completed = summaries.reduce(
    (total, day) => total + (day.recorded ? day.completed : 0),
    0,
  )
  const totalTime = summaries.reduce((total, day) => total + day.duration, 0)
  const aggregate = planned ? Math.round((completed / planned) * 100) : null
  const unresolved = weekLogs.filter((log) => log.status === 'not_completed' && log.reason)

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">A CLEARER LOOK BACK</p>
          <h1>Performance</h1>
          <p className="subheading">A useful reflection, without the scorekeeping.</p>
        </div>
      </div>

      <div className="performance-week-bar">
        <div className="performance-week">
          {summaries.length
            ? `${new Intl.DateTimeFormat('en', { month: 'long' }).format(
                summaries[0].date,
              )} ${summaries[0].date.getDate()} – ${summaries[6].date.getDate()}, ${summaries[0].date.getFullYear()}`
            : ''}
        </div>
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

      <div className="metric-grid">
        <Metric
          label="Average day"
          value={mean === null ? '—' : `${mean}%`}
          detail="Mean of days with saved plans"
        />
        <Metric
          label="Across all activities"
          value={aggregate === null ? '—' : `${aggregate}%`}
          detail={`${completed} of ${planned} planned completions`}
        />
        <Metric label="Completed" value={String(completed)} detail="Activities this week" />
        <Metric
          label="Focused time"
          value={formatDuration(totalTime)}
          detail="Recorded this week"
        />
      </div>

      <section className="work-panel trend-panel">
        <div className="panel-title">
          <div>
            <h2>Daily completion</h2>
            <p>Completion is based on planned activities, not time spent.</p>
          </div>
          <span className="item-count">
            {selected.percentage === null ? 'No plan today' : `Today ${selected.percentage}%`}
          </span>
        </div>
        <div className="trend-chart">
          {summaries.map((day) => (
            <div className="trend-column" key={day.key}>
              <div className="bar-wrap">
                <span className="bar-value">
                  {day.recorded ? `${day.percentage}%` : '—'}
                </span>
                <div
                  className={`trend-bar ${day.recorded ? '' : 'no-data'}`}
                  style={{ height: `${day.recorded ? Math.max(4, day.percentage ?? 0) : 0}%` }}
                />
              </div>
              <span className="trend-label">
                {new Intl.DateTimeFormat('en', { weekday: 'short' }).format(day.date)}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="work-panel unfinished-panel">
        <div className="panel-title">
          <div>
            <h2>Left for another day</h2>
            <p>Unfinished work and the context you left for yourself.</p>
          </div>
        </div>
        {unresolved.length ? (
          unresolved.map((log) => (
            <div
              className="unfinished-row"
              key={`${log.log_date}-${log.work_item_id}`}
            >
              <span className="amber-dot" />
              <div>
                <strong>{log.name ?? 'Activity'}</strong>
                <span>{log.reason}</span>
              </div>
              <time>
                {new Intl.DateTimeFormat('en', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                }).format(fromDateKey(log.log_date))}
              </time>
            </div>
          ))
        ) : (
          <div className="plan-empty">No unfinished activities with notes this week.</div>
        )}
      </section>
    </>
  )
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  )
}

function SettingsPage({
  theme,
  setTheme,
  email,
  onSignOut,
  onOpenDownload,
}: {
  theme: string
  setTheme: (theme: string) => void
  email: string
  onSignOut: () => void
  onOpenDownload: () => void
}) {
  const [resetMessage, setResetMessage] = useState('')
  const [resetBusy, setResetBusy] = useState(false)

  const sendPasswordReset = async () => {
    if (!supabase || !email || resetBusy) return
    setResetBusy(true)
    setResetMessage('')
    try {
      const origin =
        window.location.protocol.startsWith('http') &&
        !window.location.hostname.includes('localhost')
          ? `${window.location.origin}/`
          : undefined
      const { error } = await supabase.auth.resetPasswordForEmail(
        email,
        origin ? { redirectTo: origin } : undefined,
      )
      setResetMessage(
        error
          ? formatSupabaseError(error)
          : 'Password reset link sent to your email address.',
      )
    } catch (err) {
      setResetMessage(formatSupabaseError(err))
    } finally {
      setResetBusy(false)
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">MAKE IT FEEL LIKE YOURS</p>
          <h1>Settings</h1>
          <p className="subheading">Small preferences for your everyday workspace.</p>
        </div>
      </div>

      <section className="work-panel settings-panel">
        <div className="setting-row">
          <div>
            <strong>Appearance</strong>
            <span>Choose how Daymark looks on this device.</span>
          </div>
          <div className="theme-options">
            {[
              { value: 'light', label: 'Light', icon: Sun },
              { value: 'dark', label: 'Dark', icon: Moon },
              { value: 'system', label: 'System', icon: Settings },
            ].map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                className={theme === value ? 'selected' : ''}
                onClick={() => setTheme(value)}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div>
            <strong>Account</strong>
            <span>Your private Daymark sign-in ({email}).</span>
            {resetMessage && <small className="setting-feedback">{resetMessage}</small>}
          </div>
          <div className="setting-actions">
            <button
              type="button"
              className="secondary-button compact"
              disabled={resetBusy}
              onClick={() => void sendPasswordReset()}
            >
              {resetBusy ? 'Sending…' : 'Reset password'}
            </button>
            <button
              type="button"
              className="secondary-button compact"
              onClick={onSignOut}
            >
              <LogOut size={13} /> Sign out
            </button>
          </div>
        </div>

        <div className="setting-row">
          <div>
            <strong>Week starts on</strong>
            <span>Used by the calendar and weekly plan.</span>
          </div>
          <span className="account-email">Monday</span>
        </div>

        <div className="setting-row">
          <div>
            <strong>Android app</strong>
            <span>Download the signed Android APK (v{APK_RELEASE.versionName}).</span>
          </div>
          <button
            type="button"
            className="secondary-button compact"
            onClick={onOpenDownload}
          >
            <Download size={13} /> Download page
          </button>
        </div>
      </section>

      <p className="page-note">
        Your appearance choice is saved on this device. Your work records are stored securely in your Supabase account.
      </p>
    </>
  )
}

export default App
