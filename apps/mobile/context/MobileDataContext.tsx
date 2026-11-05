import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  WorkItem,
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
  offsetWeek
} from '@daymark/shared';
import { getSupabaseClient, SupabaseDaymarkService, IDaymarkService } from '@daymark/database';
import { useMobileAuth } from './MobileAuthContext';

/**
 * Mobile-optimized local service using React Native AsyncStorage
 */
class MobileAsyncDaymarkService implements IDaymarkService {
  private storageKey = 'daymark_mobile_async_db_v1';

  private async load(): Promise<{
    workItems: WorkItem[];
    weeklyPlans: any[];
    weeklyPlanItems: any[];
    dailyLogs: DailyLog[];
  }> {
    try {
      const raw = await AsyncStorage.getItem(this.storageKey);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.error('AsyncStorage load failed', e);
    }
    return { workItems: [], weeklyPlans: [], weeklyPlanItems: [], dailyLogs: [] };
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

  async getWeeklyPlan(userId: string, weekStart: string): Promise<{ plan: any; items: WorkItem[] }> {
    const data = await this.load();
    let plan = data.weeklyPlans.find((p) => p.user_id === userId && p.week_start === weekStart);
    if (!plan) {
      plan = {
        id: 'mwp_' + Math.random().toString(36).substring(2, 9),
        user_id: userId,
        week_start: weekStart,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      data.weeklyPlans.push(plan);
      await this.save(data);
    }

    const planItems = data.weeklyPlanItems.filter((pi) => pi.weekly_plan_id === plan.id);
    const itemIds = new Set(planItems.map((pi) => pi.work_item_id));
    const items = data.workItems.filter((w) => itemIds.has(w.id) && !w.is_archived);
    return { plan, items };
  }

  async addWorkItemToWeeklyPlan(userId: string, weekStart: string, workItemId: string): Promise<void> {
    const data = await this.load();
    const { plan } = await this.getWeeklyPlan(userId, weekStart);
    const exists = data.weeklyPlanItems.some(
      (pi) => pi.weekly_plan_id === plan.id && pi.work_item_id === workItemId
    );
    if (!exists) {
      data.weeklyPlanItems.push({
        id: 'mwpi_' + Math.random().toString(36).substring(2, 9),
        weekly_plan_id: plan.id,
        work_item_id: workItemId,
        created_at: new Date().toISOString()
      });
      await this.save(data);
    }
  }

  async removeWorkItemFromWeeklyPlan(userId: string, weekStart: string, workItemId: string): Promise<void> {
    const data = await this.load();
    const plan = data.weeklyPlans.find((p) => p.user_id === userId && p.week_start === weekStart);
    if (plan) {
      data.weeklyPlanItems = data.weeklyPlanItems.filter(
        (pi) => !(pi.weekly_plan_id === plan.id && pi.work_item_id === workItemId)
      );
      await this.save(data);
    }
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

  async seedDemoData(userId: string, weekStart: string): Promise<void> {
    const names = [
      { name: 'Java Development', desc: 'Core architecture and test suite' },
      { name: 'Dance', desc: 'Choreography practice' },
      { name: 'Reading Book', desc: 'Software engineering classic' },
      { name: 'College Work', desc: 'Assignments and study' }
    ];

    const data = await this.load();
    data.workItems = data.workItems.filter((w) => w.user_id !== userId);
    data.weeklyPlans = data.weeklyPlans.filter((p) => p.user_id !== userId);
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

    const plan = {
      id: 'mwp_' + Math.random().toString(36).substring(2, 9),
      user_id: userId,
      week_start: weekStart,
      created_at: now,
      updated_at: now
    };
    data.weeklyPlans.push(plan);

    for (const item of createdItems) {
      data.weeklyPlanItems.push({
        id: 'mwpi_' + Math.random().toString(36).substring(2, 9),
        weekly_plan_id: plan.id,
        work_item_id: item.id,
        created_at: now
      });
    }

    // Monday 75% log matching prompt scenario
    data.dailyLogs.push(
      { id: 'mdl_1', user_id: userId, work_item_id: createdItems[0].id, log_date: weekStart, duration_minutes: 120, status: 'completed', reason: null, notes: null, created_at: now, updated_at: now },
      { id: 'mdl_2', user_id: userId, work_item_id: createdItems[1].id, log_date: weekStart, duration_minutes: 0, status: 'not_completed', reason: 'Unexpected work', notes: null, created_at: now, updated_at: now },
      { id: 'mdl_3', user_id: userId, work_item_id: createdItems[2].id, log_date: weekStart, duration_minutes: 60, status: 'completed', reason: null, notes: null, created_at: now, updated_at: now },
      { id: 'mdl_4', user_id: userId, work_item_id: createdItems[3].id, log_date: weekStart, duration_minutes: 30, status: 'completed', reason: null, notes: null, created_at: now, updated_at: now }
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
  plannedItems: WorkItem[];
  dailyLogs: DailyLog[];
  loading: boolean;
  isSaving: boolean;
  selectedDayMetrics: DailyCompletionMetrics;
  previousDayComparison: PreviousDayComparison;
  weeklyPerformance: WeeklyPerformanceMetrics;

  setSelectedDate: (date: string) => void;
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
  toggleWeeklyPlanItem: (workItemId: string) => Promise<void>;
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

  const [workItems, setWorkItems] = useState<WorkItem[]>([]);
  const [plannedItems, setPlannedItems] = useState<WorkItem[]>([]);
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
      setPlannedItems([]);
      setDailyLogs([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const items = await service.getWorkItems(user.id);
      setWorkItems(items);

      const { items: planItems } = await service.getWeeklyPlan(user.id, selectedWeekStart);
      setPlannedItems(planItems);

      const prevDay = getPreviousDay(selectedDate);
      const datesToFetch = Array.from(new Set([...weekDays, prevDay, selectedDate]));
      const logs = await service.getDailyLogsForWeek(user.id, datesToFetch);
      setDailyLogs(logs);

      if (items.length === 0 && user.isDemo) {
        await service.seedDemoData(user.id, selectedWeekStart);
        const seeded = await service.getWorkItems(user.id);
        const { items: seededPlan } = await service.getWeeklyPlan(user.id, selectedWeekStart);
        const seededLogs = await service.getDailyLogsForWeek(user.id, datesToFetch);
        setWorkItems(seeded);
        setPlannedItems(seededPlan);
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
    return calculateDailyMetrics(selectedDate, plannedItems, dailyLogs);
  }, [selectedDate, plannedItems, dailyLogs]);

  const previousDayComparison = useMemo(() => {
    const prevDate = getPreviousDay(selectedDate);
    const prevMetrics = calculateDailyMetrics(prevDate, plannedItems, dailyLogs);
    return calculatePreviousDayComparison(selectedDayMetrics, prevMetrics);
  }, [selectedDate, plannedItems, dailyLogs, selectedDayMetrics]);

  const weeklyPerformance = useMemo(() => {
    return calculateWeeklyPerformance(selectedWeekStart, weekDays, plannedItems, dailyLogs);
  }, [selectedWeekStart, weekDays, plannedItems, dailyLogs]);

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
    await service.addWorkItemToWeeklyPlan(user.id, selectedWeekStart, created.id);
    setPlannedItems((prev) => [...prev, created]);
    return created;
  };

  const updateWorkItem = async (id: string, updates: { name?: string; description?: string | null; is_archived?: boolean }) => {
    if (!user) return;
    const updated = await service.updateWorkItem(id, updates);
    setWorkItems((prev) => prev.map((w) => (w.id === id ? updated : w)));
    if (updates.is_archived) {
      setPlannedItems((prev) => prev.filter((w) => w.id !== id));
    } else {
      setPlannedItems((prev) => prev.map((w) => (w.id === id ? updated : w)));
    }
  };

  const toggleWeeklyPlanItem = async (workItemId: string) => {
    if (!user) return;
    const isPlanned = plannedItems.some((w) => w.id === workItemId);
    if (isPlanned) {
      await service.removeWorkItemFromWeeklyPlan(user.id, selectedWeekStart, workItemId);
      setPlannedItems((prev) => prev.filter((w) => w.id !== workItemId));
    } else {
      await service.addWorkItemToWeeklyPlan(user.id, selectedWeekStart, workItemId);
      const found = workItems.find((w) => w.id === workItemId);
      if (found) setPlannedItems((prev) => [...prev, found]);
    }
  };

  const seedDemoScenario = async () => {
    if (!user) return;
    setLoading(true);
    await service.seedDemoData(user.id, selectedWeekStart);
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
        plannedItems,
        dailyLogs,
        loading,
        isSaving,
        selectedDayMetrics,
        previousDayComparison,
        weeklyPerformance,
        setSelectedDate,
        navigateToToday,
        navigateToPreviousWeek,
        navigateToNextWeek,
        logWork,
        createWorkItem,
        updateWorkItem,
        toggleWeeklyPlanItem,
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
