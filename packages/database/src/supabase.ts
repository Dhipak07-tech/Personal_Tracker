import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Database } from './database.types';
import {
  WorkItem,
  Plan,
  PlanItem,
  ScheduledActivity,
  PlanFilter,
  DailyLog,
  getDateRange,
  getTodayDateString,
  getMondayOfWeek,
  offsetWeek
} from '@daymark/shared';

declare const process: any;

export interface DaymarkClientConfig {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
}

let activeSupabaseClient: SupabaseClient<Database> | null = null;

export function getSupabaseClient(config?: DaymarkClientConfig): SupabaseClient<Database> | null {
  const metaEnv = typeof import.meta !== 'undefined' && (import.meta as any)?.env ? (import.meta as any).env : {};
  const procEnv = typeof process !== 'undefined' && process.env ? process.env : {};
  const url =
    config?.supabaseUrl ||
    metaEnv.VITE_SUPABASE_URL ||
    procEnv.VITE_SUPABASE_URL ||
    procEnv.EXPO_PUBLIC_SUPABASE_URL ||
    metaEnv.EXPO_PUBLIC_SUPABASE_URL ||
    '';
  const key =
    config?.supabaseAnonKey ||
    metaEnv.VITE_SUPABASE_ANON_KEY ||
    procEnv.VITE_SUPABASE_ANON_KEY ||
    procEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
    metaEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
    '';

  if (url && key && url.startsWith('http')) {
    if (!activeSupabaseClient) {
      activeSupabaseClient = createClient<Database>(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true
        }
      });
    }
    return activeSupabaseClient;
  }
  return null;
}

/**
 * Service Layer Interface
 */
export interface IDaymarkService {
  isConfigured(): boolean;
  
  // Work Item Management
  getWorkItems(userId: string): Promise<WorkItem[]>;
  createWorkItem(userId: string, name: string, description?: string | null): Promise<WorkItem>;
  updateWorkItem(id: string, updates: { name?: string; description?: string | null; is_archived?: boolean }): Promise<WorkItem>;

  // Date-based Plan Management
  getPlans(userId: string, filter?: PlanFilter): Promise<Plan[]>;
  getPlanById(planId: string): Promise<Plan | null>;
  createPlan(userId: string, data: {
    name?: string | null;
    plan_type: 'DAILY' | 'DATE_RANGE';
    start_date: string;
    end_date?: string;
    work_item_ids: string[];
  }): Promise<Plan>;
  updatePlan(planId: string, updates: {
    name?: string | null;
    start_date?: string;
    end_date?: string;
    work_item_ids?: string[];
  }): Promise<Plan>;
  deletePlan(planId: string): Promise<void>;

  // Date-specific scheduled activities
  getScheduledActivitiesForDate(userId: string, date: string): Promise<WorkItem[]>;
  getScheduledActivitiesForWeek(userId: string, weekDays: string[]): Promise<Record<string, WorkItem[]>>;
  removeScheduledActivityFromDate(userId: string, date: string, workItemId: string): Promise<void>;
  addScheduledActivityToDate(userId: string, date: string, workItemId: string): Promise<void>;

  // Legacy Weekly Plan compatibility
  getWeeklyPlan(userId: string, weekStart: string): Promise<{ plan: any; items: WorkItem[] }>;
  addWorkItemToWeeklyPlan(userId: string, weekStart: string, workItemId: string): Promise<void>;
  removeWorkItemFromWeeklyPlan(userId: string, weekStart: string, workItemId: string): Promise<void>;

  // Daily Logging
  getDailyLogsForDate(userId: string, date: string): Promise<DailyLog[]>;
  getDailyLogsForWeek(userId: string, weekDays: string[]): Promise<DailyLog[]>;
  upsertDailyLog(userId: string, data: {
    work_item_id: string;
    log_date: string;
    duration_minutes: number;
    status: DailyLog['status'];
    reason?: string | null;
    notes?: string | null;
  }): Promise<DailyLog>;

  seedDemoData(userId: string, anchorDate?: string): Promise<void>;
}

/**
 * Local Storage / In-memory Mock Service for seamless offline fallback
 */
export class LocalDaymarkService implements IDaymarkService {
  private storageKey = 'daymark_local_db_v2';
  private legacyStorageKey = 'daymark_local_db_v1';

  private loadData(): {
    workItems: WorkItem[];
    plans: Plan[];
    planItems: PlanItem[];
    scheduledActivities: ScheduledActivity[];
    dailyLogs: DailyLog[];
  } {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(this.storageKey);
        if (raw) return JSON.parse(raw);

        // Check for legacy data and migrate
        const legacyRaw = window.localStorage.getItem(this.legacyStorageKey);
        if (legacyRaw) {
          const legacy = JSON.parse(legacyRaw);
          const migrated = this.migrateLegacyData(legacy);
          this.saveData(migrated);
          return migrated;
        }
      } catch (e) {
        console.error('Failed to load local daymark data', e);
      }
    }
    return {
      workItems: [],
      plans: [],
      planItems: [],
      scheduledActivities: [],
      dailyLogs: []
    };
  }

  private migrateLegacyData(legacy: any): {
    workItems: WorkItem[];
    plans: Plan[];
    planItems: PlanItem[];
    scheduledActivities: ScheduledActivity[];
    dailyLogs: DailyLog[];
  } {
    const workItems: WorkItem[] = legacy.workItems || [];
    const dailyLogs: DailyLog[] = legacy.dailyLogs || [];
    const plans: Plan[] = [];
    const planItems: PlanItem[] = [];
    const scheduledActivities: ScheduledActivity[] = [];

    const now = new Date().toISOString();

    if (Array.isArray(legacy.weeklyPlans)) {
      for (const wp of legacy.weeklyPlans) {
        const planId = 'plan_' + Math.random().toString(36).substring(2, 10);
        const start = wp.week_start;
        const end = offsetWeek(start, 1);
        const dates = getDateRange(start, offsetWeek(start, 1)).slice(0, 7);

        const newPlan: Plan = {
          id: planId,
          user_id: wp.user_id,
          name: `Weekly Plan (${start})`,
          plan_type: 'DATE_RANGE',
          start_date: start,
          end_date: dates[dates.length - 1] || start,
          created_at: wp.created_at || now,
          updated_at: wp.updated_at || now
        };
        plans.push(newPlan);

        const wpItems = (legacy.weeklyPlanItems || []).filter(
          (pi: any) => pi.weekly_plan_id === wp.id
        );

        for (const wpi of wpItems) {
          planItems.push({
            id: 'pi_' + Math.random().toString(36).substring(2, 10),
            plan_id: planId,
            work_item_id: wpi.work_item_id,
            created_at: now
          });

          for (const d of dates) {
            scheduledActivities.push({
              id: 'sa_' + Math.random().toString(36).substring(2, 10),
              user_id: wp.user_id,
              plan_id: planId,
              work_item_id: wpi.work_item_id,
              scheduled_date: d,
              created_at: now
            });
          }
        }
      }
    }

    return { workItems, plans, planItems, scheduledActivities, dailyLogs };
  }

  private saveData(data: {
    workItems: WorkItem[];
    plans: Plan[];
    planItems: PlanItem[];
    scheduledActivities: ScheduledActivity[];
    dailyLogs: DailyLog[];
  }) {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(this.storageKey, JSON.stringify(data));
      } catch (e) {
        console.error('Failed to save local daymark data', e);
      }
    }
  }

  isConfigured(): boolean {
    return false;
  }

  async getWorkItems(userId: string): Promise<WorkItem[]> {
    const data = this.loadData();
    return data.workItems.filter(item => item.user_id === userId);
  }

  async createWorkItem(userId: string, name: string, description?: string | null): Promise<WorkItem> {
    const data = this.loadData();
    const now = new Date().toISOString();
    const newItem: WorkItem = {
      id: 'wi_' + Math.random().toString(36).substring(2, 10),
      user_id: userId,
      name,
      description: description || null,
      is_archived: false,
      created_at: now,
      updated_at: now
    };
    data.workItems.push(newItem);
    this.saveData(data);
    return newItem;
  }

  async updateWorkItem(id: string, updates: { name?: string; description?: string | null; is_archived?: boolean }): Promise<WorkItem> {
    const data = this.loadData();
    const idx = data.workItems.findIndex(w => w.id === id);
    if (idx === -1) throw new Error('Work item not found');
    const existing = data.workItems[idx];
    const updated: WorkItem = {
      ...existing,
      ...updates,
      updated_at: new Date().toISOString()
    };
    data.workItems[idx] = updated;
    this.saveData(data);
    return updated;
  }

  async getPlans(userId: string, filter: PlanFilter = 'all'): Promise<Plan[]> {
    const data = this.loadData();
    const today = getTodayDateString();
    let plans = data.plans.filter(p => p.user_id === userId);

    if (filter === 'daily') {
      plans = plans.filter(p => p.plan_type === 'DAILY');
    } else if (filter === 'date_range') {
      plans = plans.filter(p => p.plan_type === 'DATE_RANGE');
    } else if (filter === 'upcoming') {
      plans = plans.filter(p => p.end_date >= today);
    } else if (filter === 'past') {
      plans = plans.filter(p => p.end_date < today);
    }

    // Attach items and counts
    return plans.map(p => {
      const pItems = data.planItems.filter(pi => pi.plan_id === p.id);
      const itemIds = new Set(pItems.map(pi => pi.work_item_id));
      const items = data.workItems.filter(w => itemIds.has(w.id));
      return {
        ...p,
        items,
        item_count: items.length
      };
    }).sort((a, b) => b.start_date.localeCompare(a.start_date));
  }

  async getPlanById(planId: string): Promise<Plan | null> {
    const data = this.loadData();
    const plan = data.plans.find(p => p.id === planId);
    if (!plan) return null;
    const pItems = data.planItems.filter(pi => pi.plan_id === plan.id);
    const itemIds = new Set(pItems.map(pi => pi.work_item_id));
    const items = data.workItems.filter(w => itemIds.has(w.id));
    return {
      ...plan,
      items,
      item_count: items.length
    };
  }

  async createPlan(userId: string, payload: {
    name?: string | null;
    plan_type: 'DAILY' | 'DATE_RANGE';
    start_date: string;
    end_date?: string;
    work_item_ids: string[];
  }): Promise<Plan> {
    const data = this.loadData();
    const now = new Date().toISOString();
    const effectiveEndDate = payload.plan_type === 'DAILY' ? payload.start_date : (payload.end_date || payload.start_date);

    const planId = 'plan_' + Math.random().toString(36).substring(2, 10);
    const newPlan: Plan = {
      id: planId,
      user_id: userId,
      name: payload.name || (payload.plan_type === 'DAILY' ? `Plan for ${payload.start_date}` : `Plan ${payload.start_date} to ${effectiveEndDate}`),
      plan_type: payload.plan_type,
      start_date: payload.start_date,
      end_date: effectiveEndDate,
      created_at: now,
      updated_at: now
    };
    data.plans.push(newPlan);

    // Add plan items
    for (const workItemId of payload.work_item_ids) {
      data.planItems.push({
        id: 'pi_' + Math.random().toString(36).substring(2, 10),
        plan_id: planId,
        work_item_id: workItemId,
        created_at: now
      });
    }

    // Schedule activities for the dates
    const dates = getDateRange(payload.start_date, effectiveEndDate);
    for (const date of dates) {
      for (const workItemId of payload.work_item_ids) {
        // Prevent duplicate scheduled activity on the same date for the user
        const exists = data.scheduledActivities.some(
          sa => sa.user_id === userId && sa.scheduled_date === date && sa.work_item_id === workItemId
        );
        if (!exists) {
          data.scheduledActivities.push({
            id: 'sa_' + Math.random().toString(36).substring(2, 10),
            user_id: userId,
            plan_id: planId,
            work_item_id: workItemId,
            scheduled_date: date,
            created_at: now
          });
        }
      }
    }

    this.saveData(data);
    return newPlan;
  }

  async updatePlan(planId: string, updates: {
    name?: string | null;
    start_date?: string;
    end_date?: string;
    work_item_ids?: string[];
  }): Promise<Plan> {
    const data = this.loadData();
    const idx = data.plans.findIndex(p => p.id === planId);
    if (idx === -1) throw new Error('Plan not found');
    const existing = data.plans[idx];
    const now = new Date().toISOString();

    const start_date = updates.start_date || existing.start_date;
    const end_date = existing.plan_type === 'DAILY' ? start_date : (updates.end_date || existing.end_date);

    const updatedPlan: Plan = {
      ...existing,
      name: updates.name !== undefined ? updates.name : existing.name,
      start_date,
      end_date,
      updated_at: now
    };
    data.plans[idx] = updatedPlan;

    if (updates.work_item_ids) {
      // Remove old plan items and old scheduled activities belonging to this plan
      data.planItems = data.planItems.filter(pi => pi.plan_id !== planId);
      data.scheduledActivities = data.scheduledActivities.filter(sa => sa.plan_id !== planId);

      // Re-add plan items
      for (const workItemId of updates.work_item_ids) {
        data.planItems.push({
          id: 'pi_' + Math.random().toString(36).substring(2, 10),
          plan_id: planId,
          work_item_id: workItemId,
          created_at: now
        });
      }

      // Re-add scheduled activities
      const dates = getDateRange(start_date, end_date);
      for (const date of dates) {
        for (const workItemId of updates.work_item_ids) {
          const exists = data.scheduledActivities.some(
            sa => sa.user_id === existing.user_id && sa.scheduled_date === date && sa.work_item_id === workItemId
          );
          if (!exists) {
            data.scheduledActivities.push({
              id: 'sa_' + Math.random().toString(36).substring(2, 10),
              user_id: existing.user_id,
              plan_id: planId,
              work_item_id: workItemId,
              scheduled_date: date,
              created_at: now
            });
          }
        }
      }
    }

    this.saveData(data);
    return updatedPlan;
  }

  async deletePlan(planId: string): Promise<void> {
    const data = this.loadData();
    // Delete plan, plan items, and scheduled activities associated with this plan
    // Preserves historical daily logs!
    data.plans = data.plans.filter(p => p.id !== planId);
    data.planItems = data.planItems.filter(pi => pi.plan_id !== planId);
    data.scheduledActivities = data.scheduledActivities.filter(sa => sa.plan_id !== planId);
    this.saveData(data);
  }

  async getScheduledActivitiesForDate(userId: string, date: string): Promise<WorkItem[]> {
    const data = this.loadData();
    const scheduled = data.scheduledActivities.filter(
      sa => sa.user_id === userId && sa.scheduled_date === date
    );
    // Deduplicate by work_item_id
    const itemIds = Array.from(new Set(scheduled.map(sa => sa.work_item_id)));
    return data.workItems.filter(w => itemIds.includes(w.id) && !w.is_archived);
  }

  async getScheduledActivitiesForWeek(userId: string, weekDays: string[]): Promise<Record<string, WorkItem[]>> {
    const result: Record<string, WorkItem[]> = {};
    for (const d of weekDays) {
      result[d] = await this.getScheduledActivitiesForDate(userId, d);
    }
    return result;
  }

  async removeScheduledActivityFromDate(userId: string, date: string, workItemId: string): Promise<void> {
    const data = this.loadData();
    // Removes the scheduled activity strictly for this single date
    data.scheduledActivities = data.scheduledActivities.filter(
      sa => !(sa.user_id === userId && sa.scheduled_date === date && sa.work_item_id === workItemId)
    );
    this.saveData(data);
  }

  async addScheduledActivityToDate(userId: string, date: string, workItemId: string): Promise<void> {
    const data = this.loadData();
    const exists = data.scheduledActivities.some(
      sa => sa.user_id === userId && sa.scheduled_date === date && sa.work_item_id === workItemId
    );
    if (!exists) {
      data.scheduledActivities.push({
        id: 'sa_' + Math.random().toString(36).substring(2, 10),
        user_id: userId,
        plan_id: null,
        work_item_id: workItemId,
        scheduled_date: date,
        created_at: new Date().toISOString()
      });
      this.saveData(data);
    }
  }

  // Legacy weekly plan compatibility methods
  async getWeeklyPlan(userId: string, weekStart: string): Promise<{ plan: any; items: WorkItem[] }> {
    const items = await this.getScheduledActivitiesForDate(userId, weekStart);
    return {
      plan: { id: 'wp_compat', user_id: userId, week_start: weekStart },
      items
    };
  }

  async addWorkItemToWeeklyPlan(userId: string, weekStart: string, workItemId: string): Promise<void> {
    await this.addScheduledActivityToDate(userId, weekStart, workItemId);
  }

  async removeWorkItemFromWeeklyPlan(userId: string, weekStart: string, workItemId: string): Promise<void> {
    await this.removeScheduledActivityFromDate(userId, weekStart, workItemId);
  }

  async getDailyLogsForDate(userId: string, date: string): Promise<DailyLog[]> {
    const data = this.loadData();
    return data.dailyLogs.filter(l => l.user_id === userId && l.log_date === date);
  }

  async getDailyLogsForWeek(userId: string, weekDays: string[]): Promise<DailyLog[]> {
    const data = this.loadData();
    const dateSet = new Set(weekDays);
    return data.dailyLogs.filter(l => l.user_id === userId && dateSet.has(l.log_date));
  }

  async upsertDailyLog(
    userId: string,
    payload: {
      work_item_id: string;
      log_date: string;
      duration_minutes: number;
      status: DailyLog['status'];
      reason?: string | null;
      notes?: string | null;
    }
  ): Promise<DailyLog> {
    const data = this.loadData();
    const now = new Date().toISOString();
    const idx = data.dailyLogs.findIndex(
      l => l.user_id === userId && l.log_date === payload.log_date && l.work_item_id === payload.work_item_id
    );

    if (idx >= 0) {
      const existing = data.dailyLogs[idx];
      const updated: DailyLog = {
        ...existing,
        duration_minutes: payload.duration_minutes,
        status: payload.status,
        reason: payload.reason !== undefined ? payload.reason : existing.reason,
        notes: payload.notes !== undefined ? payload.notes : existing.notes,
        updated_at: now
      };
      data.dailyLogs[idx] = updated;
      this.saveData(data);
      return updated;
    } else {
      const newLog: DailyLog = {
        id: 'dl_' + Math.random().toString(36).substring(2, 10),
        user_id: userId,
        work_item_id: payload.work_item_id,
        log_date: payload.log_date,
        duration_minutes: payload.duration_minutes,
        status: payload.status,
        reason: payload.reason || null,
        notes: payload.notes || null,
        created_at: now,
        updated_at: now
      };
      data.dailyLogs.push(newLog);
      this.saveData(data);
      return newLog;
    }
  }

  async seedDemoData(userId: string, anchorDate?: string): Promise<void> {
    const targetDate = anchorDate || getTodayDateString();
    const items = [
      { name: 'Java Development', description: 'Core backend service & architecture' },
      { name: 'Dance', description: 'Studio evening choreography practice' },
      { name: 'Reading Book', description: 'Reading software engineering classic' },
      { name: 'College Work', description: 'Research papers & lecture summaries' }
    ];

    const data = this.loadData();
    data.workItems = data.workItems.filter(i => i.user_id !== userId);
    data.plans = data.plans.filter(p => p.user_id !== userId);
    data.planItems = [];
    data.scheduledActivities = data.scheduledActivities.filter(sa => sa.user_id !== userId);
    data.dailyLogs = data.dailyLogs.filter(l => l.user_id !== userId);

    const now = new Date().toISOString();
    const createdItems: WorkItem[] = [];

    for (const raw of items) {
      const item: WorkItem = {
        id: 'wi_' + Math.random().toString(36).substring(2, 10),
        user_id: userId,
        name: raw.name,
        description: raw.description,
        is_archived: false,
        created_at: now,
        updated_at: now
      };
      data.workItems.push(item);
      createdItems.push(item);
    }

    // Create a Daily Plan specifically for targetDate (e.g. Nov 13, 2026)
    const planId = 'plan_demo_' + Math.random().toString(36).substring(2, 8);
    const dailyPlan: Plan = {
      id: planId,
      user_id: userId,
      name: `Core Priorities (${targetDate})`,
      plan_type: 'DAILY',
      start_date: targetDate,
      end_date: targetDate,
      created_at: now,
      updated_at: now
    };
    data.plans.push(dailyPlan);

    for (const item of createdItems) {
      data.planItems.push({
        id: 'pi_' + Math.random().toString(36).substring(2, 10),
        plan_id: planId,
        work_item_id: item.id,
        created_at: now
      });

      data.scheduledActivities.push({
        id: 'sa_' + Math.random().toString(36).substring(2, 10),
        user_id: userId,
        plan_id: planId,
        work_item_id: item.id,
        scheduled_date: targetDate,
        created_at: now
      });
    }

    // Seed logs for targetDate matching the prompt 75% scenario (3 of 4 completed)
    const logs = [
      { work_item_id: createdItems[0].id, duration_minutes: 120, status: 'completed' as const, reason: null },
      { work_item_id: createdItems[1].id, duration_minutes: 0, status: 'not_completed' as const, reason: 'Unexpected work' },
      { work_item_id: createdItems[2].id, duration_minutes: 60, status: 'completed' as const, reason: null },
      { work_item_id: createdItems[3].id, duration_minutes: 30, status: 'completed' as const, reason: null }
    ];

    for (const log of logs) {
      data.dailyLogs.push({
        id: 'dl_' + Math.random().toString(36).substring(2, 10),
        user_id: userId,
        work_item_id: log.work_item_id,
        log_date: targetDate,
        duration_minutes: log.duration_minutes,
        status: log.status,
        reason: log.reason,
        notes: null,
        created_at: now,
        updated_at: now
      });
    }

    this.saveData(data);
  }
}

/**
 * Supabase Service Layer
 */
export class SupabaseDaymarkService implements IDaymarkService {
  constructor(private client: SupabaseClient<any>) {}

  isConfigured(): boolean {
    return true;
  }

  async getWorkItems(userId: string): Promise<WorkItem[]> {
    const { data, error } = await this.client
      .from('work_items')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return (data || []) as WorkItem[];
  }

  async createWorkItem(userId: string, name: string, description?: string | null): Promise<WorkItem> {
    const { data, error } = await this.client
      .from('work_items')
      .insert({
        user_id: userId,
        name,
        description: description || null,
        is_archived: false
      })
      .select()
      .single();

    if (error) throw error;
    return data as WorkItem;
  }

  async updateWorkItem(id: string, updates: { name?: string; description?: string | null; is_archived?: boolean }): Promise<WorkItem> {
    const { data, error } = await this.client
      .from('work_items')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data as WorkItem;
  }

  async getPlans(userId: string, filter: PlanFilter = 'all'): Promise<Plan[]> {
    let query = this.client
      .from('plans')
      .select('*, plan_items(*, work_items(*))')
      .eq('user_id', userId)
      .order('start_date', { ascending: false });

    const today = getTodayDateString();
    if (filter === 'daily') {
      query = query.eq('plan_type', 'DAILY');
    } else if (filter === 'date_range') {
      query = query.eq('plan_type', 'DATE_RANGE');
    } else if (filter === 'upcoming') {
      query = query.gte('end_date', today);
    } else if (filter === 'past') {
      query = query.lt('end_date', today);
    }

    const { data, error } = await query;
    if (error) throw error;

    return (data || []).map((p: any) => {
      const items: WorkItem[] = [];
      if (Array.isArray(p.plan_items)) {
        for (const pi of p.plan_items) {
          if (pi.work_items) {
            items.push(pi.work_items);
          }
        }
      }
      return {
        id: p.id,
        user_id: p.user_id,
        name: p.name,
        plan_type: p.plan_type,
        start_date: p.start_date,
        end_date: p.end_date,
        created_at: p.created_at,
        updated_at: p.updated_at,
        items,
        item_count: items.length
      } as Plan;
    });
  }

  async getPlanById(planId: string): Promise<Plan | null> {
    const { data, error } = await this.client
      .from('plans')
      .select('*, plan_items(*, work_items(*))')
      .eq('id', planId)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    const items: WorkItem[] = [];
    if (Array.isArray(data.plan_items)) {
      for (const pi of data.plan_items) {
        if (pi.work_items) items.push(pi.work_items);
      }
    }

    return {
      id: data.id,
      user_id: data.user_id,
      name: data.name,
      plan_type: data.plan_type,
      start_date: data.start_date,
      end_date: data.end_date,
      created_at: data.created_at,
      updated_at: data.updated_at,
      items,
      item_count: items.length
    } as Plan;
  }

  async createPlan(userId: string, payload: {
    name?: string | null;
    plan_type: 'DAILY' | 'DATE_RANGE';
    start_date: string;
    end_date?: string;
    work_item_ids: string[];
  }): Promise<Plan> {
    const effectiveEndDate = payload.plan_type === 'DAILY' ? payload.start_date : (payload.end_date || payload.start_date);

    const { data: plan, error: planError } = await this.client
      .from('plans')
      .insert({
        user_id: userId,
        name: payload.name || null,
        plan_type: payload.plan_type,
        start_date: payload.start_date,
        end_date: effectiveEndDate
      })
      .select()
      .single();

    if (planError) throw planError;

    // Add plan items
    if (payload.work_item_ids.length > 0) {
      const planItemsToInsert = payload.work_item_ids.map(wid => ({
        plan_id: plan.id,
        work_item_id: wid
      }));
      await this.client.from('plan_items').insert(planItemsToInsert);

      // Generate scheduled activities across date range
      const dates = getDateRange(payload.start_date, effectiveEndDate);
      const scheduledToInsert: any[] = [];
      for (const date of dates) {
        for (const wid of payload.work_item_ids) {
          scheduledToInsert.push({
            user_id: userId,
            plan_id: plan.id,
            work_item_id: wid,
            scheduled_date: date
          });
        }
      }
      if (scheduledToInsert.length > 0) {
        await this.client
          .from('scheduled_activities')
          .upsert(scheduledToInsert, { onConflict: 'user_id,scheduled_date,work_item_id' });
      }
    }

    return plan as Plan;
  }

  async updatePlan(planId: string, updates: {
    name?: string | null;
    start_date?: string;
    end_date?: string;
    work_item_ids?: string[];
  }): Promise<Plan> {
    const { data: existing, error: fetchErr } = await this.client
      .from('plans')
      .select('*')
      .eq('id', planId)
      .single();

    if (fetchErr) throw fetchErr;

    const start_date = updates.start_date || existing.start_date;
    const end_date = existing.plan_type === 'DAILY' ? start_date : (updates.end_date || existing.end_date);

    const { data: updated, error: updateErr } = await this.client
      .from('plans')
      .update({
        name: updates.name !== undefined ? updates.name : existing.name,
        start_date,
        end_date
      })
      .eq('id', planId)
      .select()
      .single();

    if (updateErr) throw updateErr;

    if (updates.work_item_ids) {
      // Clear old items & scheduled activities for this plan
      await this.client.from('plan_items').delete().eq('plan_id', planId);
      await this.client.from('scheduled_activities').delete().eq('plan_id', planId);

      // Insert new plan items
      const itemsToInsert = updates.work_item_ids.map(wid => ({
        plan_id: planId,
        work_item_id: wid
      }));
      await this.client.from('plan_items').insert(itemsToInsert);

      // Insert new scheduled activities
      const dates = getDateRange(start_date, end_date);
      const scheduledToInsert: any[] = [];
      for (const date of dates) {
        for (const wid of updates.work_item_ids) {
          scheduledToInsert.push({
            user_id: existing.user_id,
            plan_id: planId,
            work_item_id: wid,
            scheduled_date: date
          });
        }
      }
      if (scheduledToInsert.length > 0) {
        await this.client
          .from('scheduled_activities')
          .upsert(scheduledToInsert, { onConflict: 'user_id,scheduled_date,work_item_id' });
      }
    }

    return updated as Plan;
  }

  async deletePlan(planId: string): Promise<void> {
    // Cascades delete to plan_items and scheduled_activities via foreign key
    const { error } = await this.client.from('plans').delete().eq('id', planId);
    if (error) throw error;
  }

  async getScheduledActivitiesForDate(userId: string, date: string): Promise<WorkItem[]> {
    const { data, error } = await this.client
      .from('scheduled_activities')
      .select('work_item_id, work_items(*)')
      .eq('user_id', userId)
      .eq('scheduled_date', date);

    if (error) throw error;

    const items: WorkItem[] = [];
    const seenIds = new Set<string>();

    for (const row of (data || []) as any[]) {
      if (row.work_items && !row.work_items.is_archived && !seenIds.has(row.work_items.id)) {
        seenIds.add(row.work_items.id);
        items.push(row.work_items);
      }
    }

    return items;
  }

  async getScheduledActivitiesForWeek(userId: string, weekDays: string[]): Promise<Record<string, WorkItem[]>> {
    const { data, error } = await this.client
      .from('scheduled_activities')
      .select('scheduled_date, work_item_id, work_items(*)')
      .eq('user_id', userId)
      .in('scheduled_date', weekDays);

    if (error) throw error;

    const result: Record<string, WorkItem[]> = {};
    for (const d of weekDays) {
      result[d] = [];
    }

    const seenPerDate = new Map<string, Set<string>>();

    for (const row of (data || []) as any[]) {
      const d = row.scheduled_date;
      if (!result[d]) result[d] = [];
      if (!seenPerDate.has(d)) seenPerDate.set(d, new Set());

      if (row.work_items && !row.work_items.is_archived && !seenPerDate.get(d)!.has(row.work_items.id)) {
        seenPerDate.get(d)!.add(row.work_items.id);
        result[d].push(row.work_items);
      }
    }

    return result;
  }

  async removeScheduledActivityFromDate(userId: string, date: string, workItemId: string): Promise<void> {
    const { error } = await this.client
      .from('scheduled_activities')
      .delete()
      .eq('user_id', userId)
      .eq('scheduled_date', date)
      .eq('work_item_id', workItemId);

    if (error) throw error;
  }

  async addScheduledActivityToDate(userId: string, date: string, workItemId: string): Promise<void> {
    const { error } = await this.client
      .from('scheduled_activities')
      .upsert({
        user_id: userId,
        scheduled_date: date,
        work_item_id: workItemId
      }, { onConflict: 'user_id,scheduled_date,work_item_id' });

    if (error) throw error;
  }

  // Legacy weekly plan compatibility
  async getWeeklyPlan(userId: string, weekStart: string): Promise<{ plan: any; items: WorkItem[] }> {
    const items = await this.getScheduledActivitiesForDate(userId, weekStart);
    return { plan: { id: 'compat', user_id: userId, week_start: weekStart }, items };
  }

  async addWorkItemToWeeklyPlan(userId: string, weekStart: string, workItemId: string): Promise<void> {
    await this.addScheduledActivityToDate(userId, weekStart, workItemId);
  }

  async removeWorkItemFromWeeklyPlan(userId: string, weekStart: string, workItemId: string): Promise<void> {
    await this.removeScheduledActivityFromDate(userId, weekStart, workItemId);
  }

  async getDailyLogsForDate(userId: string, date: string): Promise<DailyLog[]> {
    const { data, error } = await this.client
      .from('daily_logs')
      .select('*')
      .eq('user_id', userId)
      .eq('log_date', date);

    if (error) throw error;
    return (data || []) as DailyLog[];
  }

  async getDailyLogsForWeek(userId: string, weekDays: string[]): Promise<DailyLog[]> {
    const { data, error } = await this.client
      .from('daily_logs')
      .select('*')
      .eq('user_id', userId)
      .in('log_date', weekDays);

    if (error) throw error;
    return (data || []) as DailyLog[];
  }

  async upsertDailyLog(
    userId: string,
    data: {
      work_item_id: string;
      log_date: string;
      duration_minutes: number;
      status: DailyLog['status'];
      reason?: string | null;
      notes?: string | null;
    }
  ): Promise<DailyLog> {
    const { data: result, error } = await this.client
      .from('daily_logs')
      .upsert(
        {
          user_id: userId,
          work_item_id: data.work_item_id,
          log_date: data.log_date,
          duration_minutes: data.duration_minutes,
          status: data.status,
          reason: data.reason || null,
          notes: data.notes || null
        },
        { onConflict: 'user_id,log_date,work_item_id' }
      )
      .select()
      .single();

    if (error) throw error;
    return result as DailyLog;
  }

  async seedDemoData(userId: string, anchorDate?: string): Promise<void> {
    const targetDate = anchorDate || getTodayDateString();
    const names = [
      { name: 'Java Development', desc: 'Core architecture and test suite' },
      { name: 'Dance', desc: 'Choreography practice' },
      { name: 'Reading Book', desc: 'Software engineering classic' },
      { name: 'College Work', desc: 'Assignments and study' }
    ];

    const items: WorkItem[] = [];
    for (const item of names) {
      const created = await this.createWorkItem(userId, item.name, item.desc);
      items.push(created);
    }

    await this.createPlan(userId, {
      name: `Core Priorities (${targetDate})`,
      plan_type: 'DAILY',
      start_date: targetDate,
      work_item_ids: items.map(i => i.id)
    });

    // Seed Monday log matching prompt scenario (75%)
    await this.upsertDailyLog(userId, {
      work_item_id: items[0].id,
      log_date: targetDate,
      duration_minutes: 120,
      status: 'completed',
      reason: null
    });
    await this.upsertDailyLog(userId, {
      work_item_id: items[1].id,
      log_date: targetDate,
      duration_minutes: 0,
      status: 'not_completed',
      reason: 'Unexpected work'
    });
    await this.upsertDailyLog(userId, {
      work_item_id: items[2].id,
      log_date: targetDate,
      duration_minutes: 60,
      status: 'completed',
      reason: null
    });
    await this.upsertDailyLog(userId, {
      work_item_id: items[3].id,
      log_date: targetDate,
      duration_minutes: 30,
      status: 'completed',
      reason: null
    });
  }
}

/**
 * Factory to return the appropriate service (live Supabase or fallback Local service)
 */
export function createDaymarkService(client?: SupabaseClient<any> | null): IDaymarkService {
  if (client) {
    return new SupabaseDaymarkService(client);
  }
  return new LocalDaymarkService();
}
