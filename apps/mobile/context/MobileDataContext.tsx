import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  WorkItem,
  Plan,
  PlanFilter,
  DailyLog,
  DailyCompletionMetrics,
  PreviousDayComparison,
  WeeklyPerformanceMetrics,
  calculateDailyMetrics,
  calculatePreviousDayComparison,
  calculateWeeklyPerformance,
  getTodayDateString,
  getMondayOfWeek,
  getWeekDays,
  getPreviousDay,
  offsetWeek,
  getDateRange
} from '@daymark/shared';
import { getSupabaseClient, SupabaseDaymarkService, IDaymarkService } from '@daymark/database';
import { useMobileAuth } from './MobileAuthContext';

/**
 * Mobile-optimized local service using React Native AsyncStorage
 */
class MobileAsyncDaymarkService implements IDaymarkService {
  private storageKey = 'daymark_mobile_async_db_v2';
  private legacyKey = 'daymark_mobile_async_db_v1';

  private async load(): Promise<{
    workItems: WorkItem[];
    plans: Plan[];
    planItems: any[];
    scheduledActivities: any[];
    dailyLogs: DailyLog[];
  }> {
    try {
      const raw = await AsyncStorage.getItem(this.storageKey);
      if (raw) return JSON.parse(raw);

      // Check legacy data
      const legacyRaw = await AsyncStorage.getItem(this.legacyKey);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw);
        const migrated = this.migrateLegacy(legacy);
        await this.save(migrated);
        return migrated;
      }
    } catch (e) {
      console.error('AsyncStorage load failed', e);
    }
    return {
      workItems: [],
      plans: [],
      planItems: [],
      scheduledActivities: [],
      dailyLogs: []
    };
  }

  private migrateLegacy(legacy: any) {
    const workItems: WorkItem[] = legacy.workItems || [];
    const dailyLogs: DailyLog[] = legacy.dailyLogs || [];
    const plans: Plan[] = [];
    const planItems: any[] = [];
    const scheduledActivities: any[] = [];
    const now = new Date().toISOString();

    if (Array.isArray(legacy.weeklyPlans)) {
      for (const wp of legacy.weeklyPlans) {
        const planId = 'mplan_' + Math.random().toString(36).substring(2, 9);
        const start = wp.week_start;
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
            id: 'mpi_' + Math.random().toString(36).substring(2, 9),
            plan_id: planId,
            work_item_id: wpi.work_item_id,
            created_at: now
          });

          for (const d of dates) {
            scheduledActivities.push({
              id: 'msa_' + Math.random().toString(36).substring(2, 9),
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

  private async save(data: any): Promise<void> {
    try {
      await AsyncStorage.setItem(this.storageKey, JSON.stringify(data));
    } catch (e) {
      console.error('AsyncStorage save failed', e);
    }
  }

  isConfigured(): boolean {
    return false;
  }

  async getWorkItems(userId: string): Promise<WorkItem[]> {
    const data = await this.load();
    return data.workItems.filter((i) => i.user_id === userId);
  }

  async createWorkItem(userId: string, name: string, description?: string | null): Promise<WorkItem> {
    const data = await this.load();
    const now = new Date().toISOString();
    const item: WorkItem = {
      id: 'mwi_' + Math.random().toString(36).substring(2, 9),
      user_id: userId,
      name,
      description: description || null,
      is_archived: false,
      created_at: now,
      updated_at: now
    };
    data.workItems.push(item);
    await this.save(data);
    return item;
  }

  async updateWorkItem(id: string, updates: { name?: string; description?: string | null; is_archived?: boolean }): Promise<WorkItem> {
    const data = await this.load();
    const idx = data.workItems.findIndex((w) => w.id === id);
    if (idx === -1) throw new Error('Work item not found');
    const updated = { ...data.workItems[idx], ...updates, updated_at: new Date().toISOString() };
    data.workItems[idx] = updated;
    await this.save(data);
    return updated;
  }

  async getPlans(userId: string, filter: PlanFilter = 'all'): Promise<Plan[]> {
    const data = await this.load();
    const today = getTodayDateString();
    let plans = data.plans.filter((p) => p.user_id === userId);

    if (filter === 'daily') plans = plans.filter((p) => p.plan_type === 'DAILY');
    else if (filter === 'date_range') plans = plans.filter((p) => p.plan_type === 'DATE_RANGE');
    else if (filter === 'upcoming') plans = plans.filter((p) => p.end_date >= today);
    else if (filter === 'past') plans = plans.filter((p) => p.end_date < today);

    return plans.map((p) => {
      const pItems = data.planItems.filter((pi) => pi.plan_id === p.id);
      const itemIds = new Set(pItems.map((pi) => pi.work_item_id));
      const items = data.workItems.filter((w) => itemIds.has(w.id));
      return {
        ...p,
        items,
        item_count: items.length
      };
    }).sort((a, b) => b.start_date.localeCompare(a.start_date));
  }

  async getPlanById(planId: string): Promise<Plan | null> {
    const data = await this.load();
    const plan = data.plans.find((p) => p.id === planId);
    if (!plan) return null;
    const pItems = data.planItems.filter((pi) => pi.plan_id === plan.id);
    const itemIds = new Set(pItems.map((pi) => pi.work_item_id));
    const items = data.workItems.filter((w) => itemIds.has(w.id));
    return { ...plan, items, item_count: items.length };
  }

  async createPlan(userId: string, payload: {
    name?: string | null;
    plan_type: 'DAILY' | 'DATE_RANGE';
    start_date: string;
    end_date?: string;
    work_item_ids: string[];
  }): Promise<Plan> {
    const data = await this.load();
    const now = new Date().toISOString();
    const effectiveEndDate = payload.plan_type === 'DAILY' ? payload.start_date : (payload.end_date || payload.start_date);

    const planId = 'mplan_' + Math.random().toString(36).substring(2, 9);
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

    for (const wid of payload.work_item_ids) {
      data.planItems.push({
        id: 'mpi_' + Math.random().toString(36).substring(2, 9),
        plan_id: planId,
        work_item_id: wid,
        created_at: now
      });
    }

    const dates = getDateRange(payload.start_date, effectiveEndDate);
    for (const d of dates) {
      for (const wid of payload.work_item_ids) {
        const exists = data.scheduledActivities.some(
          (sa) => sa.user_id === userId && sa.scheduled_date === d && sa.work_item_id === wid
        );
        if (!exists) {
          data.scheduledActivities.push({
            id: 'msa_' + Math.random().toString(36).substring(2, 9),
            user_id: userId,
            plan_id: planId,
            work_item_id: wid,
            scheduled_date: d,
            created_at: now
          });
        }
      }
    }

    await this.save(data);
    return newPlan;
  }

  async updatePlan(planId: string, updates: {
    name?: string | null;
    start_date?: string;
    end_date?: string;
    work_item_ids?: string[];
  }): Promise<Plan> {
    const data = await this.load();
    const idx = data.plans.findIndex((p) => p.id === planId);
    if (idx === -1) throw new Error('Plan not found');
    const existing = data.plans[idx];
    const now = new Date().toISOString();

    const start_date = updates.start_date || existing.start_date;
    const end_date = existing.plan_type === 'DAILY' ? start_date : (updates.end_date || existing.end_date);

    const updated: Plan = {
      ...existing,
      name: updates.name !== undefined ? updates.name : existing.name,
      start_date,
      end_date,
      updated_at: now
    };
    data.plans[idx] = updated;

    if (updates.work_item_ids) {
      data.planItems = data.planItems.filter((pi) => pi.plan_id !== planId);
      data.scheduledActivities = data.scheduledActivities.filter((sa) => sa.plan_id !== planId);

      for (const wid of updates.work_item_ids) {
        data.planItems.push({
          id: 'mpi_' + Math.random().toString(36).substring(2, 9),
          plan_id: planId,
          work_item_id: wid,
          created_at: now
        });
      }

      const dates = getDateRange(start_date, end_date);
      for (const d of dates) {
        for (const wid of updates.work_item_ids) {
          const exists = data.scheduledActivities.some(
            (sa) => sa.user_id === existing.user_id && sa.scheduled_date === d && sa.work_item_id === wid
          );
          if (!exists) {
            data.scheduledActivities.push({
              id: 'msa_' + Math.random().toString(36).substring(2, 9),
              user_id: existing.user_id,
              plan_id: planId,
              work_item_id: wid,
              scheduled_date: d,
              created_at: now
            });
          }
        }
      }
    }

    await this.save(data);
    return updated;
  }

  async deletePlan(planId: string): Promise<void> {
    const data = await this.load();
    data.plans = data.plans.filter((p) => p.id !== planId);
    data.planItems = data.planItems.filter((pi) => pi.plan_id !== planId);
    data.scheduledActivities = data.scheduledActivities.filter((sa) => sa.plan_id !== planId);
    await this.save(data);
  }

  async getScheduledActivitiesForDate(userId: string, date: string): Promise<WorkItem[]> {
    const data = await this.load();
    const scheduled = data.scheduledActivities.filter(
      (sa) => sa.user_id === userId && sa.scheduled_date === date
    );
    const itemIds = Array.from(new Set(scheduled.map((sa) => sa.work_item_id)));
    return data.workItems.filter((w) => itemIds.includes(w.id) && !w.is_archived);
  }

  async getScheduledActivitiesForWeek(userId: string, weekDays: string[]): Promise<Record<string, WorkItem[]>> {
    const result: Record<string, WorkItem[]> = {};
    for (const d of weekDays) {
      result[d] = await this.getScheduledActivitiesForDate(userId, d);
    }
    return result;
  }

  async removeScheduledActivityFromDate(userId: string, date: string, workItemId: string): Promise<void> {
    const data = await this.load();
    data.scheduledActivities = data.scheduledActivities.filter(
      (sa) => !(sa.user_id === userId && sa.scheduled_date === date && sa.work_item_id === workItemId)
    );
    await this.save(data);
  }

  async addScheduledActivityToDate(userId: string, date: string, workItemId: string): Promise<void> {
    const data = await this.load();
    const exists = data.scheduledActivities.some(
      (sa) => sa.user_id === userId && sa.scheduled_date === date && sa.work_item_id === workItemId
    );
    if (!exists) {
      data.scheduledActivities.push({
        id: 'msa_' + Math.random().toString(36).substring(2, 9),
        user_id: userId,
        plan_id: null,
        work_item_id: workItemId,
        scheduled_date: date,
        created_at: new Date().toISOString()
      });
      await this.save(data);
    }
  }

  // Compatibility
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
    const data = await this.load();
    return data.dailyLogs.filter((l) => l.user_id === userId && l.log_date === date);
  }

  async getDailyLogsForWeek(userId: string, weekDays: string[]): Promise<DailyLog[]> {
    const data = await this.load();
    const set = new Set(weekDays);
    return data.dailyLogs.filter((l) => l.user_id === userId && set.has(l.log_date));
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
    const data = await this.load();
    const now = new Date().toISOString();
    const idx = data.dailyLogs.findIndex(
      (l) => l.user_id === userId && l.log_date === payload.log_date && l.work_item_id === payload.work_item_id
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
      await this.save(data);
      return updated;
    } else {
      const newLog: DailyLog = {
        id: 'mdl_' + Math.random().toString(36).substring(2, 9),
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
      await this.save(data);
      return newLog;
    }
  }

  async seedDemoData(userId: string, anchorDate?: string): Promise<void> {
    const targetDate = anchorDate || getTodayDateString();
    const names = [
      { name: 'Java Development', desc: 'Core architecture and test suite' },
      { name: 'Dance', desc: 'Choreography practice' },
      { name: 'Reading Book', desc: 'Software engineering classic' },
      { name: 'College Work', desc: 'Assignments and study' }
    ];

    const data = await this.load();
    data.workItems = data.workItems.filter((w) => w.user_id !== userId);
    data.plans = data.plans.filter((p) => p.user_id !== userId);
    data.planItems = [];
    data.scheduledActivities = data.scheduledActivities.filter((sa) => sa.user_id !== userId);
    data.dailyLogs = data.dailyLogs.filter((l) => l.user_id !== userId);

    const now = new Date().toISOString();
    const createdItems: WorkItem[] = [];

    for (const raw of names) {
      const item: WorkItem = {
        id: 'mwi_' + Math.random().toString(36).substring(2, 9),
        user_id: userId,
        name: raw.name,
        description: raw.desc,
        is_archived: false,
        created_at: now,
        updated_at: now
      };
      data.workItems.push(item);
      createdItems.push(item);
    }

    const planId = 'mplan_' + Math.random().toString(36).substring(2, 9);
    const plan: Plan = {
      id: planId,
      user_id: userId,
      name: `Core Priorities (${targetDate})`,
      plan_type: 'DAILY',
      start_date: targetDate,
      end_date: targetDate,
      created_at: now,
      updated_at: now
    };
    data.plans.push(plan);

    for (const item of createdItems) {
      data.planItems.push({
        id: 'mpi_' + Math.random().toString(36).substring(2, 9),
        plan_id: planId,
        work_item_id: item.id,
        created_at: now
      });

      data.scheduledActivities.push({
        id: 'msa_' + Math.random().toString(36).substring(2, 9),
        user_id: userId,
        plan_id: planId,
        work_item_id: item.id,
        scheduled_date: targetDate,
        created_at: now
      });
    }

    // Monday 75% log matching prompt scenario
    data.dailyLogs.push(
      { id: 'mdl_1', user_id: userId, work_item_id: createdItems[0].id, log_date: targetDate, duration_minutes: 120, status: 'completed', reason: null, notes: null, created_at: now, updated_at: now },
      { id: 'mdl_2', user_id: userId, work_item_id: createdItems[1].id, log_date: targetDate, duration_minutes: 0, status: 'not_completed', reason: 'Unexpected work', notes: null, created_at: now, updated_at: now },
      { id: 'mdl_3', user_id: userId, work_item_id: createdItems[2].id, log_date: targetDate, duration_minutes: 60, status: 'completed', reason: null, notes: null, created_at: now, updated_at: now },
      { id: 'mdl_4', user_id: userId, work_item_id: createdItems[3].id, log_date: targetDate, duration_minutes: 30, status: 'completed', reason: null, notes: null, created_at: now, updated_at: now }
    );

    await this.save(data);
  }
}

interface MobileDataContextType {
  service: IDaymarkService;
  selectedDate: string;
  selectedWeekStart: string;
  weekDays: string[];
  workItems: WorkItem[];
  plans: Plan[];
  planFilter: PlanFilter;
  scheduledForSelectedDate: WorkItem[];
  scheduledForWeek: Record<string, WorkItem[]>;
  dailyLogs: DailyLog[];
  loading: boolean;
  isSaving: boolean;
  selectedDayMetrics: DailyCompletionMetrics;
  previousDayComparison: PreviousDayComparison;
  weeklyPerformance: WeeklyPerformanceMetrics;

  setSelectedDate: (date: string) => void;
  setPlanFilter: (filter: PlanFilter) => void;
  navigateToToday: () => void;
  navigateToPreviousWeek: () => void;
  navigateToNextWeek: () => void;
  logWork: (
    workItemId: string,
    durationMinutes: number,
    status: DailyLog['status'],
    reason?: string | null,
    notes?: string | null
  ) => Promise<void>;
  createWorkItem: (name: string, description?: string | null) => Promise<WorkItem>;
  updateWorkItem: (id: string, updates: { name?: string; description?: string | null; is_archived?: boolean }) => Promise<void>;
  createPlan: (data: {
    name?: string | null;
    plan_type: 'DAILY' | 'DATE_RANGE';
    start_date: string;
    end_date?: string;
    work_item_ids: string[];
  }) => Promise<Plan>;
  updatePlan: (planId: string, updates: {
    name?: string | null;
    start_date?: string;
    end_date?: string;
    work_item_ids?: string[];
  }) => Promise<Plan>;
  deletePlan: (planId: string) => Promise<void>;
  removeActivityFromDate: (date: string, workItemId: string) => Promise<void>;
  addActivityToDate: (date: string, workItemId: string) => Promise<void>;
  seedDemoScenario: () => Promise<void>;
  refresh: () => Promise<void>;
}

const MobileDataContext = createContext<MobileDataContextType | undefined>(undefined);

export const MobileDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useMobileAuth();
  const supabase = getSupabaseClient();
  const service = useMemo<IDaymarkService>(() => {
    if (supabase) return new SupabaseDaymarkService(supabase);
    return new MobileAsyncDaymarkService();
  }, [supabase]);

  const [selectedDate, setSelectedDateState] = useState<string>(() => getTodayDateString());
  const [selectedWeekStart, setSelectedWeekStart] = useState<string>(() => getMondayOfWeek(getTodayDateString()));
  const [planFilter, setPlanFilter] = useState<PlanFilter>('all');

  const [workItems, setWorkItems] = useState<WorkItem[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [scheduledForSelectedDate, setScheduledForSelectedDate] = useState<WorkItem[]>([]);
  const [scheduledForWeek, setScheduledForWeek] = useState<Record<string, WorkItem[]>>({});
  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const weekDays = useMemo(() => getWeekDays(selectedWeekStart), [selectedWeekStart]);

  const setSelectedDate = useCallback((date: string) => {
    setSelectedDateState(date);
    const newStart = getMondayOfWeek(date);
    if (newStart !== selectedWeekStart) {
      setSelectedWeekStart(newStart);
    }
  }, [selectedWeekStart]);

  const navigateToToday = useCallback(() => {
    const today = getTodayDateString();
    setSelectedDate(today);
  }, [setSelectedDate]);

  const navigateToPreviousWeek = useCallback(() => {
    const newStart = offsetWeek(selectedWeekStart, -1);
    setSelectedWeekStart(newStart);
    const dayIdx = weekDays.indexOf(selectedDate);
    const newDays = getWeekDays(newStart);
    setSelectedDateState(newDays[dayIdx >= 0 ? dayIdx : 0]);
  }, [selectedWeekStart, selectedDate, weekDays]);

  const navigateToNextWeek = useCallback(() => {
    const newStart = offsetWeek(selectedWeekStart, 1);
    setSelectedWeekStart(newStart);
    const dayIdx = weekDays.indexOf(selectedDate);
    const newDays = getWeekDays(newStart);
    setSelectedDateState(newDays[dayIdx >= 0 ? dayIdx : 0]);
  }, [selectedWeekStart, selectedDate, weekDays]);

  const loadData = useCallback(async () => {
    if (!user) {
      setWorkItems([]);
      setPlans([]);
      setScheduledForSelectedDate([]);
      setScheduledForWeek({});
      setDailyLogs([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const items = await service.getWorkItems(user.id);
      setWorkItems(items);

      const allPlans = await service.getPlans(user.id);
      setPlans(allPlans);

      const dateItems = await service.getScheduledActivitiesForDate(user.id, selectedDate);
      setScheduledForSelectedDate(dateItems);

      const weekMap = await service.getScheduledActivitiesForWeek(user.id, weekDays);
      setScheduledForWeek(weekMap);

      const prevDay = getPreviousDay(selectedDate);
      const datesToFetch = Array.from(new Set([...weekDays, prevDay, selectedDate]));
      const logs = await service.getDailyLogsForWeek(user.id, datesToFetch);
      setDailyLogs(logs);

      if (items.length === 0 && user.isDemo) {
        await service.seedDemoData(user.id, selectedDate);
        const seeded = await service.getWorkItems(user.id);
        const seededPlans = await service.getPlans(user.id);
        const seededDateItems = await service.getScheduledActivitiesForDate(user.id, selectedDate);
        const seededWeekMap = await service.getScheduledActivitiesForWeek(user.id, weekDays);
        const seededLogs = await service.getDailyLogsForWeek(user.id, datesToFetch);

        setWorkItems(seeded);
        setPlans(seededPlans);
        setScheduledForSelectedDate(seededDateItems);
        setScheduledForWeek(seededWeekMap);
        setDailyLogs(seededLogs);
      }
    } catch (e) {
      console.error('Error in mobile loadData:', e);
    } finally {
      setLoading(false);
    }
  }, [user, service, selectedWeekStart, selectedDate, weekDays]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Derived metrics calculations using shared package
  const selectedDayMetrics = useMemo(() => {
    return calculateDailyMetrics(selectedDate, scheduledForSelectedDate, dailyLogs);
  }, [selectedDate, scheduledForSelectedDate, dailyLogs]);

  const previousDayComparison = useMemo(() => {
    const prevDate = getPreviousDay(selectedDate);
    const prevItems = scheduledForWeek[prevDate] || [];
    const prevMetrics = calculateDailyMetrics(prevDate, prevItems, dailyLogs);
    return calculatePreviousDayComparison(selectedDayMetrics, prevMetrics);
  }, [selectedDate, scheduledForWeek, dailyLogs, selectedDayMetrics]);

  const weeklyPerformance = useMemo(() => {
    return calculateWeeklyPerformance(selectedWeekStart, weekDays, scheduledForWeek, dailyLogs);
  }, [selectedWeekStart, weekDays, scheduledForWeek, dailyLogs]);

  const logWork = async (
    workItemId: string,
    durationMinutes: number,
    status: DailyLog['status'],
    reason?: string | null,
    notes?: string | null
  ) => {
    if (!user) return;
    setIsSaving(true);
    try {
      const updatedLog = await service.upsertDailyLog(user.id, {
        work_item_id: workItemId,
        log_date: selectedDate,
        duration_minutes: durationMinutes,
        status,
        reason: reason || null,
        notes: notes || null
      });

      setDailyLogs((prev) => {
        const idx = prev.findIndex((l) => l.log_date === selectedDate && l.work_item_id === workItemId);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = updatedLog;
          return next;
        }
        return [...prev, updatedLog];
      });
    } finally {
      setIsSaving(false);
    }
  };

  const createWorkItem = async (name: string, description?: string | null): Promise<WorkItem> => {
    if (!user) throw new Error('Not authenticated');
    const created = await service.createWorkItem(user.id, name, description);
    setWorkItems((prev) => [...prev, created]);
    return created;
  };

  const updateWorkItem = async (id: string, updates: { name?: string; description?: string | null; is_archived?: boolean }) => {
    if (!user) return;
    const updated = await service.updateWorkItem(id, updates);
    setWorkItems((prev) => prev.map((w) => (w.id === id ? updated : w)));
  };

  const createPlan = async (data: {
    name?: string | null;
    plan_type: 'DAILY' | 'DATE_RANGE';
    start_date: string;
    end_date?: string;
    work_item_ids: string[];
  }): Promise<Plan> => {
    if (!user) throw new Error('Not authenticated');
    const newPlan = await service.createPlan(user.id, data);
    await loadData();
    return newPlan;
  };

  const updatePlan = async (
    planId: string,
    updates: {
      name?: string | null;
      start_date?: string;
      end_date?: string;
      work_item_ids?: string[];
    }
  ): Promise<Plan> => {
    const updated = await service.updatePlan(planId, updates);
    await loadData();
    return updated;
  };

  const deletePlan = async (planId: string): Promise<void> => {
    await service.deletePlan(planId);
    await loadData();
  };

  const removeActivityFromDate = async (date: string, workItemId: string): Promise<void> => {
    if (!user) return;
    await service.removeScheduledActivityFromDate(user.id, date, workItemId);
    if (date === selectedDate) {
      setScheduledForSelectedDate((prev) => prev.filter((w) => w.id !== workItemId));
    }
    setScheduledForWeek((prev) => ({
      ...prev,
      [date]: (prev[date] || []).filter((w) => w.id !== workItemId)
    }));
  };

  const addActivityToDate = async (date: string, workItemId: string): Promise<void> => {
    if (!user) return;
    await service.addScheduledActivityToDate(user.id, date, workItemId);
    const item = workItems.find((w) => w.id === workItemId);
    if (item) {
      if (date === selectedDate) {
        setScheduledForSelectedDate((prev) => (prev.some((w) => w.id === item.id) ? prev : [...prev, item]));
      }
      setScheduledForWeek((prev) => ({
        ...prev,
        [date]: (prev[date] || []).some((w) => w.id === item.id) ? prev[date] : [...(prev[date] || []), item]
      }));
    }
  };

  const seedDemoScenario = async () => {
    if (!user) return;
    setLoading(true);
    await service.seedDemoData(user.id, selectedDate);
    await loadData();
  };

  return (
    <MobileDataContext.Provider
      value={{
        service,
        selectedDate,
        selectedWeekStart,
        weekDays,
        workItems,
        plans,
        planFilter,
        scheduledForSelectedDate,
        scheduledForWeek,
        dailyLogs,
        loading,
        isSaving,
        selectedDayMetrics,
        previousDayComparison,
        weeklyPerformance,
        setSelectedDate,
        setPlanFilter,
        navigateToToday,
        navigateToPreviousWeek,
        navigateToNextWeek,
        logWork,
        createWorkItem,
        updateWorkItem,
        createPlan,
        updatePlan,
        deletePlan,
        removeActivityFromDate,
        addActivityToDate,
        seedDemoScenario,
        refresh: loadData
      }}
    >
      {children}
    </MobileDataContext.Provider>
  );
};

export const useMobileData = () => {
  const context = useContext(MobileDataContext);
  if (!context) {
    throw new Error('useMobileData must be used within MobileDataProvider');
  }
  return context;
};
