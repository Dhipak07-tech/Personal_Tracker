import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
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
import { createDaymarkService, getSupabaseClient, IDaymarkService } from '@daymark/database';
import { useAuth } from './AuthContext';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface DataContextType {
  service: IDaymarkService;
  selectedDate: string;
  selectedWeekStart: string;
  weekDays: string[];
  workItems: WorkItem[];
  plannedItems: WorkItem[];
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
  refreshData: () => Promise<void>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const supabase = getSupabaseClient();
  const service = useMemo(() => createDaymarkService(supabase), [supabase]);

  const [selectedDate, setSelectedDateState] = useState<string>(() => getTodayDateString());
  const [selectedWeekStart, setSelectedWeekStart] = useState<string>(() => getMondayOfWeek(getTodayDateString()));

  const [workItems, setWorkItems] = useState<WorkItem[]>([]);
  const [plannedItems, setPlannedItems] = useState<WorkItem[]>([]);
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
    // Keep same day-of-week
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
      setPlannedItems([]);
      setDailyLogs([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      // Fetch all work items
      const allItems = await service.getWorkItems(user.id);
      setWorkItems(allItems);

      // Fetch weekly plan
      const { items: planItems } = await service.getWeeklyPlan(user.id, selectedWeekStart);
      setPlannedItems(planItems);

      // Fetch logs for the week plus previous day for comparison
      const previousDay = getPreviousDay(selectedDate);
      const datesToFetch = Array.from(new Set([...weekDays, previousDay, selectedDate]));
      const logs = await service.getDailyLogsForWeek(user.id, datesToFetch);
      setDailyLogs(logs);

      // If user has 0 items and is in demo mode, auto-seed the scenario from prompt
      if (allItems.length === 0 && user.isDemo) {
        await service.seedDemoData(user.id, selectedWeekStart);
        const seededItems = await service.getWorkItems(user.id);
        const { items: seededPlan } = await service.getWeeklyPlan(user.id, selectedWeekStart);
        const seededLogs = await service.getDailyLogsForWeek(user.id, datesToFetch);
        setWorkItems(seededItems);
        setPlannedItems(seededPlan);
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
    return calculateDailyMetrics(selectedDate, plannedItems, dailyLogs);
  }, [selectedDate, plannedItems, dailyLogs]);

  const previousDayComparison = useMemo(() => {
    const prevDate = getPreviousDay(selectedDate);
    // Find logs for previous day
    const prevMetrics = calculateDailyMetrics(prevDate, plannedItems, dailyLogs);
    return calculatePreviousDayComparison(selectedDayMetrics, prevMetrics);
  }, [selectedDate, plannedItems, dailyLogs, selectedDayMetrics]);

  const weeklyPerformance = useMemo(() => {
    return calculateWeeklyPerformance(selectedWeekStart, weekDays, plannedItems, dailyLogs);
  }, [selectedWeekStart, weekDays, plannedItems, dailyLogs]);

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

      // Auto revert to idle after 2.5s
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
    // Automatically add to current week's plan
    await service.addWorkItemToWeeklyPlan(user.id, selectedWeekStart, created.id);
    setPlannedItems(prev => [...prev, created]);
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
      setPlannedItems(prev => prev.filter(w => w.id !== id));
    } else {
      setPlannedItems(prev => prev.map(w => (w.id === id ? updated : w)));
    }
  };

  const toggleWeeklyPlanItem = async (workItemId: string) => {
    if (!user) return;
    const isCurrentlyPlanned = plannedItems.some(w => w.id === workItemId);

    if (isCurrentlyPlanned) {
      await service.removeWorkItemFromWeeklyPlan(user.id, selectedWeekStart, workItemId);
      setPlannedItems(prev => prev.filter(w => w.id !== workItemId));
    } else {
      await service.addWorkItemToWeeklyPlan(user.id, selectedWeekStart, workItemId);
      const item = workItems.find(w => w.id === workItemId);
      if (item) {
        setPlannedItems(prev => [...prev, item]);
      }
    }
  };

  const seedDemoScenario = async () => {
    if (!user) return;
    setLoading(true);
    await service.seedDemoData(user.id, selectedWeekStart);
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
        plannedItems,
        dailyLogs,
        loading,
        saveStatus,
        saveErrorMessage,
        lastSavedAt,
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
