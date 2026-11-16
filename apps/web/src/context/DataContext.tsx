import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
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
  offsetWeek
} from '@daymark/shared';
import { createDaymarkService, getSupabaseClient, IDaymarkService } from '@daymark/database';
import { useAuth } from './AuthContext';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface DataContextType {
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
  saveStatus: SaveStatus;
  saveErrorMessage: string | null;
  lastSavedAt: Date | null;
  
  // Metrics
  selectedDayMetrics: DailyCompletionMetrics;
  previousDayComparison: PreviousDayComparison;
  weeklyPerformance: WeeklyPerformanceMetrics;

  // Actions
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
  refreshData: () => Promise<void>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const supabase = getSupabaseClient();
  const service = useMemo(() => createDaymarkService(supabase), [supabase]);

  const [selectedDate, setSelectedDateState] = useState<string>(() => getTodayDateString());
  const [selectedWeekStart, setSelectedWeekStart] = useState<string>(() => getMondayOfWeek(getTodayDateString()));
  const [planFilter, setPlanFilter] = useState<PlanFilter>('all');

  const [workItems, setWorkItems] = useState<WorkItem[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [scheduledForSelectedDate, setScheduledForSelectedDate] = useState<WorkItem[]>([]);
  const [scheduledForWeek, setScheduledForWeek] = useState<Record<string, WorkItem[]>>({});
  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  const weekDays = useMemo(() => getWeekDays(selectedWeekStart), [selectedWeekStart]);

  const setSelectedDate = useCallback((date: string) => {
    setSelectedDateState(date);
    const newWeekStart = getMondayOfWeek(date);
    if (newWeekStart !== selectedWeekStart) {
      setSelectedWeekStart(newWeekStart);
    }
  }, [selectedWeekStart]);

  const navigateToToday = useCallback(() => {
    const today = getTodayDateString();
    setSelectedDate(today);
  }, [setSelectedDate]);

  const navigateToPreviousWeek = useCallback(() => {
    const newWeekStart = offsetWeek(selectedWeekStart, -1);
    setSelectedWeekStart(newWeekStart);
    const currentDayIndex = weekDays.indexOf(selectedDate);
    const newWeekDays = getWeekDays(newWeekStart);
    setSelectedDateState(newWeekDays[currentDayIndex >= 0 ? currentDayIndex : 0]);
  }, [selectedWeekStart, selectedDate, weekDays]);

  const navigateToNextWeek = useCallback(() => {
    const newWeekStart = offsetWeek(selectedWeekStart, 1);
    setSelectedWeekStart(newWeekStart);
    const currentDayIndex = weekDays.indexOf(selectedDate);
    const newWeekDays = getWeekDays(newWeekStart);
    setSelectedDateState(newWeekDays[currentDayIndex >= 0 ? currentDayIndex : 0]);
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
      // Fetch all work items & plans
      const allItems = await service.getWorkItems(user.id);
      setWorkItems(allItems);

      const allPlans = await service.getPlans(user.id);
      setPlans(allPlans);

      // Fetch scheduled activities for the selected date and for the whole week
      const selectedScheduled = await service.getScheduledActivitiesForDate(user.id, selectedDate);
      setScheduledForSelectedDate(selectedScheduled);

      const weekScheduled = await service.getScheduledActivitiesForWeek(user.id, weekDays);
      setScheduledForWeek(weekScheduled);

      // Fetch logs for the week plus previous day for comparison
      const previousDay = getPreviousDay(selectedDate);
      const datesToFetch = Array.from(new Set([...weekDays, previousDay, selectedDate]));
      const logs = await service.getDailyLogsForWeek(user.id, datesToFetch);
      setDailyLogs(logs);

      // If user has 0 items and is in demo mode, auto-seed the scenario from prompt
      if (allItems.length === 0 && user.isDemo) {
        await service.seedDemoData(user.id, selectedDate);
        const seededItems = await service.getWorkItems(user.id);
        const seededPlans = await service.getPlans(user.id);
        const seededSelected = await service.getScheduledActivitiesForDate(user.id, selectedDate);
        const seededWeek = await service.getScheduledActivitiesForWeek(user.id, weekDays);
        const seededLogs = await service.getDailyLogsForWeek(user.id, datesToFetch);

        setWorkItems(seededItems);
        setPlans(seededPlans);
        setScheduledForSelectedDate(seededSelected);
        setScheduledForWeek(seededWeek);
        setDailyLogs(seededLogs);
      }
    } catch (err: any) {
      console.error('Error loading Daymark data:', err);
      setSaveStatus('error');
      setSaveErrorMessage(err.message || 'Failed to load data');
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
    // Find scheduled items for previous day if available in week or empty
    const prevScheduled = scheduledForWeek[prevDate] || [];
    const prevMetrics = calculateDailyMetrics(prevDate, prevScheduled, dailyLogs);
    return calculatePreviousDayComparison(selectedDayMetrics, prevMetrics);
  }, [selectedDate, scheduledForWeek, dailyLogs, selectedDayMetrics]);

  const weeklyPerformance = useMemo(() => {
    return calculateWeeklyPerformance(selectedWeekStart, weekDays, scheduledForWeek, dailyLogs);
  }, [selectedWeekStart, weekDays, scheduledForWeek, dailyLogs]);

  // Actions
  const logWork = async (
    workItemId: string,
    durationMinutes: number,
    status: DailyLog['status'],
    reason?: string | null,
    notes?: string | null
  ) => {
    if (!user) return;
    setSaveStatus('saving');
    setSaveErrorMessage(null);

    try {
      const updatedLog = await service.upsertDailyLog(user.id, {
        work_item_id: workItemId,
        log_date: selectedDate,
        duration_minutes: durationMinutes,
        status,
        reason: reason || null,
        notes: notes || null
      });

      setDailyLogs(prev => {
        const existingIdx = prev.findIndex(
          l => l.log_date === selectedDate && l.work_item_id === workItemId
        );
        if (existingIdx >= 0) {
          const next = [...prev];
          next[existingIdx] = updatedLog;
          return next;
        }
        return [...prev, updatedLog];
      });

      setSaveStatus('saved');
      setLastSavedAt(new Date());

      setTimeout(() => {
        setSaveStatus(curr => (curr === 'saved' ? 'idle' : curr));
      }, 2500);
    } catch (err: any) {
      console.error('Failed to save work log:', err);
      setSaveStatus('error');
      setSaveErrorMessage(err.message || 'Failed to save changes');
    }
  };

  const createWorkItem = async (name: string, description?: string | null): Promise<WorkItem> => {
    if (!user) throw new Error('User not authenticated');
    const created = await service.createWorkItem(user.id, name, description);
    setWorkItems(prev => [...prev, created]);
    return created;
  };

  const updateWorkItem = async (
    id: string,
    updates: { name?: string; description?: string | null; is_archived?: boolean }
  ) => {
    if (!user) return;
    const updated = await service.updateWorkItem(id, updates);
    setWorkItems(prev => prev.map(w => (w.id === id ? updated : w)));
    if (updates.is_archived) {
      setScheduledForSelectedDate(prev => prev.filter(w => w.id !== id));
    }
  };

  const createPlan = async (data: {
    name?: string | null;
    plan_type: 'DAILY' | 'DATE_RANGE';
    start_date: string;
    end_date?: string;
    work_item_ids: string[];
  }): Promise<Plan> => {
    if (!user) throw new Error('User not authenticated');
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
      setScheduledForSelectedDate(prev => prev.filter(w => w.id !== workItemId));
    }
    setScheduledForWeek(prev => ({
      ...prev,
      [date]: (prev[date] || []).filter(w => w.id !== workItemId)
    }));
  };

  const addActivityToDate = async (date: string, workItemId: string): Promise<void> => {
    if (!user) return;
    await service.addScheduledActivityToDate(user.id, date, workItemId);
    const item = workItems.find(w => w.id === workItemId);
    if (item) {
      if (date === selectedDate) {
        setScheduledForSelectedDate(prev => (prev.some(w => w.id === item.id) ? prev : [...prev, item]));
      }
      setScheduledForWeek(prev => ({
        ...prev,
        [date]: (prev[date] || []).some(w => w.id === item.id) ? prev[date] : [...(prev[date] || []), item]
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
    <DataContext.Provider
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
        saveStatus,
        saveErrorMessage,
        lastSavedAt,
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
        refreshData: loadData
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};
