export type PlanningScope = 'weekly' | 'daily'

export type WorkItem = {
  id: string
  name: string
  description: string | null
  is_archived: boolean
  estimated_minutes: number
  planning_scope: PlanningScope
}

export type WeeklyPlanItem = {
  work_item_id: string
  weekdays?: number[]
}

export type Plan = {
  id: string
  week_start: string
  weekly_plan_items: WeeklyPlanItem[]
}

export type DayOverride = {
  work_item_id: string
  plan_date: string
  included: boolean
  estimated_minutes?: number | null
}

export type Log = {
  work_item_id: string
  log_date: string
  duration_minutes: number
  estimated_minutes?: number | null
  status: 'not_started' | 'in_progress' | 'completed' | 'not_completed'
  reason: string | null
  notes: string | null
  name?: string
}

export type Page = 'calendar' | 'plan' | 'performance' | 'settings'
export type CalendarView = 'day' | 'week' | 'month'
