// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown>

const dbState = vi.hoisted(() => {
  const state = {
    currentUser: null as { id: string; email: string } | null,
    work_items: [] as Array<Row & { id: string; user_id: string }>,
    weekly_plans: [] as Array<Row & { id: string; user_id: string; week_start: string }>,
    weekly_plan_items: [] as Array<{
      id: string
      weekly_plan_id: string
      work_item_id: string
      weekdays?: number[]
    }>,
    daily_logs: [] as Array<Row & { id: string; user_id: string }>,
    daily_plan_overrides: [] as Array<Row & { id: string; user_id: string }>,
    authListeners: new Set<(event: string, session: unknown) => void>(),
    nextId: 1,
    reset() {
      this.currentUser = null
      this.work_items = []
      this.weekly_plans = []
      this.weekly_plan_items = []
      this.daily_logs = []
      this.daily_plan_overrides = []
      this.authListeners.clear()
      this.nextId = 1
    },
  }
  return state
})

function makeQuery(table: string) {
  let op: 'select' | 'insert' | 'upsert' | 'update' | 'delete' = 'select'
  let payload: Row | Row[] = {}
  let conflictCols = ''
  const filters: Array<(row: Row) => boolean> = []
  let singleMode = false

  const execute = () => {
    const uid = dbState.currentUser?.id
    if (!uid) {
      return { data: null, error: { message: 'Not authenticated' } }
    }

    const isOwned = (row: Row): boolean => {
      if (table === 'weekly_plan_items') {
        const plan = dbState.weekly_plans.find((p) => p.id === row.weekly_plan_id)
        const item = dbState.work_items.find((w) => w.id === row.work_item_id)
        return plan?.user_id === uid && (!item || item.user_id === uid)
      }
      return row.user_id === uid
    }

    if (op === 'select') {
      const tableRows = (dbState as unknown as Record<string, Row[]>)[table] ?? []
      let result = tableRows.filter((r) => isOwned(r) && filters.every((f) => f(r)))
      if (table === 'weekly_plans') {
        result = result.map((plan) => ({
          ...plan,
          weekly_plan_items: dbState.weekly_plan_items
            .filter((item) => item.weekly_plan_id === plan.id)
            .map((item) => ({
              work_item_id: item.work_item_id,
              weekdays: item.weekdays ?? [1, 2, 3, 4, 5, 6, 7],
            })),
        }))
      }
      if (singleMode) {
        return { data: result[0] ?? null, error: null }
      }
      return { data: result, error: null }
    }

    if (op === 'insert') {
      const rows = Array.isArray(payload) ? payload : [payload]
      const inserted: Row[] = []
      for (const r of rows) {
        const next: Row = {
          id: `id-${dbState.nextId++}`,
          user_id: uid,
          estimated_minutes: 30,
          planning_scope: 'weekly',
          ...r,
        }
        if (!isOwned(next)) {
          return { data: null, error: { message: 'RLS policy violation' } }
        }
        if (table === 'work_items' && Number(next.estimated_minutes) <= 0) {
          return { data: null, error: { message: 'work_items_estimated_minutes_chk violation' } }
        }
        ;(dbState as unknown as Record<string, Row[]>)[table].push(next)
        inserted.push(next)
      }
      return { data: singleMode ? inserted[0] : inserted, error: null }
    }

    if (op === 'upsert') {
      const rows = Array.isArray(payload) ? payload : [payload]
      const keys = conflictCols
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
      const list = (dbState as unknown as Record<string, Row[]>)[table]
      const out: Row[] = []
      for (const r of rows) {
        const next: Row = {
          id: `id-${dbState.nextId++}`,
          ...(table === 'weekly_plan_items' ? {} : { user_id: uid }),
          ...r,
        }
        if (!isOwned(next)) {
          return { data: null, error: { message: 'RLS policy violation' } }
        }
        if (table === 'daily_logs') {
          if (next.status === 'completed' && Number(next.duration_minutes) <= 0) {
            return { data: null, error: { message: 'daily_logs_completed_duration_chk violation' } }
          }
          if (next.status === 'not_completed' && !String(next.reason ?? '').trim()) {
            return { data: null, error: { message: 'daily_logs_unfinished_reason_chk violation' } }
          }
        }
        const idx = list.findIndex((existing) =>
          keys.every((k) => existing[k] === next[k]),
        )
        if (idx >= 0) {
          list[idx] = { ...list[idx], ...next, id: list[idx].id }
          out.push(list[idx])
        } else {
          list.push(next)
          out.push(next)
        }
      }
      return { data: singleMode ? out[0] : out, error: null }
    }

    if (op === 'update') {
      const list = (dbState as unknown as Record<string, Row[]>)[table]
      const updated: Row[] = []
      for (let i = 0; i < list.length; i++) {
        if (isOwned(list[i]) && filters.every((f) => f(list[i]))) {
          list[i] = { ...list[i], ...(payload as Row) }
          updated.push(list[i])
        }
      }
      return { data: updated, error: null }
    }

    if (op === 'delete') {
      const list = (dbState as unknown as Record<string, Row[]>)[table]
      const kept = list.filter((r) => !(isOwned(r) && filters.every((f) => f(r))))
      ;(dbState as unknown as Record<string, Row[]>)[table] = kept
      return { data: [], error: null }
    }

    return { data: [], error: null }
  }

  const builder: Record<string, unknown> = {
    select() {
      return builder
    },
    insert(data: Row | Row[]) {
      op = 'insert'
      payload = data
      return builder
    },
    upsert(data: Row | Row[], opts?: { onConflict?: string }) {
      op = 'upsert'
      payload = data
      conflictCols = opts?.onConflict ?? ''
      return builder
    },
    update(data: Row) {
      op = 'update'
      payload = data
      return builder
    },
    delete() {
      op = 'delete'
      return builder
    },
    eq(col: string, val: unknown) {
      filters.push((r) => r[col] === val)
      return builder
    },
    in(col: string, vals: unknown[]) {
      filters.push((r) => vals.includes(r[col]))
      return builder
    },
    gte(col: string, val: string) {
      filters.push((r) => String(r[col]) >= val)
      return builder
    },
    lte(col: string, val: string) {
      filters.push((r) => String(r[col]) <= val)
      return builder
    },
    order() {
      return builder
    },
    single() {
      singleMode = true
      return Promise.resolve(execute())
    },
    maybeSingle() {
      singleMode = true
      return Promise.resolve(execute())
    },
    then(resolve: (val: unknown) => void) {
      return Promise.resolve(execute()).then(resolve)
    },
  }
  return builder
}

vi.mock('./lib/supabase', () => ({
  hasSupabaseConfig: true,
  formatSupabaseError: (e: unknown) =>
    e && typeof e === 'object' && 'message' in e
      ? String((e as { message: unknown }).message)
      : 'Error',
  supabase: {
    auth: {
      async getSession() {
        return {
          data: {
            session: dbState.currentUser
              ? { user: dbState.currentUser, access_token: 'tok' }
              : null,
          },
          error: null,
        }
      },
      onAuthStateChange(cb: (event: string, session: unknown) => void) {
        dbState.authListeners.add(cb)
        return {
          data: {
            subscription: {
              unsubscribe: () => dbState.authListeners.delete(cb),
            },
          },
        }
      },
      async signUp({ email }: { email: string }) {
        return { data: { user: { id: 'u-new', email }, session: null }, error: null }
      },
      async signInWithPassword({ email }: { email: string }) {
        const user = { id: email.includes('other') ? 'user-2' : 'user-1', email }
        dbState.currentUser = user
        const sess = { user, access_token: 'tok' }
        dbState.authListeners.forEach((cb) => cb('SIGNED_IN', sess))
        return { data: { user, session: sess }, error: null }
      },
      async resetPasswordForEmail() {
        return { data: {}, error: null }
      },
      async updateUser() {
        return { data: { user: dbState.currentUser }, error: null }
      },
      async signOut() {
        dbState.currentUser = null
        dbState.authListeners.forEach((cb) => cb('SIGNED_OUT', null))
        return { error: null }
      },
    },
    from(table: string) {
      return makeQuery(table)
    },
  },
}))

import App from './App'
import { toDateKey } from './lib/date-utils'

describe('Daymark v2 end-to-end integration flows', () => {
  beforeEach(() => {
    dbState.reset()
    window.history.pushState({}, '', '/')
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    })
  })

  afterEach(() => {
    cleanup()
  })

  it('supports registration, sign-in, password reset, and /download route', async () => {
    const user = userEvent.setup()
    render(<App />)

    await screen.findByText('Welcome back.')

    await user.click(screen.getByRole('button', { name: /create an account/i }))
    await screen.findByText('Create your account.')
    await user.type(screen.getByLabelText(/email address/i), 'dhipak@example.com')
    await user.type(screen.getByLabelText(/password/i), 'password123')
    await user.click(screen.getByRole('button', { name: /create account/i }))
    await screen.findByText(/check your email to confirm/i)

    await user.click(screen.getByRole('button', { name: /already have an account/i }))
    await user.click(screen.getByRole('button', { name: /forgot your password/i }))
    await screen.findByText('Reset your password.')
    await user.clear(screen.getByLabelText(/email address/i))
    await user.type(screen.getByLabelText(/email address/i), 'dhipak@example.com')
    await user.click(screen.getByRole('button', { name: /send reset link/i }))
    await screen.findByText(/check your email for a password reset link/i)

    await user.click(screen.getByRole('link', { name: /get the android app/i }))
    await screen.findByText('Daymark for Android & Web')
    const apkLink = screen.getByRole('link', { name: /download android apk/i })
    expect(apkLink).toHaveAttribute('href', '/downloads/daymark-v2.0.0.apk')
  })

  it('supports weekly weekday scheduling, estimated durations, day-wise activities, validation, and isolation', async () => {
    const user = userEvent.setup()
    dbState.currentUser = { id: 'user-1', email: 'user1@example.com' }
    dbState.work_items.push({
      id: 'foreign-item',
      user_id: 'user-2',
      name: 'Secret User 2 Task',
      description: null,
      is_archived: false,
      estimated_minutes: 60,
      planning_scope: 'weekly',
    })

    render(<App />)
    await screen.findByRole('heading', { name: 'Calendar' })

    const nav = screen.getByRole('navigation', { name: 'Primary' })
    await user.click(within(nav).getByRole('button', { name: /weekly plan/i }))
    await screen.findByRole('heading', { name: 'Planning' })
    expect(screen.queryByText('Secret User 2 Task')).not.toBeInTheDocument()

    // Estimated duration validation: reject 0 hours 0 minutes
    await user.type(screen.getByLabelText('Activity name'), 'Java Practice')
    await user.clear(screen.getByLabelText('Estimated hours'))
    await user.type(screen.getByLabelText('Estimated hours'), '0')
    await user.clear(screen.getByLabelText('Estimated minutes'))
    await user.type(screen.getByLabelText('Estimated minutes'), '0')
    await user.click(screen.getByRole('button', { name: /add activity/i }))
    await screen.findByText(/total estimated duration must be greater than zero/i)

    // Create Java Practice (2 hours, Daily so it runs today regardless of test day)
    await user.clear(screen.getByLabelText('Estimated hours'))
    await user.type(screen.getByLabelText('Estimated hours'), '2')
    await user.click(screen.getByRole('button', { name: 'Daily' }))
    await user.click(screen.getByRole('button', { name: /add activity/i }))
    await screen.findByText('Java Practice')
    expect(screen.getByText('Est. 2 hours')).toBeInTheDocument()

    // Edit Java Practice description and estimate to 2 hours 30 minutes
    await user.click(screen.getByRole('button', { name: 'Edit Java Practice' }))
    const editDesc = screen.getByLabelText('Edit activity description')
    await user.type(editDesc, 'Collections & Streams')
    await user.clear(screen.getByLabelText('Edit estimated minutes'))
    await user.type(screen.getByLabelText('Edit estimated minutes'), '30')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('Collections & Streams')
    await screen.findByText('Est. 2 hours 30 minutes')

    // Go to Calendar and add a Day-wise activity for today only
    await user.click(within(nav).getByRole('button', { name: /^calendar$/i }))
    await screen.findByText('Java Practice')
    await user.click(screen.getByRole('button', { name: /add activity/i }))
    await user.type(screen.getByLabelText('Activity name'), 'Exercise')
    await user.clear(screen.getByLabelText('Estimated hours'))
    await user.type(screen.getByLabelText('Estimated hours'), '0')
    await user.clear(screen.getByLabelText('Estimated minutes'))
    await user.type(screen.getByLabelText('Estimated minutes'), '45')
    await user.click(screen.getByRole('button', { name: /save activity/i }))
    await screen.findByText('Exercise')

    // Both Weekly and Day-wise badges visible cleanly
    expect(screen.getByText('Weekly')).toBeInTheDocument()
    expect(screen.getByText('Day-wise')).toBeInTheDocument()

    // Verify completion validation: completed with 0 actual duration blocked
    await user.selectOptions(screen.getByLabelText('Java Practice status'), 'completed')
    await user.click(screen.getByRole('button', { name: 'Save day' }))
    await screen.findByText(/enter a non-zero duration before marking it completed/i)

    // Enter 3 hours on Java Practice -> still does not auto-complete Exercise; mark Exercise not_completed with reason
    await user.type(screen.getByLabelText('Java Practice hours'), '3')
    await user.selectOptions(screen.getByLabelText('Exercise status'), 'not_completed')
    await user.type(screen.getByPlaceholderText(/required: add context/i), 'Unexpected work')
    await user.click(screen.getByRole('button', { name: 'Save day' }))
    await screen.findByText(/saved just now/i)
    await screen.findByText('50% complete')
    expect(screen.getByText('Planned: 2')).toBeInTheDocument()
    expect(screen.getByText('Completed: 1')).toBeInTheDocument()
    expect(screen.getByText('Not completed: 1')).toBeInTheDocument()

    // Verify day-wise Exercise does NOT appear on tomorrow's date
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    const tomorrowKey = toDateKey(tomorrow)
    expect(tomorrowKey).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Day' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(screen.queryByText('Exercise')).not.toBeInTheDocument())
    expect(screen.getByText('Java Practice')).toBeInTheDocument()

    // Performance shows Exercise name immediately
    await user.click(within(nav).getByRole('button', { name: /performance/i }))
    await screen.findByRole('heading', { name: 'Performance' })
    const unfinishedSection = screen.getByText('Left for another day').closest('section')!
    expect(within(unfinishedSection).getByText('Exercise')).toBeInTheDocument()
    expect(within(unfinishedSection).getByText('Unexpected work')).toBeInTheDocument()

    // Archive Java Practice with confirmation dialog
    await user.click(within(nav).getByRole('button', { name: /weekly plan/i }))
    await user.click(screen.getByRole('button', { name: 'Archive Java Practice' }))
    await screen.findByRole('dialog')
    await user.click(screen.getByRole('button', { name: 'Archive activity' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await screen.findByText('Archived activities')

    // Sign out clears session
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    await screen.findByRole('dialog')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sign out' }))
    await screen.findByText('Welcome back.')
  }, 20_000)

  it('supports Day-wise Plan tab switching and offline notice', async () => {
    const user = userEvent.setup()
    dbState.currentUser = { id: 'user-1', email: 'user1@example.com' }

    render(<App />)
    await screen.findByRole('heading', { name: 'Calendar' })

    const nav = screen.getByRole('navigation', { name: 'Primary' })
    await user.click(within(nav).getByRole('button', { name: /weekly plan/i }))
    await user.click(screen.getByRole('button', { name: 'Day-wise Plan' }))
    await screen.findByText('Add day-wise activity')

    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false })
    window.dispatchEvent(new Event('offline'))
    await screen.findByText(/you appear to be offline/i)
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true })
    window.dispatchEvent(new Event('online'))
  })
})
