import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Archive, ArrowLeft, ArrowRight, BarChart3, CalendarDays, Check, CheckCircle2, ChevronDown, Circle, Clock3, LogOut, Moon, Plus, Settings, Sun, Target, X } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { addDays, formatDuration, fromDateKey, mondayOf, toDateKey, weekDates } from './lib/date-utils'
import { average, isValidDuration, percentagePointChange, replaceDayLog, summarizeDay, type DailyEntry, type WorkStatus } from './lib/calculations'
import { hasSupabaseConfig, supabase } from './lib/supabase'
import './App.css'

type WorkItem = { id: string; name: string; description: string | null; is_archived: boolean }
type Plan = { id: string; week_start: string; weekly_plan_items: Array<{ work_item_id: string }> }
type Log = DailyEntry & { log_date: string }
type Page = 'calendar' | 'plan' | 'performance' | 'settings'

const nav = [
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'plan', label: 'Weekly plan', icon: Target },
  { id: 'performance', label: 'Performance', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
] as const
const statuses: Array<{ value: WorkStatus; label: string }> = [
  { value: 'not_started', label: 'Not started' }, { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' }, { value: 'not_completed', label: 'Not completed' },
]
const statusLabel = (status: WorkStatus) => statuses.find((item) => item.value === status)?.label ?? 'Not started'
const todayKey = () => toDateKey(new Date())

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [page, setPage] = useState<Page>('calendar')
  const [selectedDate, setSelectedDate] = useState(todayKey())
  const [view, setView] = useState<'week' | 'month'>('week')
  const [theme, setTheme] = useState(localStorage.getItem('daymark-theme') ?? 'system')
  const [items, setItems] = useState<WorkItem[]>([])
  const [plans, setPlans] = useState<Record<string, Plan>>({})
  const [logs, setLogs] = useState<Log[]>([])
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true) })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const resolved = theme === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : theme
    document.documentElement.dataset.theme = resolved
    localStorage.setItem('daymark-theme', theme)
  }, [theme])

  const selected = fromDateKey(selectedDate)
  const weekStart = toDateKey(mondayOf(selected))
  const plan = plans[weekStart]
  const plannedIds = plan?.weekly_plan_items.map((item) => item.work_item_id) ?? []
  const dayLogs = logs.filter((log) => log.log_date === selectedDate)
  const summary = summarizeDay(plannedIds, dayLogs)
  const week = weekDates(selected)

  const loadData = useCallback(async () => {
    if (!supabase || !session) return
    setError('')
    const start = toDateKey(mondayOf(fromDateKey(selectedDate)))
    const end = toDateKey(addDays(fromDateKey(start), 6))
    const priorDate = toDateKey(addDays(fromDateKey(selectedDate), -1))
    const priorStart = toDateKey(mondayOf(fromDateKey(priorDate)))
    const [itemResult, planResult, logResult, priorPlanResult, priorLogResult] = await Promise.all([
      supabase.from('work_items').select('id,name,description,is_archived').order('created_at'),
      supabase.from('weekly_plans').select('id,week_start,weekly_plan_items(work_item_id)').eq('week_start', start).maybeSingle(),
      supabase.from('daily_logs').select('work_item_id,log_date,duration_minutes,status,reason,notes').gte('log_date', start).lte('log_date', end),
      priorStart === start ? Promise.resolve({ data: null, error: null }) : supabase.from('weekly_plans').select('id,week_start,weekly_plan_items(work_item_id)').eq('week_start', priorStart).maybeSingle(),
      priorStart === start ? Promise.resolve({ data: [], error: null }) : supabase.from('daily_logs').select('work_item_id,log_date,duration_minutes,status,reason,notes').eq('log_date', priorDate),
    ])
    const failure = itemResult.error ?? planResult.error ?? logResult.error ?? priorPlanResult.error ?? priorLogResult.error
    if (failure) { setError(failure.message); return }
    const nextItems = itemResult.data ?? []
    const withNames = [...((logResult.data ?? []) as Log[]), ...((priorLogResult.data ?? []) as Log[])].map((log) => ({ ...log, name: nextItems.find((item) => item.id === log.work_item_id)?.name }))
    setItems(nextItems)
    setPlans((current) => ({ ...current, ...(planResult.data ? { [start]: planResult.data as Plan } : {}), ...(priorPlanResult.data ? { [priorStart]: priorPlanResult.data as Plan } : {}) }))
    setLogs((current) => [...current.filter((log) => (log.log_date < start || log.log_date > end) && (priorStart === start || log.log_date !== priorDate)), ...withNames])
  }, [session, selectedDate])

  useEffect(() => { void loadData() }, [loadData])

  const weekLogs = useMemo(() => logs.filter((log) => week.some((date) => toDateKey(date) === log.log_date)), [logs, week])
  const summaries = useMemo(() => week.map((date) => {
    const key = toDateKey(date)
    const datePlan = plans[toDateKey(mondayOf(date))]
    const ids = datePlan?.weekly_plan_items.map((item) => item.work_item_id) ?? []
    return { date, key, ...summarizeDay(ids, weekLogs.filter((log) => log.log_date === key)) }
  }), [week, plans, weekLogs])

  const updateLog = (id: string, update: Partial<DailyEntry>) => {
    const item = items.find((entry) => entry.id === id)
    if (!item) return
    setLogs((current) => {
      const existing = current.find((log) => log.log_date === selectedDate && log.work_item_id === id)
      const next: Log = { work_item_id: id, duration_minutes: 0, status: 'not_started', reason: null, notes: null, ...existing, ...update, log_date: selectedDate, name: item.name }
      return replaceDayLog(current, next)
    })
    setSaveState('idle')
  }

  const saveDay = async () => {
    if (!supabase || !session) return
    setSaveState('saving'); setError('')
    const records = plannedIds.map((id) => {
      const current = dayLogs.find((entry) => entry.work_item_id === id)
      return { user_id: session.user.id, work_item_id: id, log_date: selectedDate, duration_minutes: current?.duration_minutes ?? 0, status: current?.status ?? 'not_started', reason: current?.status === 'not_completed' ? current.reason : null, notes: current?.notes ?? null }
    })
    if (records.some((record) => !isValidDuration(record.duration_minutes))) { setSaveState('error'); setError('Time must be a non-negative whole number of minutes.'); return }
    const { data, error: saveError } = await supabase.from('daily_logs').upsert(records, { onConflict: 'user_id,log_date,work_item_id' }).select('work_item_id,log_date,duration_minutes,status,reason,notes')
    if (saveError) { setSaveState('error'); setError(saveError.message); return }
    setLogs((current) => [...current.filter((log) => log.log_date !== selectedDate), ...((data ?? []) as Log[])])
    setSaveState('saved')
  }

  if (!authReady) return <div className="loading-screen">Opening Daymark…</div>
  if (!hasSupabaseConfig) return <SetupScreen />
  if (!session) return <AuthScreen />

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#calendar" onClick={() => setPage('calendar')}><span className="brand-mark">d</span><span>daymark<span className="brand-period">.</span></span></a>
      <div className="side-caption">YOUR SPACE</div>
      <nav className="main-nav">{nav.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-link ${page === id ? 'active' : ''}`} onClick={() => setPage(id)}><Icon size={17} strokeWidth={1.8} />{label}{page === id && <span className="nav-active-dot" />}</button>)}</nav>
      <div className="sidebar-bottom"><span className="avatar">{session.user.email?.slice(0, 1).toUpperCase()}</span><div className="user-copy"><strong>My workspace</strong><small>{session.user.email}</small></div><button className="icon-button subtle" title="Sign out" onClick={() => supabase?.auth.signOut()}><LogOut size={16} /></button></div>
    </aside>
    <main className="main-content">
      <header className="topbar"><div><div className="eyebrow">PERSONAL WORK TRACKER</div><div className="top-date">{new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</div></div><button className="today-button" onClick={() => { setSelectedDate(todayKey()); setPage('calendar') }}>Today <span>↗</span></button></header>
      <div className="page-wrap">
        {error && <div className="notice error-notice"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss"><X size={15} /></button></div>}
        {page === 'calendar' && <>
          <div className="page-heading"><div><p className="eyebrow">YOUR WEEK, AT A GLANCE</p><h1>Calendar</h1><p className="subheading">A little structure for the things that matter.</p></div><div className="view-switch"><button className={view === 'week' ? 'selected' : ''} onClick={() => setView('week')}>Week</button><button className={view === 'month' ? 'selected' : ''} onClick={() => setView('month')}>Month</button></div></div>
          <section className="calendar-panel">
            <div className="calendar-toolbar"><div className="month-title">{new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(selected)}</div><div className="calendar-controls"><button className="icon-button" aria-label="Previous" onClick={() => setSelectedDate(toDateKey(view === 'week' ? addDays(selected, -7) : moveMonth(selected, -1)))}><ArrowLeft size={16} /></button><span>{view === 'week' ? `${new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(week[0])} — ${new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(week[6])}` : selected.getFullYear()}</span><button className="icon-button" aria-label="Next" onClick={() => setSelectedDate(toDateKey(view === 'week' ? addDays(selected, 7) : moveMonth(selected, 1)))}><ArrowRight size={16} /></button><input className="date-input" aria-label="Choose date" type="date" value={selectedDate} onChange={(event) => event.target.value && setSelectedDate(event.target.value)} /></div></div>
            {view === 'week' ? <div className="week-grid">{summaries.map(({ date, key, percentage, planned }) => <button key={key} className={`day-cell ${key === selectedDate ? 'chosen' : ''} ${key === todayKey() ? 'is-today' : ''}`} onClick={() => setSelectedDate(key)}><span className="weekday">{new Intl.DateTimeFormat('en', { weekday: 'short' }).format(date)}</span><span className="day-number">{date.getDate()}</span><span className="day-progress">{percentage !== null ? <><i className={percentage === 100 ? 'green-dot' : 'blue-dot'} />{percentage}%</> : planned ? <><i className="amber-dot" />Planned</> : <span className="muted-dash">—</span>}</span></button>)}</div> : <div className="month-grid">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name) => <div className="month-day-name" key={name}>{name}</div>)}{monthCells(selected).map((date, index) => { const key = toDateKey(date); return <button key={`${key}-${index}`} className={`month-day ${date.getMonth() !== selected.getMonth() ? 'outside' : ''} ${key === selectedDate ? 'chosen' : ''} ${key === todayKey() ? 'is-today' : ''}`} onClick={() => setSelectedDate(key)}>{date.getDate()}</button> })}</div>}
            <div className="calendar-legend"><span><i className="green-dot" />Saved progress</span><span><i className="amber-dot" />Planned</span><span>Week starts Monday</span></div>
          </section>
          <div className="section-heading"><div><p className="eyebrow">{new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(selected)}</p><h2>Today’s work</h2></div><button className="text-action" onClick={() => setPage('plan')}>Edit weekly plan <ArrowRight size={15} /></button></div>
          <section className="work-panel">
            {plannedIds.length ? <>
              <div className="daily-summary"><div className="summary-copy"><strong>{summary.percentage === null ? 'Ready when you are' : `${summary.percentage}% complete`}</strong><span>{summary.completed} of {summary.planned} activities completed · {formatDuration(summary.duration)} focused</span></div><div className="progress-track"><span style={{ width: `${summary.percentage ?? 0}%` }} /></div></div>
              <div className="work-list">{plannedIds.map((id) => { const item = items.find((entry) => entry.id === id); if (!item) return null; const log = dayLogs.find((entry) => entry.work_item_id === id); const status = log?.status ?? 'not_started'; return <article key={id} className={`work-row ${status === 'completed' ? 'done' : ''}`}><div className="work-icon">{status === 'completed' ? <CheckCircle2 size={19} /> : status === 'in_progress' ? <Clock3 size={19} /> : <Circle size={19} />}</div><div className="work-main"><div className="work-title-line"><strong>{item.name}</strong>{item.description && <span>{item.description}</span>}</div><div className="work-edit-grid"><label className="field-label">TIME SPENT <span className="minutes-input"><input type="number" min="0" step="1" value={log?.duration_minutes ?? 0} onChange={(event) => updateLog(id, { duration_minutes: Math.max(0, Math.floor(Number(event.target.value) || 0)) })} /><em>min</em></span></label><label className="field-label">STATUS <span className="select-wrap"><select value={status} onChange={(event) => updateLog(id, { status: event.target.value as WorkStatus, reason: event.target.value === 'not_completed' ? (log?.reason ?? '') : null })}>{statuses.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><ChevronDown size={14} /></span></label>{status === 'not_completed' && <label className="field-label reason-field">WHY IT DIDN’T HAPPEN<input className="text-input" placeholder="Add a note for tomorrow-you…" value={log?.reason ?? ''} onChange={(event) => updateLog(id, { reason: event.target.value })} /></label>}<label className="field-label reason-field">NOTE <input className="text-input" placeholder="A short note (optional)" value={log?.notes ?? ''} onChange={(event) => updateLog(id, { notes: event.target.value })} /></label></div></div><span className={`status-pill ${status}`}>{statusLabel(status)}</span></article> })}</div>
              <div className="save-row"><span className={`save-message ${saveState}`}>{saveState === 'saved' ? <><Check size={14} /> Saved just now</> : saveState === 'saving' ? 'Saving changes…' : saveState === 'error' ? 'Could not save changes' : 'Changes are ready to save'}</span><button className="primary-button" disabled={saveState === 'saving'} onClick={() => void saveDay()}>{saveState === 'saving' ? 'Saving…' : 'Save day'}</button></div>
            </> : <div className="empty-plan"><div className="empty-icon"><CalendarDays size={22} /></div><h3>A clear day, full of possibility.</h3><p>Add a few activities to this week’s plan and they’ll appear here, ready to track.</p><button className="primary-button" onClick={() => setPage('plan')}>Build this week’s plan <ArrowRight size={15} /></button></div>}
          </section>
          <Comparison selectedDate={selectedDate} selected={summary} logs={logs} plans={plans} />
        </>}
        {page === 'plan' && <PlanPage items={items} plan={plan} weekStart={weekStart} onReload={loadData} />}
        {page === 'performance' && <PerformancePage selected={summary} summaries={summaries} weekLogs={weekLogs} />}
        {page === 'settings' && <SettingsPage theme={theme} setTheme={setTheme} email={session.user.email ?? ''} />}
      </div>
    </main>
  </div>
}

function monthCells(date: Date) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1, 12)
  const mondayOffset = (first.getDay() + 6) % 7
  const start = addDays(first, -mondayOffset)
  return Array.from({ length: 42 }, (_, index) => addDays(start, index))
}

function moveMonth(date: Date, amount: number) {
  const target = new Date(date.getFullYear(), date.getMonth() + amount, 1, 12)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0, 12).getDate()
  target.setDate(Math.min(date.getDate(), lastDay))
  return target
}

function SetupScreen() {
  return <div className="gate-screen"><div className="gate-card"><a className="brand gate-brand"><span className="brand-mark">d</span><span>daymark<span className="brand-period">.</span></span></a><p className="eyebrow">A MORE INTENTIONAL WEEK</p><h1>Make room for the work that matters.</h1><p className="gate-copy">Daymark keeps your weekly plan and daily progress in one quiet, focused space.</p><div className="notice setup-notice"><strong>One small setup step</strong><span>Add your Supabase project URL and publishable key to <code>.env.local</code>, then run the database migration in <code>supabase/migrations</code>.</span></div><div className="gate-foot">Your data stays in your private Supabase project.</div></div></div>
}

function AuthScreen() {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [signUp, setSignUp] = useState(false); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent) => { event.preventDefault(); if (!supabase) return; setBusy(true); setMessage(''); const result = signUp ? await supabase.auth.signUp({ email, password }) : await supabase.auth.signInWithPassword({ email, password }); setBusy(false); setMessage(result.error?.message ?? (signUp ? 'Check your email to confirm your account.' : '')) }
  return <div className="gate-screen"><form className="gate-card auth-card" onSubmit={(event) => void submit(event)}><a className="brand gate-brand"><span className="brand-mark">d</span><span>daymark<span className="brand-period">.</span></span></a><p className="eyebrow">YOUR PRIVATE WORKSPACE</p><h1>{signUp ? 'Create your account.' : 'Welcome back.'}</h1><p className="gate-copy">{signUp ? 'A calmer way to plan your week starts here.' : 'Sign in to pick up where you left off.'}</p><label className="auth-label">Email address<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label><label className="auth-label">Password<input required minLength={8} type="password" autoComplete={signUp ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} /></label>{message && <div className="auth-message">{message}</div>}<button className="primary-button auth-submit" disabled={busy}>{busy ? 'Please wait…' : signUp ? 'Create account' : 'Sign in'} <ArrowRight size={15} /></button><button type="button" className="auth-toggle" onClick={() => { setSignUp(!signUp); setMessage('') }}>{signUp ? 'Already have an account? Sign in' : 'New to Daymark? Create an account'}</button></form></div>
}

function PlanPage({ items, plan, weekStart, onReload }: { items: WorkItem[]; plan?: Plan; weekStart: string; onReload: () => Promise<void> }) {
  const [name, setName] = useState(''); const [description, setDescription] = useState(''); const [busy, setBusy] = useState(false); const [notice, setNotice] = useState('')
  const selectedIds = plan?.weekly_plan_items.map((entry) => entry.work_item_id) ?? []
  const setIncluded = async (item: WorkItem, checked: boolean) => {
    if (!supabase) return; setBusy(true); setNotice('')
    let planId = plan?.id
    if (!planId) { const { data, error } = await supabase.from('weekly_plans').upsert({ week_start: weekStart }, { onConflict: 'user_id,week_start' }).select('id').single(); if (error) { setNotice(error.message); setBusy(false); return }; planId = data.id }
    const result = checked ? await supabase.from('weekly_plan_items').upsert({ weekly_plan_id: planId, work_item_id: item.id }, { onConflict: 'weekly_plan_id,work_item_id' }) : await supabase.from('weekly_plan_items').delete().eq('weekly_plan_id', planId).eq('work_item_id', item.id)
    setBusy(false); if (result.error) setNotice(result.error.message); else await onReload()
  }
  const addItem = async (event: FormEvent) => { event.preventDefault(); if (!supabase || !name.trim()) return; setBusy(true); const { error } = await supabase.from('work_items').insert({ name: name.trim(), description: description.trim() || null }); setBusy(false); if (error) setNotice(error.message); else { setName(''); setDescription(''); await onReload() } }
  const renameItem = async (item: WorkItem) => { const next = window.prompt('Activity name', item.name)?.trim(); if (!supabase || !next || next === item.name) return; const { error } = await supabase.from('work_items').update({ name: next, updated_at: new Date().toISOString() }).eq('id', item.id); if (error) setNotice(error.message); else await onReload() }
  const archiveItem = async (item: WorkItem) => { if (!supabase) return; const { error } = await supabase.from('work_items').update({ is_archived: true, updated_at: new Date().toISOString() }).eq('id', item.id); if (error) setNotice(error.message); else await onReload() }
  const active = items.filter((item) => !item.is_archived)
  return <><div className="page-heading"><div><p className="eyebrow">A SIMPLE PLAN, REUSED EACH DAY</p><h1>Weekly plan</h1><p className="subheading">Choose the activities you want to make space for.</p></div></div><div className="plan-week-label"><CalendarDays size={17} /> Week of {new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric', year: 'numeric' }).format(fromDateKey(weekStart))}<span> · {selectedIds.length} planned</span></div>{notice && <div className="notice error-notice">{notice}</div>}<section className="work-panel plan-panel"><div className="panel-title"><div><h2>Your activities</h2><p>Reuse your list week to week. Archived items keep their history.</p></div><span className="item-count">{active.length} active</span></div>{active.length ? active.map((item) => <div key={item.id} className="plan-item"><label className="plan-checkbox"><input type="checkbox" checked={selectedIds.includes(item.id)} onChange={(event) => void setIncluded(item, event.target.checked)} disabled={busy} /><span><Check size={13} /></span></label><div className="plan-item-copy"><strong>{item.name}</strong>{item.description && <small>{item.description}</small>}</div><button className="quiet-action" onClick={() => void renameItem(item)}>Rename</button><button className="quiet-action" title="Archive activity" onClick={() => void archiveItem(item)}><Archive size={15} /></button></div>) : <div className="plan-empty">Your activity list is empty. Add your first item below.</div>}<form className="add-item-form" onSubmit={(event) => void addItem(event)}><div className="add-item-fields"><input aria-label="Activity name" required placeholder="e.g. Read for 30 minutes" value={name} onChange={(event) => setName(event.target.value)} /><input aria-label="Description" placeholder="A short description (optional)" value={description} onChange={(event) => setDescription(event.target.value)} /></div><button className="primary-button" disabled={busy || !name.trim()}><Plus size={16} /> Add activity</button></form></section><p className="page-note">Your selected activities appear on each day of this week. Daily logs remain attached to their original date.</p></>
}

function Comparison({ selectedDate, selected, logs, plans }: { selectedDate: string; selected: ReturnType<typeof summarizeDay>; logs: Log[]; plans: Record<string, Plan> }) {
  const prevKey = toDateKey(addDays(fromDateKey(selectedDate), -1)); const prevDate = fromDateKey(prevKey); const prevPlan = plans[toDateKey(mondayOf(prevDate))]; const prevIds = prevPlan?.weekly_plan_items.map((item) => item.work_item_id) ?? []; const prevLogs = logs.filter((log) => log.log_date === prevKey); const previous = summarizeDay(prevIds, prevLogs)
  if (!previous.recorded) return <section className="comparison-panel"><div className="comparison-icon"><ArrowRight size={16} /></div><div><p className="eyebrow">DAY-TO-DAY REFLECTION</p><strong>No previous-day data available.</strong><p>Once you save yesterday’s plan, your comparison will appear here.</p></div></section>
  const delta = selected.percentage === null ? null : percentagePointChange(selected.percentage, previous.percentage ?? 0)
  return <section className="comparison-panel"><div className="comparison-icon"><ArrowRight size={16} /></div><div className="comparison-content"><p className="eyebrow">DAY-TO-DAY REFLECTION</p><strong>{delta === null ? 'Today is still taking shape.' : delta > 0 ? 'A little more of your plan came together.' : delta < 0 ? 'A different kind of day.' : 'Your completion was steady.'}</strong><div className="comparison-stats"><span>{previous.percentage}% → {selected.percentage ?? '—'}% completion</span><span>{delta === null ? 'Awaiting today’s data' : `${delta > 0 ? '+' : ''}${delta} percentage points`}</span><span>{previous.completed} of {previous.planned} → {selected.completed} of {selected.planned} activities</span></div></div></section>
}

function PerformancePage({ selected, summaries, weekLogs }: { selected: ReturnType<typeof summarizeDay>; summaries: Array<{ date: Date; key: string; percentage: number | null; planned: number; completed: number; unfinished: number; duration: number; recorded: boolean }>; weekLogs: Log[] }) {
  const mean = average(summaries.map((day) => day.recorded ? day.percentage : null)); const planned = summaries.reduce((total, day) => total + (day.recorded ? day.planned : 0), 0); const completed = summaries.reduce((total, day) => total + (day.recorded ? day.completed : 0), 0); const totalTime = summaries.reduce((total, day) => total + day.duration, 0); const aggregate = planned ? Math.round(completed / planned * 100) : null
  const unresolved = weekLogs.filter((log) => log.status === 'not_completed' && log.reason)
  return <><div className="page-heading"><div><p className="eyebrow">A CLEARER LOOK BACK</p><h1>Performance</h1><p className="subheading">A useful reflection, without the scorekeeping.</p></div></div><div className="performance-week">{summaries.length ? `${new Intl.DateTimeFormat('en', { month: 'long' }).format(summaries[0].date)} ${summaries[0].date.getDate()} – ${summaries[6].date.getDate()}, ${summaries[0].date.getFullYear()}` : ''}</div><div className="metric-grid"><Metric label="Average day" value={mean === null ? '—' : `${mean}%`} detail="Mean of days with saved plans" /><Metric label="Across all activities" value={aggregate === null ? '—' : `${aggregate}%`} detail={`${completed} of ${planned} planned completions`} /><Metric label="Completed" value={String(completed)} detail="Activities this week" /><Metric label="Focused time" value={formatDuration(totalTime)} detail="Recorded this week" /></div><section className="work-panel trend-panel"><div className="panel-title"><div><h2>Daily completion</h2><p>Completion is based on planned activities, not time spent.</p></div><span className="item-count">{selected.percentage === null ? 'No plan today' : `Today ${selected.percentage}%`}</span></div><div className="trend-chart">{summaries.map((day) => <div className="trend-column" key={day.key}><div className="bar-wrap"><span className="bar-value">{day.recorded ? `${day.percentage}%` : '—'}</span><div className={`trend-bar ${day.recorded ? '' : 'no-data'}`} style={{ height: `${day.recorded ? Math.max(4, day.percentage ?? 0) : 0}%` }} /></div><span className="trend-label">{new Intl.DateTimeFormat('en', { weekday: 'short' }).format(day.date)}</span></div>)}</div></section><section className="work-panel unfinished-panel"><div className="panel-title"><div><h2>Left for another day</h2><p>Unfinished work and the context you left for yourself.</p></div></div>{unresolved.length ? unresolved.map((log) => <div className="unfinished-row" key={`${log.log_date}-${log.work_item_id}`}><span className="amber-dot" /><div><strong>{log.name ?? 'Activity'}</strong><span>{log.reason}</span></div><time>{new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(fromDateKey(log.log_date))}</time></div>) : <div className="plan-empty">No unfinished activities with notes this week.</div>}</section></>
}
function Metric({ label, value, detail }: { label: string; value: string; detail: string }) { return <div className="metric-card"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div> }

function SettingsPage({ theme, setTheme, email }: { theme: string; setTheme: (theme: string) => void; email: string }) {
  return <><div className="page-heading"><div><p className="eyebrow">MAKE IT FEEL LIKE YOURS</p><h1>Settings</h1><p className="subheading">Small preferences for your everyday workspace.</p></div></div><section className="work-panel settings-panel"><div className="setting-row"><div><strong>Appearance</strong><span>Choose how Daymark looks on this device.</span></div><div className="theme-options">{[{ value: 'light', label: 'Light', icon: Sun }, { value: 'dark', label: 'Dark', icon: Moon }, { value: 'system', label: 'System', icon: Settings }].map(({ value, label, icon: Icon }) => <button key={value} className={theme === value ? 'selected' : ''} onClick={() => setTheme(value)}><Icon size={15} />{label}</button>)}</div></div><div className="setting-row"><div><strong>Account</strong><span>Your private Daymark sign-in.</span></div><span className="account-email">{email}</span></div><div className="setting-row"><div><strong>Week starts on</strong><span>Used by the calendar and weekly plan.</span></div><span className="account-email">Monday</span></div></section><p className="page-note">Your appearance choice is saved in this browser. Your work records are stored securely in your Supabase account.</p></>
}

export default App
