import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useProfile } from '@/contexts/ProfileContext';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ChevronLeft, ChevronRight, CalendarDays,
  Check, X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  eachDayOfInterval, addMonths, subMonths, isSameDay, isSameMonth,
  addDays, isToday, startOfDay, isBefore
} from 'date-fns';

// Returns true if a recurring task should appear on a given calendar day (for month grid dots)
function taskAppearsOnDay(task, day) {
  if (task.due_date) {
    const dueDateStr = task.due_date.startsWith
      ? task.due_date.slice(0, 10)
      : format(new Date(task.due_date), 'yyyy-MM-dd');
    return dueDateStr === format(day, 'yyyy-MM-dd');
  }

  const today = startOfDay(new Date());
  const dayStart = startOfDay(day);

  if (isBefore(dayStart, today)) return false;

  const { reset_mode, frequency } = task;

  if (reset_mode === 'instant') return false;

  const isRecurring = frequency === 'always_available' || reset_mode === 'daily' || reset_mode === 'weekly';
  if (!isRecurring) return false;

  if (reset_mode === 'daily' || frequency === 'always_available') return true;

  if (reset_mode === 'weekly') {
    const weekStart = startOfWeek(today, { weekStartsOn: 0 });
    const weekEnd = endOfWeek(today, { weekStartsOn: 0 });
    return !isBefore(dayStart, weekStart) && !isBefore(weekEnd, dayStart);
  }

  return false;
}

import { mealRecipesAPI } from '@/api/mealRecipes';
import { mealPlanEntriesAPI } from '@/api/mealPlanEntries';
import { calendarEventsAPI } from '@/api/calendarEvents';
import { calendarPreferencesAPI } from '@/api/calendarPreferences';
import { childProfilesAPI } from '@/api/childProfiles';
import { tasksAPI } from '@/api/tasks';
import { taskCompletionsAPI } from '@/api/taskCompletions';
import { tripsAPI } from '@/api/trips';
import { supabase } from '@/api/supabaseClient';

import DayDetailPanel from '@/components/calendar/DayDetailPanel';
import WeekMealPlanner from '@/components/calendar/WeekMealPlanner';
import RecipeLibrary from '@/components/calendar/RecipeLibrary';

const MEAL_TYPE_ORDER = ['breakfast', 'lunch', 'dinner'];

function getMealIcon(mealType) {
  return { breakfast: '🌅', lunch: '☀️', dinner: '🍽' }[mealType] || '🍴';
}

// ─── Month Grid ────────────────────────────────────────────────────────────────

function MonthGrid({
  currentMonth, selectedDate, onSelectDate,
  mealEntries, tasks, taskCompletions, calendarEvents, transactions,
  childColors, childProfiles, activeChildFilters, showFinancials
}) {
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const allDays = eachDayOfInterval({ start: calStart, end: calEnd });
  const DOW_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DOW_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const getDayData = useCallback((day) => {
    const dateStr = format(day, 'yyyy-MM-dd');
    const dayMeals = mealEntries.filter(e => {
      const d = typeof e.scheduled_date === 'string'
        ? e.scheduled_date
        : format(e.scheduled_date, 'yyyy-MM-dd');
      return d === dateStr;
    });
    const allDayTasks = tasks.filter(t => taskAppearsOnDay(t, day));
    const dayTasks = activeChildFilters.length > 0
      ? allDayTasks.filter(t => (t.assignments || t.task_assignments || []).some(a => activeChildFilters.includes(a.child_profile_id)))
      : allDayTasks;
    const dayEvents = calendarEvents.filter(e => e.event_date === dateStr);
    const dayTxns = transactions.filter(t => (t.date || '').startsWith(dateStr));
    const income = dayTxns.filter(t => t.type === 'income' && t.status === 'posted')
      .reduce((s, t) => s + (t.amount || 0), 0);
    const expense = dayTxns.filter(t => t.type === 'expense' && t.status === 'posted')
      .reduce((s, t) => s + (t.amount || 0), 0);

    // Completions submitted on this day (grouped by child for avatar display)
    const dayCompletions = taskCompletions.filter(c =>
      c.submitted_at && c.submitted_at.slice(0, 10) === dateStr
    );

    return { dayMeals, dayTasks, dayEvents, income, expense, dayCompletions };
  }, [mealEntries, tasks, taskCompletions, calendarEvents, transactions, activeChildFilters]);

  return (
    <div>
      <div className="grid grid-cols-7 border-b bg-background z-10">
        {DOW_SHORT.map((short, i) => (
          <div key={short} className="py-2 text-center text-xs font-medium text-muted-foreground uppercase tracking-wide">
            <span className="sm:hidden">{short}</span>
            <span className="hidden sm:inline">{DOW_FULL[i]}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {allDays.map((day, idx) => {
          const { dayMeals, dayTasks, dayEvents, dayCompletions } = getDayData(day);
          const isCurrentMonth = isSameMonth(day, currentMonth);
          const isSelected = selectedDate && isSameDay(day, selectedDate);
          const todayDay = isToday(day);

          // Collect up to 3 text items to show (events and meals only)
          const items = [
            ...dayEvents.map(e => ({ label: e.title, color: e.color || '#10b981' })),
            ...dayMeals.map(m => ({ label: m.meal_recipes?.name || m.custom_meal_name || 'Meal', color: '#f59e0b' })),
          ].slice(0, 3);

          // Group completions by child and count pending per child
          const childCompletionMap = dayCompletions.reduce((acc, c) => {
            const cid = c.child_profile_id;
            if (!acc[cid]) acc[cid] = { pending: 0, total: 0 };
            acc[cid].total++;
            if (c.status === 'pending') acc[cid].pending++;
            return acc;
          }, {});
          const childCompletionEntries = Object.entries(childCompletionMap);

          return (
            <div
              key={day.toISOString()}
              onClick={() => onSelectDate(day)}
              className={cn(
                'border-b border-r cursor-pointer transition-colors select-none flex flex-col p-1 min-h-[100px]',
                isCurrentMonth ? 'bg-background hover:bg-muted/40 active:bg-muted/60' : 'bg-muted/10 hover:bg-muted/20',
                isSelected ? 'ring-2 ring-inset ring-primary bg-primary/5' : '',
                idx % 7 === 0 ? 'border-l' : ''
              )}
            >
              <span className={cn(
                'text-[10px] font-semibold leading-none w-4 h-4 flex items-center justify-center rounded-full transition-colors shrink-0',
                todayDay ? 'bg-primary text-primary-foreground' : isCurrentMonth ? 'text-foreground' : 'text-muted-foreground/30'
              )}>
                {format(day, 'd')}
              </span>
              <div className="flex flex-col gap-0.5 mt-1 w-full overflow-hidden flex-1">
                {items.map((item, i) => (
                  <span
                    key={i}
                    className="block text-[9px] leading-tight truncate rounded px-0.5 font-medium"
                    style={{ color: item.color }}
                  >
                    {item.label}
                  </span>
                ))}
              </div>
              {childCompletionEntries.length > 0 && (
                <div className="flex items-end gap-0.5 mt-auto pt-1 flex-wrap">
                  {childCompletionEntries.map(([childId, { pending }]) => {
                    const child = childProfiles.find(c => c.id === childId);
                    const color = childColors[childId] || '#3b82f6';
                    const initials = (child?.display_name || child?.child_name || '?').charAt(0).toUpperCase();
                    return (
                      <div key={childId} className="relative shrink-0">
                        <div
                          className="w-5 h-5 rounded-full flex items-center justify-center text-white overflow-hidden border border-white"
                          style={{ backgroundColor: color }}
                        >
                          {child?.avatar_url ? (
                            <img src={child.avatar_url} alt={initials} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-[8px] font-bold leading-none">{initials}</span>
                          )}
                        </div>
                        {pending > 0 && (
                          <span className="absolute -top-1 -right-1 min-w-[12px] h-3 rounded-full bg-red-500 text-white text-[7px] font-bold flex items-center justify-center px-0.5 leading-none border border-white">
                            {pending}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Agenda View ───────────────────────────────────────────────────────────────

function AgendaView({ startDate, mealEntries, tasks, calendarEvents, transactions, childColors, showFinancials, onSelectDate }) {
  const days = useMemo(() => Array.from({ length: 60 }, (_, i) => addDays(startOfDay(startDate), i)), [startDate]);

  const hasContent = useCallback((day) => {
    const dateStr = format(day, 'yyyy-MM-dd');
    return mealEntries.some(e => (e.scheduled_date || '').startsWith(dateStr)) ||
      tasks.some(t => taskAppearsOnDay(t, day)) ||
      calendarEvents.some(e => e.event_date === dateStr) ||
      (showFinancials && transactions.some(t => (t.date || '').startsWith(dateStr)));
  }, [mealEntries, tasks, calendarEvents, transactions, showFinancials]);

  const activeDays = useMemo(() => days.filter(hasContent), [days, hasContent]);

  if (activeDays.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground py-12">
        <CalendarDays className="w-10 h-10 mb-3 opacity-30" />
        <p className="font-medium">Nothing scheduled in the next 60 days</p>
        <p className="text-sm mt-1">Click a day on the calendar or add meals and events to get started</p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      {activeDays.map(day => {
        const dateStr = format(day, 'yyyy-MM-dd');
        const dayMeals = mealEntries.filter(e => (e.scheduled_date || '').startsWith(dateStr));
        const dayTasks = tasks.filter(t => taskAppearsOnDay(t, day));
        const dayEvents = calendarEvents.filter(e => e.event_date === dateStr);
        const dayTxns = showFinancials ? transactions.filter(t => (t.date || '').startsWith(dateStr)) : [];

        return (
          <div
            key={dateStr}
            className="flex gap-4 px-4 py-3 border-b hover:bg-muted/30 cursor-pointer transition-colors"
            onClick={() => onSelectDate(day)}
          >
            <div className="shrink-0 w-12 text-center pt-0.5">
              <p className="text-xs text-muted-foreground uppercase font-medium">{format(day, 'EEE')}</p>
              <p className={cn(
                'text-xl font-bold w-9 h-9 flex items-center justify-center rounded-full mx-auto',
                isToday(day) ? 'bg-primary text-primary-foreground' : 'text-foreground'
              )}>
                {format(day, 'd')}
              </p>
              <p className="text-[10px] text-muted-foreground">{format(day, 'MMM')}</p>
            </div>
            <div className="flex-1 min-w-0 space-y-1.5 pt-1">
              {dayMeals.map(meal => (
                <div key={meal.id} className="flex items-center gap-2 text-sm">
                  <span>{getMealIcon(meal.meal_type)}</span>
                  <span className="text-foreground font-medium">
                    {meal.meal_recipes?.name || meal.custom_meal_name}
                  </span>
                  <span className="text-xs text-muted-foreground capitalize">{meal.meal_type}</span>
                </div>
              ))}
              {dayTasks.map(task => (
                <div key={task.id} className="flex items-center gap-2 text-sm">
                  <div
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: childColors[task.assigned_to_child_id] || '#3b82f6' }}
                  />
                  <span className="text-foreground truncate">{task.title}</span>
                </div>
              ))}
              {dayEvents.map(event => (
                <div key={event.id} className="flex items-center gap-2 text-sm">
                  <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: event.color || '#10b981' }} />
                  <span className="text-foreground truncate">{event.title}</span>
                  {!event.all_day && event.start_time && (
                    <span className="text-xs text-muted-foreground shrink-0">{event.start_time}</span>
                  )}
                </div>
              ))}
              {dayTxns.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  {dayTxns.length} transaction{dayTxns.length !== 1 ? 's' : ''}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Mobile Bottom Sheet ───────────────────────────────────────────────────────

function MobileBottomSheet({ open, onClose, selectedDate, onPrevDay, onNextDay, children }) {
  const sheetRef = useRef(null);
  const startYRef = useRef(null);
  const currentYRef = useRef(0);

  // Lock body scroll when open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  const handleTouchStart = (e) => {
    startYRef.current = e.touches[0].clientY;
    currentYRef.current = 0;
    if (sheetRef.current) {
      sheetRef.current.style.transition = 'none';
    }
  };

  const handleTouchMove = (e) => {
    const delta = e.touches[0].clientY - startYRef.current;
    if (delta < 0) return; // don't allow pulling up beyond start
    currentYRef.current = delta;
    if (sheetRef.current) {
      sheetRef.current.style.transform = `translateY(${delta}px)`;
    }
  };

  const handleTouchEnd = () => {
    if (sheetRef.current) {
      sheetRef.current.style.transition = 'transform 0.3s ease';
    }
    if (currentYRef.current > 100) {
      onClose();
    } else {
      if (sheetRef.current) {
        sheetRef.current.style.transform = 'translateY(0)';
      }
    }
    currentYRef.current = 0;
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <>
      {/* Backdrop */}
      <div
        className="lg:hidden fixed inset-0 z-40 bg-black/50 transition-opacity duration-300"
        style={{ opacity: open ? 1 : 0, pointerEvents: open ? 'auto' : 'none' }}
        onClick={onClose}
      />
      {/* Sheet */}
      <div
        ref={sheetRef}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-50 flex flex-col bg-background rounded-t-2xl shadow-2xl border-t"
        style={{
          height: '88dvh',
          transform: open ? 'translateY(0)' : 'translateY(100%)',
          transition: 'transform 0.35s cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      >
        {/* Drag handle */}
        <div
          className="shrink-0 flex justify-center pt-3 pb-2 cursor-grab active:cursor-grabbing touch-none"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
        </div>
        {/* Date header */}
        {selectedDate && (
          <div className="px-2 py-2 border-b shrink-0 flex items-center justify-between gap-2">
            <button
              onClick={onPrevDay}
              className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-muted active:bg-muted/80 transition-colors shrink-0"
              aria-label="Previous day"
            >
              <ChevronLeft className="w-5 h-5 text-muted-foreground" />
            </button>
            <div className="text-center flex-1">
              <p className="text-xs text-muted-foreground uppercase tracking-widest font-medium leading-none mb-1">
                {format(selectedDate, 'EEEE')}
              </p>
              <p className="text-sm font-semibold leading-none">
                {format(selectedDate, 'MMMM d, yyyy')}
              </p>
            </div>
            <button
              onClick={onNextDay}
              className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-muted active:bg-muted/80 transition-colors shrink-0"
              aria-label="Next day"
            >
              <ChevronRight className="w-5 h-5 text-muted-foreground" />
            </button>
          </div>
        )}
        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {children}
        </div>
      </div>
    </>,
    document.body
  );
}

// ─── Main Calendar Page ────────────────────────────────────────────────────────

export default function CalendarPage() {
  const { activeProfile } = useProfile();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();

  const [currentMonth, setCurrentMonth] = useState(() => {
    const d = location.state?.selectedDate;
    if (d) { const [y, m, day] = d.split('-').map(Number); return new Date(y, m - 1, day); }
    return new Date();
  });
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = location.state?.selectedDate;
    if (d) { const [y, m, day] = d.split('-').map(Number); return new Date(y, m - 1, day); }
    return new Date();
  });
  const [activeChildFilters, setActiveChildFilters] = useState([]);
  const [dayDrawerOpen, setDayDrawerOpen] = useState(false);
  const [weekPlannerOpen, setWeekPlannerOpen] = useState(false);
  const [weekPlannerStart, setWeekPlannerStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 0 }));
  const activeTab = new URLSearchParams(location.search).get('tab') || 'calendar';

  const profileId = activeProfile?.id;

  useEffect(() => {
    const el = document.getElementById('main-scroll-area');
    if (el) el.scrollTop = 0;
  }, []);

  // ── Queries ────────────────────────────────────────────────────────────────

  const { data: preferences } = useQuery({
    queryKey: ['calendarPreferences', profileId],
    queryFn: () => calendarPreferencesAPI.getPreferences(profileId),
    enabled: !!profileId,
    staleTime: 60000,
  });

  const showFinancials = preferences?.show_financials !== false;

  const monthRange = useMemo(() => ({
    start: format(startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 0 }), 'yyyy-MM-dd'),
    end: format(endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 0 }), 'yyyy-MM-dd'),
  }), [currentMonth]);

  const { data: childProfiles = [] } = useQuery({
    queryKey: ['childProfiles', profileId],
    queryFn: () => childProfilesAPI.getChildProfiles(profileId),
    enabled: !!profileId,
    staleTime: 60000,
  });

  const { data: mealEntries = [] } = useQuery({
    queryKey: ['mealPlanEntries', profileId, monthRange.start, monthRange.end],
    queryFn: () => mealPlanEntriesAPI.getEntriesForRange(profileId, monthRange.start, monthRange.end),
    enabled: !!profileId,
    staleTime: 30000,
  });

  const weekPlannerRange = useMemo(() => ({
    start: format(weekPlannerStart, 'yyyy-MM-dd'),
    end: format(addDays(weekPlannerStart, 6), 'yyyy-MM-dd'),
  }), [weekPlannerStart]);

  const { data: weekMealEntries = [] } = useQuery({
    queryKey: ['mealPlanEntries', profileId, weekPlannerRange.start, weekPlannerRange.end],
    queryFn: () => mealPlanEntriesAPI.getEntriesForRange(profileId, weekPlannerRange.start, weekPlannerRange.end),
    enabled: !!profileId && weekPlannerOpen,
    staleTime: 30000,
  });

  const { data: recipes = [] } = useQuery({
    queryKey: ['mealRecipes', profileId],
    queryFn: () => mealRecipesAPI.getRecipes(profileId),
    enabled: !!profileId,
    staleTime: 60000,
  });

  const { data: calendarEvents = [] } = useQuery({
    queryKey: ['calendarEvents', profileId, monthRange.start, monthRange.end],
    queryFn: () => calendarEventsAPI.getEventsForRange(profileId, monthRange.start, monthRange.end),
    enabled: !!profileId,
    staleTime: 30000,
  });

  const { data: trips = [] } = useQuery({
    queryKey: ['trips', profileId],
    queryFn: () => tripsAPI.getTrips(profileId),
    enabled: !!profileId,
    staleTime: 30000,
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasksAll', profileId],
    queryFn: () => tasksAPI.getAllTasks(profileId),
    enabled: !!profileId,
    staleTime: 30000,
  });

  const { data: allCompletions = [] } = useQuery({
    queryKey: ['taskCompletionsAll', profileId],
    queryFn: async () => {
      if (!profileId || childProfiles.length === 0) return [];
      const results = await Promise.all(
        childProfiles.map(async (child) => {
          const { data } = await supabase
            .from('task_completions')
            .select('id, status, stars_earned, submitted_at, reviewed_at, reviewed_by, note, submission_notes, task_id, child_profile_id, tasks(id, title, icon, color, star_reward)')
            .eq('child_profile_id', child.id)
            .order('submitted_at', { ascending: false })
            .limit(200);
          return data || [];
        })
      );
      const flat = results.flat();

      // Batch-fetch reviewer display names
      const reviewerIds = [...new Set(flat.map(c => c.reviewed_by).filter(Boolean))];
      let reviewerNames = {};
      if (reviewerIds.length > 0) {
        const { data: reviewers } = await supabase.rpc('get_reviewer_names', { p_user_ids: reviewerIds });
        (reviewers || []).forEach(r => {
          reviewerNames[r.user_id] = r.display_name || 'Parent';
        });
      }
      return flat.map(c => ({ ...c, reviewerName: c.reviewed_by ? (reviewerNames[c.reviewed_by] || 'Parent') : null }));
    },
    enabled: !!profileId && childProfiles.length > 0,
    staleTime: 15000,
  });

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions', profileId, 'calendar', monthRange.start, monthRange.end],
    queryFn: async () => {
      if (!profileId || !showFinancials) return [];
      const { data, error } = await supabase
        .from('transactions')
        .select('id, date, amount, type, status, description, notes')
        .eq('profile_id', profileId)
        .gte('date', monthRange.start)
        .lte('date', monthRange.end)
        .order('date', { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!profileId,
    staleTime: 30000,
  });

  const childColors = useMemo(() => {
    const existing = preferences?.child_colors || {};
    if (Object.keys(existing).length > 0) return existing;
    return calendarPreferencesAPI.assignColorsToChildren(childProfiles, {});
  }, [preferences?.child_colors, childProfiles]);

  const monthStats = useMemo(() => {
    const income = transactions.filter(t => t.type === 'income' && t.status === 'posted')
      .reduce((s, t) => s + (t.amount || 0), 0);
    const expense = transactions.filter(t => t.type === 'expense' && t.status === 'posted')
      .reduce((s, t) => s + (t.amount || 0), 0);
    const pending = allCompletions.filter(c => c.status === 'pending').length;
    return { income, expense, net: income - expense, pending };
  }, [transactions, allCompletions]);

  // ── Mutations ──────────────────────────────────────────────────────────────

  const invalidateMeals = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['mealPlanEntries', profileId] });
  }, [queryClient, profileId]);

  const addMealEntry = useMutation({
    mutationFn: (data) => mealPlanEntriesAPI.createEntry(profileId, data),
    onSuccess: invalidateMeals,
    onError: () => toast.error('Failed to add meal'),
  });

  const updateMealEntry = useMutation({
    mutationFn: ({ id, data }) => mealPlanEntriesAPI.updateEntry(id, data),
    onSuccess: invalidateMeals,
    onError: () => toast.error('Failed to update meal'),
  });

  const removeMealEntry = useMutation({
    mutationFn: (id) => mealPlanEntriesAPI.deleteEntry(id),
    onSuccess: invalidateMeals,
    onError: () => toast.error('Failed to remove meal'),
  });

  const createRecipe = useMutation({
    mutationFn: (data) => mealRecipesAPI.createRecipe(profileId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mealRecipes', profileId] });
      toast.success('Recipe added');
    },
    onError: () => toast.error('Failed to add recipe'),
  });

  const updateRecipe = useMutation({
    mutationFn: ({ id, data }) => mealRecipesAPI.updateRecipe(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mealRecipes', profileId] }),
    onError: () => toast.error('Failed to update recipe'),
  });

  const deleteRecipe = useMutation({
    mutationFn: (id) => mealRecipesAPI.deleteRecipe(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mealRecipes', profileId] });
      toast.success('Recipe removed');
    },
    onError: () => toast.error('Failed to delete recipe'),
  });

  const invalidateTrips = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['trips', profileId] });
    queryClient.invalidateQueries({ queryKey: ['calendarEvents', profileId] });
  }, [queryClient, profileId]);

  const createEvent = useMutation({
    mutationFn: (data) => {
      if (data._isTrip) {
        const { _isTrip, ...tripData } = data;
        return tripsAPI.createTrip(profileId, tripData);
      }
      return calendarEventsAPI.createEvent(profileId, data);
    },
    onSuccess: (_, variables) => {
      if (variables._isTrip) {
        invalidateTrips();
        toast.success('Trip created');
      } else {
        queryClient.invalidateQueries({ queryKey: ['calendarEvents', profileId] });
        toast.success('Event added');
      }
    },
    onError: () => toast.error('Failed to save'),
  });

  const updateEvent = useMutation({
    mutationFn: ({ id, data }) => calendarEventsAPI.updateEvent(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['calendarEvents', profileId] }),
    onError: () => toast.error('Failed to update event'),
  });

  const deleteEvent = useMutation({
    mutationFn: (id) => calendarEventsAPI.deleteEvent(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendarEvents', profileId] });
      toast.success('Event deleted');
    },
    onError: () => toast.error('Failed to delete event'),
  });

  const invalidateCompletions = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['taskCompletionsAll', profileId] });
    queryClient.invalidateQueries({ queryKey: ['taskCompletionsPending', profileId] });
  }, [queryClient, profileId]);

  const awardTask = useMutation({
    mutationFn: ({ task, child, stars, note }) =>
      taskCompletionsAPI.awardStarsDirectly(child.id, stars, note, task.id),
    onSuccess: () => {
      invalidateCompletions();
      toast.success('Stars awarded!');
    },
    onError: () => toast.error('Failed to award stars'),
  });

  const approveTask = useMutation({
    mutationFn: (completionId) => taskCompletionsAPI.approveCompletion(completionId),
    onSuccess: () => {
      invalidateCompletions();
      toast.success('Task approved');
    },
    onError: () => toast.error('Failed to approve task'),
  });

  const rejectTask = useMutation({
    mutationFn: (completionId) => taskCompletionsAPI.rejectCompletion(completionId),
    onSuccess: () => {
      invalidateCompletions();
      toast.success('Task rejected');
    },
    onError: () => toast.error('Failed to reject task'),
  });

  const savePreference = useCallback(async (updates) => {
    if (!profileId) return;
    try {
      await calendarPreferencesAPI.upsertPreferences(profileId, updates);
      queryClient.invalidateQueries({ queryKey: ['calendarPreferences', profileId] });
    } catch (e) {
      toast.error('Failed to save preference');
    }
  }, [profileId, queryClient]);

  const handleChildFilterToggle = (childId) => {
    setActiveChildFilters(prev =>
      prev.includes(childId) ? prev.filter(id => id !== childId) : [...prev, childId]
    );
  };

  const isMobile = () => typeof window !== 'undefined' && window.innerWidth < 1024;

  const handleDaySelect = (day) => {
    setSelectedDate(day);
    setCurrentMonth(day);
    if (isMobile()) {
      setDayDrawerOpen(true);
    }
  };

  return (
    <div className="flex flex-col min-h-full">

      {/* ── Content ── */}
      <div className="flex-1 flex flex-col">

        {/* Calendar tab */}
        {activeTab === 'calendar' && (
          <div className="p-2 md:p-0 lg:grid lg:grid-cols-[1fr_320px] lg:gap-4 lg:items-start">

            {/* Calendar card */}
            <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
              {/* Controls */}
              <div className="flex items-center gap-2 px-3 pt-3 pb-2">
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="h-8 w-8"
                    onClick={() => setCurrentMonth(m => subMonths(m, 1))}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-base font-semibold px-1 select-none whitespace-nowrap min-w-[110px] text-center">
                    {format(currentMonth, 'MMMM yyyy')}
                  </span>
                  <Button variant="ghost" size="icon" className="h-8 w-8"
                    onClick={() => setCurrentMonth(m => addMonths(m, 1))}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
                <Button variant="outline" size="sm" className="h-8 text-xs px-2.5 shrink-0"
                  onClick={() => { const t = new Date(); setCurrentMonth(t); setSelectedDate(t); }}>
                  Today
                </Button>
              </div>

              <MonthGrid
                currentMonth={currentMonth}
                selectedDate={selectedDate}
                onSelectDate={handleDaySelect}
                mealEntries={mealEntries}
                tasks={tasks}
                taskCompletions={allCompletions}
                calendarEvents={calendarEvents}
                transactions={transactions}
                childColors={childColors}
                childProfiles={childProfiles}
                activeChildFilters={activeChildFilters}
                showFinancials={showFinancials}
              />
            </div>{/* end calendar card */}

            {/* Day detail — desktop sidebar */}
            {selectedDate && (
              <div className="hidden lg:block mt-0 rounded-xl border bg-card shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b text-center">
                  <p className="text-xs text-muted-foreground uppercase tracking-widest font-medium leading-none mb-1">
                    {format(selectedDate, 'EEEE')}
                  </p>
                  <p className="text-sm font-semibold leading-none">
                    {format(selectedDate, 'MMMM d, yyyy')}
                  </p>
                </div>
                <DayDetailPanel
                  selectedDate={selectedDate}
                  onClose={() => setSelectedDate(null)}
                  mealEntries={mealEntries}
                  tasks={tasks}
                  taskCompletions={allCompletions}
                  calendarEvents={calendarEvents}
                  transactions={transactions}
                  recipes={recipes}
                  childProfiles={childProfiles}
                  childColors={childColors}
                  showFinancials={showFinancials}
                  trips={trips}
                  onAddMealEntry={(data) => addMealEntry.mutateAsync(data)}
                  onUpdateMealEntry={(id, data) => updateMealEntry.mutateAsync({ id, data })}
                  onRemoveMealEntry={(id) => removeMealEntry.mutateAsync(id)}
                  onCreateRecipe={(data) => createRecipe.mutateAsync(data)}
                  onApproveTask={(id) => approveTask.mutateAsync(id)}
                  onRejectTask={(id) => rejectTask.mutateAsync(id)}
                  onAwardTask={(ctx) => awardTask.mutateAsync(ctx)}
                  onCreateEvent={(data) => createEvent.mutateAsync(data)}
                  onUpdateEvent={(id, data) => updateEvent.mutateAsync({ id, data })}
                  onDeleteEvent={(id) => deleteEvent.mutateAsync(id)}
                  onOpenTaskDialog={() => navigate('/Dashboard')}
                  onTripUpdated={invalidateTrips}
                  hideHeader
                />
              </div>
            )}

            {/* Day detail — mobile bottom sheet (portal) */}
            <MobileBottomSheet
              open={dayDrawerOpen}
              onClose={() => setDayDrawerOpen(false)}
              selectedDate={selectedDate}
              onPrevDay={() => { const d = addDays(selectedDate, -1); setSelectedDate(d); setCurrentMonth(d); }}
              onNextDay={() => { const d = addDays(selectedDate, 1); setSelectedDate(d); setCurrentMonth(d); }}
            >
              {selectedDate && (
                <DayDetailPanel
                  selectedDate={selectedDate}
                  onClose={() => setDayDrawerOpen(false)}
                  mealEntries={mealEntries}
                  tasks={tasks}
                  taskCompletions={allCompletions}
                  calendarEvents={calendarEvents}
                  transactions={transactions}
                  recipes={recipes}
                  childProfiles={childProfiles}
                  childColors={childColors}
                  showFinancials={showFinancials}
                  trips={trips}
                  onAddMealEntry={(data) => addMealEntry.mutateAsync(data)}
                  onUpdateMealEntry={(id, data) => updateMealEntry.mutateAsync({ id, data })}
                  onRemoveMealEntry={(id) => removeMealEntry.mutateAsync(id)}
                  onCreateRecipe={(data) => createRecipe.mutateAsync(data)}
                  onApproveTask={(id) => approveTask.mutateAsync(id)}
                  onRejectTask={(id) => rejectTask.mutateAsync(id)}
                  onAwardTask={(ctx) => awardTask.mutateAsync(ctx)}
                  onCreateEvent={(data) => createEvent.mutateAsync(data)}
                  onUpdateEvent={(id, data) => updateEvent.mutateAsync({ id, data })}
                  onDeleteEvent={(id) => deleteEvent.mutateAsync(id)}
                  onOpenTaskDialog={() => navigate('/Dashboard')}
                  onTripUpdated={invalidateTrips}
                  hideHeader
                />
              )}
            </MobileBottomSheet>
          </div>
        )}

        {/* Meals tab */}
        {activeTab === 'meals' && (
          <div className="flex flex-col">
            <div className="flex items-center gap-2 px-4 py-2.5 border-b bg-background shrink-0">
              <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-xs px-2" onClick={() => navigate('/Calendar')}>
                <ChevronLeft className="w-3.5 h-3.5" />
                Back to Calendar
              </Button>
            </div>
            <div className="p-4">
              <RecipeLibrary
                recipes={recipes}
                onCreateRecipe={(data) => createRecipe.mutateAsync(data)}
                onUpdateRecipe={(id, data) => updateRecipe.mutateAsync({ id, data })}
                onDeleteRecipe={(id) => deleteRecipe.mutateAsync(id)}
              />
            </div>
          </div>
        )}
      </div>

      <WeekMealPlanner
        open={weekPlannerOpen}
        onOpenChange={setWeekPlannerOpen}
        weekStart={weekPlannerStart}
        onWeekChange={setWeekPlannerStart}
        mealEntries={weekMealEntries}
        recipes={recipes}
        onAddEntry={(data) => addMealEntry.mutateAsync(data)}
        onUpdateEntry={(id, data) => updateMealEntry.mutateAsync({ id, data })}
        onRemoveEntry={(id) => removeMealEntry.mutateAsync(id)}
        onCreateRecipe={(data) => createRecipe.mutateAsync(data)}
      />
    </div>
  );
}
