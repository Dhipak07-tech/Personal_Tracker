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
    weekly_plan_items: [] as Array<{ id: string; weekly_plan_id: string; work_item_id: string }>,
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

    // RLS ownership simulation
    const isOwned = (row: Row): boolean => {
      if (table === 'weekly_plan_items') {
        const plan = dbState.weekly_plans.find((p) => p.id === row.weekly_plan_id)
        return plan?.user_id === uid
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
            .map((item) => ({ work_item_id: item.work_item_id })),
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
        const next: Row = { id: `id-${dbState.nextId++}`, user_id: uid, ...r }
        if (!isOwned(next)) {
          return { data: null, error: { message: 'RLS policy violation' } }
        }
        ;(dbState as unknown as Record<string, Row[]>)[table].push(next)
        inserted.push(next)
      }
      return { data: singleMode ? inserted[0] : inserted, error: null }
    }

    if (op === 'upsert') {
      const rows = Array.isArray(payload) ? payload : [payload]
      const keys = conflictCols.split(',').map((k) => k.trim()).filter(Boolean)
      const list = (dbState as unknown as Record<string, Row[]>)[table]
      const out: Row[] = []
      for (const r of rows) {
        const next: Row = { id: `id-${dbState.nextId++}`, user_id: uid, ...r }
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
    e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : 'Error',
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

describe('Daymark end-to-end integration flows', () => {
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

    // Registration flow
    await user.click(screen.getByRole('button', { name: /create an account/i }))
    await screen.findByText('Create your account.')
    await user.type(screen.getByLabelText(/email address/i), 'dhipak@example.com')
    await user.type(screen.getByLabelText(/password/i), 'password123')
    await user.click(screen.getByRole('button', { name: /create account/i }))
    await screen.findByText(/check your email to confirm/i)

    // Forgot password flow
    await user.click(screen.getByRole('button', { name: /already have an account/i }))
    await user.click(screen.getByRole('button', { name: /forgot your password/i }))
    await screen.findByText('Reset your password.')
    await user.clear(screen.getByLabelText(/email address/i))
    await user.type(screen.getByLabelText(/email address/i), 'dhipak@example.com')
    await user.click(screen.getByRole('button', { name: /send reset link/i }))
    await screen.findByText(/check your email for a password reset link/i)

    // Download route
    await user.click(screen.getByRole('link', { name: /get the android app/i }))
    await screen.findByText('Daymark for Android & Web')
    const apkLink = screen.getByRole('link', { name: /download android apk/i })
    expect(apkLink).toHaveAttribute('href', '/downloads/daymark-v1.0.0.apk')
  })

  it('handles activity creation, validation, saveDay name hydration, archiving, and user isolation', async () => {
    const user = userEvent.setup()
    dbState.currentUser = { id: 'user-1', email: 'user1@example.com' }
    // Seed a second user's private activity to test RLS isolation
    dbState.work_items.push({
      id: 'foreign-item',
      user_id: 'user-2',
      name: 'Secret User 2 Task',
      description: null,
      is_archived: false,
    })

    render(<App />)

    await screen.findByRole('heading', { name: 'Calendar' })

    // Navigate to Weekly plan
    const nav = screen.getByRole('navigation', { name: 'Primary' })
    await user.click(within(nav).getByRole('button', { name: /weekly plan/i }))
    await screen.findByRole('heading', { name: 'Weekly plan' })
    expect(screen.queryByText('Secret User 2 Task')).not.toBeInTheDocument()

    // Create two activities: Java Development and Dance
    await user.type(screen.getByLabelText('Activity name'), 'Java Development')
    await user.type(screen.getByLabelText('Description'), 'Core backend practice')
    await user.click(screen.getByRole('button', { name: /add activity/i }))
    await screen.findByText('Java Development')

    await user.type(screen.getByLabelText('Activity name'), 'Dance')
    await user.click(screen.getByRole('button', { name: /add activity/i }))
    await screen.findByText('Dance')

    // Include both in this week's plan
    const checkboxes = screen.getAllByRole('checkbox')
    await user.click(checkboxes[0])
    await user.click(checkboxes[1])
    await waitFor(() => expect(screen.getByText(/2 planned/i)).toBeInTheDocument())

    // Edit description inline
    await user.click(screen.getByRole('button', { name: 'Edit Java Development' }))
    const editDesc = screen.getByLabelText('Edit activity description')
    await user.clear(editDesc)
    await user.type(editDesc, 'Spring Boot & DSA')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('Spring Boot & DSA')

    // Go back to Calendar and test validation
    await user.click(within(nav).getByRole('button', { name: /^calendar$/i }))
    await screen.findByText('Today’s work')

    // Try marking Java Development completed with 0 duration -> blocked
    await user.selectOptions(screen.getByLabelText('Java Development status'), 'completed')
    await user.click(screen.getByRole('button', { name: 'Save day' }))
    await screen.findByText(/enter a non-zero duration before marking it completed/i)

    // Set 1 hr 30 min on Java Development, mark Dance unfinished without reason -> blocked
    await user.type(screen.getByLabelText('Java Development hours'), '1')
    await user.type(screen.getByLabelText('Java Development minutes'), '30')
    await user.selectOptions(screen.getByLabelText('Dance status'), 'not_completed')
    await user.click(screen.getByRole('button', { name: 'Save day' }))
    await screen.findByText(/add a reason when marking an activity unfinished/i)

    // Provide reason and save
    await user.type(screen.getByPlaceholderText(/required: add context/i), 'Unexpected work')
    await user.click(screen.getByRole('button', { name: 'Save day' }))
    await screen.findByText(/saved just now/i)
    await screen.findByText('50% complete')

    // Switch immediately to Performance and verify Dance name is preserved without reload!
    await user.click(within(nav).getByRole('button', { name: /performance/i }))
    await screen.findByRole('heading', { name: 'Performance' })
    const unfinishedSection = screen.getByText('Left for another day').closest('section')!
    expect(within(unfinishedSection).getByText('Dance')).toBeInTheDocument()
    expect(within(unfinishedSection).getByText('Unexpected work')).toBeInTheDocument()

    // Archive Dance with confirmation modal and verify historical log persists
    await user.click(within(nav).getByRole('button', { name: /weekly plan/i }))
    await user.click(screen.getByRole('button', { name: 'Archive Dance' }))
    await screen.findByRole('dialog')
    await user.click(screen.getByRole('button', { name: 'Archive activity' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await screen.findByText('Archived activities')

    // Sign out with confirmation clears session
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    await screen.findByRole('dialog')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sign out' }))
    await screen.findByText('Welcome back.')
  }, 15_000)

  it('supports Day/Week/Month views, per-date Skip today override, theme settings, and offline notice', async () => {
    const user = userEvent.setup()
    dbState.currentUser = { id: 'user-1', email: 'user1@example.com' }
    dbState.work_items.push({
      id: 'item-1',
      user_id: 'user-1',
      name: 'Reading Book',
      description: null,
      is_archived: false,
    })
    const monday = '2026-12-07'
    dbState.weekly_plans.push({
      id: 'plan-1',
      user_id: 'user-1',
      week_start: monday,
    })
    dbState.weekly_plan_items.push({
      id: 'wpi-1',
      weekly_plan_id: 'plan-1',
      work_item_id: 'item-1',
    })

    render(<App />)
    await screen.findByText('Reading Book')

    // Switch Calendar views: Day -> Month -> Week
    await user.click(screen.getByRole('button', { name: 'Day' }))
    expect(await screen.findAllByText(/0% complete/i)).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Month' }))
    await user.click(screen.getByRole('button', { name: 'Week' }))

    // Skip Reading Book for today only
    await user.click(screen.getByRole('button', { name: /skip today/i }))
    await screen.findByText(/a clear day, full of possibility/i)

    // Settings theme toggle persists in localStorage and DOM dataset
    const nav = screen.getByRole('navigation', { name: 'Primary' })
    await user.click(within(nav).getByRole('button', { name: /settings/i }))
    await user.click(screen.getByRole('button', { name: 'Dark' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('daymark-theme')).toBe('dark')

    // Offline event displays clear offline notice
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false })
    window.dispatchEvent(new Event('offline'))
    await screen.findByText(/you appear to be offline/i)
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true })
    window.dispatchEvent(new Event('online'))
  })
})
