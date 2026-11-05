import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Database } from './database.types';
import { WorkItem, WeeklyPlan, WeeklyPlanItem, DailyLog } from '@daymark/shared';

declare const process: any;

export interface DaymarkClientConfig {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
}

let activeSupabaseClient: SupabaseClient<Database> | null = null;

export function getSupabaseClient(config?: DaymarkClientConfig): SupabaseClient<Database> | null {
  const envObj = typeof process !== 'undefined' && process.env ? process.env : {};
  const url = config?.supabaseUrl || envObj.VITE_SUPABASE_URL || envObj.EXPO_PUBLIC_SUPABASE_URL || '';
  const key = config?.supabaseAnonKey || envObj.VITE_SUPABASE_ANON_KEY || envObj.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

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
  getWorkItems(userId: string): Promise<WorkItem[]>;
  createWorkItem(userId: string, name: string, description?: string | null): Promise<WorkItem>;
  updateWorkItem(id: string, updates: { name?: string; description?: string | null; is_archived?: boolean }): Promise<WorkItem>;
  getWeeklyPlan(userId: string, weekStart: string): Promise<{ plan: WeeklyPlan; items: WorkItem[] }>;
  addWorkItemToWeeklyPlan(userId: string, weekStart: string, workItemId: string): Promise<void>;
  removeWorkItemFromWeeklyPlan(userId: string, weekStart: string, workItemId: string): Promise<void>;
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
  seedDemoData(userId: string, weekStart: string): Promise<void>;
}

/**
 * Local Storage / In-memory Mock Service for seamless offline fallback
 */
export class LocalDaymarkService implements IDaymarkService {
  private storageKey = 'daymark_local_db_v1';

  private loadData(): {
    workItems: WorkItem[];
    weeklyPlans: WeeklyPlan[];
    weeklyPlanItems: WeeklyPlanItem[];
    dailyLogs: DailyLog[];
  } {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(this.storageKey);
        if (raw) return JSON.parse(raw);
      } catch (e) {
        console.error('Failed to load local daymark data', e);
      }
    }
    return { workItems: [], weeklyPlans: [], weeklyPlanItems: [], dailyLogs: [] };
  }

  private saveData(data: {
    workItems: WorkItem[];
    weeklyPlans: WeeklyPlan[];
    weeklyPlanItems: WeeklyPlanItem[];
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
    return false; // Indicating local fallback mode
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

  async getWeeklyPlan(userId: string, weekStart: string): Promise<{ plan: WeeklyPlan; items: WorkItem[] }> {
    const data = this.loadData();
    let plan = data.weeklyPlans.find(p => p.user_id === userId && p.week_start === weekStart);
    if (!plan) {
      const now = new Date().toISOString();
      plan = {
        id: 'wp_' + Math.random().toString(36).substring(2, 10),
        user_id: userId,
        week_start: weekStart,
        created_at: now,
        updated_at: now
      };
      data.weeklyPlans.push(plan);
      this.saveData(data);
    }

    const planItems = data.weeklyPlanItems.filter(pi => pi.weekly_plan_id === plan!.id);
    const itemIds = new Set(planItems.map(pi => pi.work_item_id));
    const items = data.workItems.filter(wi => itemIds.has(wi.id) && !wi.is_archived);

    return { plan, items };
  }

  async addWorkItemToWeeklyPlan(userId: string, weekStart: string, workItemId: string): Promise<void> {
    const data = this.loadData();
    const { plan } = await this.getWeeklyPlan(userId, weekStart);
    const existing = data.weeklyPlanItems.find(pi => pi.weekly_plan_id === plan.id && pi.work_item_id === workItemId);
    if (!existing) {
      data.weeklyPlanItems.push({
        id: 'wpi_' + Math.random().toString(36).substring(2, 10),
        weekly_plan_id: plan.id,
        work_item_id: workItemId,
        created_at: new Date().toISOString()
      });
      this.saveData(data);
    }
  }

  async removeWorkItemFromWeeklyPlan(userId: string, weekStart: string, workItemId: string): Promise<void> {
    const data = this.loadData();
    const plan = data.weeklyPlans.find(p => p.user_id === userId && p.week_start === weekStart);
    if (plan) {
      data.weeklyPlanItems = data.weeklyPlanItems.filter(
        pi => !(pi.weekly_plan_id === plan.id && pi.work_item_id === workItemId)
      );
      this.saveData(data);
    }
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

  async seedDemoData(userId: string, weekStart: string): Promise<void> {
    const items = [
      { name: 'Java Development', description: 'Core backend service & architecture' },
      { name: 'Dance', description: 'Studio evening choreography practice' },
      { name: 'Reading Book', description: 'Reading software engineering classic' },
      { name: 'College Work', description: 'Research papers & lecture summaries' }
    ];

    const data = this.loadData();
    // Clear user data
    data.workItems = data.workItems.filter(i => i.user_id !== userId);
    data.weeklyPlans = data.weeklyPlans.filter(p => p.user_id !== userId);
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

    const plan: WeeklyPlan = {
      id: 'wp_' + Math.random().toString(36).substring(2, 10),
      user_id: userId,
      week_start: weekStart,
      created_at: now,
      updated_at: now
    };
    data.weeklyPlans.push(plan);

    for (const item of createdItems) {
      data.weeklyPlanItems.push({
        id: 'wpi_' + Math.random().toString(36).substring(2, 10),
        weekly_plan_id: plan.id,
        work_item_id: item.id,
        created_at: now
      });
    }

    // Seed Monday records matching prompt scenario (75%)
    const mondayLogs = [
      { work_item_id: createdItems[0].id, duration_minutes: 120, status: 'completed' as const, reason: null },
      { work_item_id: createdItems[1].id, duration_minutes: 0, status: 'not_completed' as const, reason: 'Unexpected work' },
      { work_item_id: createdItems[2].id, duration_minutes: 60, status: 'completed' as const, reason: null },
      { work_item_id: createdItems[3].id, duration_minutes: 30, status: 'completed' as const, reason: null }
    ];

    for (const log of mondayLogs) {
      data.dailyLogs.push({
        id: 'dl_' + Math.random().toString(36).substring(2, 10),
        user_id: userId,
        work_item_id: log.work_item_id,
        log_date: weekStart,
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

  async getWeeklyPlan(userId: string, weekStart: string): Promise<{ plan: WeeklyPlan; items: WorkItem[] }> {
    let { data: plan, error: planError } = await this.client
      .from('weekly_plans')
      .select('*')
      .eq('user_id', userId)
      .eq('week_start', weekStart)
      .maybeSingle();

    if (planError) throw planError;

    if (!plan) {
      const { data: newPlan, error: createError } = await this.client
        .from('weekly_plans')
        .insert({
          user_id: userId,
          week_start: weekStart
        })
        .select()
        .single();

      if (createError) throw createError;
      plan = newPlan;
    }

    const { data: planItems, error: itemsError } = await this.client
      .from('weekly_plan_items')
      .select('*, work_items(*)')
      .eq('weekly_plan_id', plan.id);

    if (itemsError) throw itemsError;

    const items: WorkItem[] = [];
    if (planItems) {
      for (const pi of planItems as any[]) {
        if (pi.work_items && !pi.work_items.is_archived) {
          items.push(pi.work_items);
        }
      }
    }

    return { plan: plan as WeeklyPlan, items };
  }

  async addWorkItemToWeeklyPlan(userId: string, weekStart: string, workItemId: string): Promise<void> {
    const { plan } = await this.getWeeklyPlan(userId, weekStart);
    const { error } = await this.client
      .from('weekly_plan_items')
      .insert({
        weekly_plan_id: plan.id,
        work_item_id: workItemId
      });

    if (error && !error.message.includes('duplicate key')) {
      throw error;
    }
  }

  async removeWorkItemFromWeeklyPlan(userId: string, weekStart: string, workItemId: string): Promise<void> {
    const { plan } = await this.getWeeklyPlan(userId, weekStart);
    const { error } = await this.client
      .from('weekly_plan_items')
      .delete()
      .eq('weekly_plan_id', plan.id)
      .eq('work_item_id', workItemId);

    if (error) throw error;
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

  async seedDemoData(userId: string, weekStart: string): Promise<void> {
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
      await this.addWorkItemToWeeklyPlan(userId, weekStart, created.id);
    }

    // Seed Monday log matching prompt scenario (75%)
    await this.upsertDailyLog(userId, {
      work_item_id: items[0].id,
      log_date: weekStart,
      duration_minutes: 120,
      status: 'completed',
      reason: null
    });
    await this.upsertDailyLog(userId, {
      work_item_id: items[1].id,
      log_date: weekStart,
      duration_minutes: 0,
      status: 'not_completed',
      reason: 'Unexpected work'
    });
    await this.upsertDailyLog(userId, {
      work_item_id: items[2].id,
      log_date: weekStart,
      duration_minutes: 60,
      status: 'completed',
      reason: null
    });
    await this.upsertDailyLog(userId, {
      work_item_id: items[3].id,
      log_date: weekStart,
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
