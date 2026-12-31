import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useProfile } from '@/contexts/ProfileContext';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ChevronLeft, ChevronRight, CalendarDays, Plane,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  eachDayOfInterval, addMonths, subMonths, isSameDay, isSameMonth,
  addDays, isToday, startOfDay
} from 'date-fns';
import { taskAppearsOnDay } from '@/utils/taskSchedule';
import CalendarWeekView, { CalendarDayView } from '@/components/calendar/CalendarWeekView';

import { mealPlanEntriesAPI } from '@/api/mealPlanEntries';
import { calendarEventsAPI } from '@/api/calendarEvents';
import { calendarPreferencesAPI } from '@/api/calendarPreferences';
import { childProfilesAPI } from '@/api/childProfiles';
import { tasksAPI } from '@/api/tasks';
import { taskCompletionsAPI } from '@/api/taskCompletions';
import { mealRecipesAPI } from '@/api/mealRecipes';
import { tripsAPI } from '@/api/trips';
import { supabase } from '@/api/supabaseClient';

import CalendarCard from '@/components/dashboard/CalendarCard';
import TripDetailSheet from '@/components/calendar/TripDetailSheet';

function getMealIcon(mealType) {
  return { breakfast: '🌅', lunch: '☀️', dinner: '🍽' }[mealType] || '🍴';
}

// ─── Month Grid ────────────────────────────────────────────────────────────────

function MonthGrid({
  currentMonth, selectedDate, onSelectDate,
  mealEntries, tasks, taskCompletions, calendarEvents, transactions,
  childColors, childProfiles, activeChildFilters, showFinancials,
  trips, onTripClick
}) {
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const allDays = eachDayOfInterval({ start: calStart, end: calEnd });
  const DOW_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DOW_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  // Build trip spans from events that have a trip_id
  const tripSpans = useMemo(() => {
    const byTrip = {};
    calendarEvents.forEach(e => {
      if (!e.trip_id) return;
      if (!byTrip[e.trip_id]) {
        byTrip[e.trip_id] = { trip_id: e.trip_id, title: e.title, color: e.color || '#f59e0b', dates: [] };
      }
      byTrip[e.trip_id].dates.push(e.event_date);
    });
    return Object.values(byTrip).map(t => {
      const sorted = [...t.dates].sort();
      return { ...t, startDate: sorted[0], endDate: sorted[sorted.length - 1] };
    });
  }, [calendarEvents]);

  // Split all days into week rows
  const weeks = useMemo(() => {
    const w = [];
    for (let i = 0; i < allDays.length; i += 7) w.push(allDays.slice(i, i + 7));
    return w;
  }, [allDays]);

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
    const dayCompletions = taskCompletions.filter(c =>
      c.submitted_at && format(new Date(c.submitted_at), 'yyyy-MM-dd') === dateStr
    );
    return { dayMeals, dayTasks, dayEvents, income, expense, dayCompletions };
  }, [mealEntries, tasks, taskCompletions, calendarEvents, transactions, activeChildFilters]);

  const getBannersForWeek = useCallback((weekDays) => {
    const weekStart = format(weekDays[0], 'yyyy-MM-dd');
    const weekEnd = format(weekDays[6], 'yyyy-MM-dd');
    return tripSpans
      .filter(t => t.startDate <= weekEnd && t.endDate >= weekStart)
      .map((trip, lane) => {
        const clampedStart = trip.startDate < weekStart ? weekStart : trip.startDate;
        const clampedEnd = trip.endDate > weekEnd ? weekEnd : trip.endDate;
        const startCol = weekDays.findIndex(d => format(d, 'yyyy-MM-dd') === clampedStart);
        const endCol = weekDays.findIndex(d => format(d, 'yyyy-MM-dd') === clampedEnd);
        return {
          ...trip,
          startCol: startCol === -1 ? 0 : startCol,
          endCol: endCol === -1 ? 6 : endCol,
          isStartOfTrip: trip.startDate >= weekStart,
          isEndOfTrip: trip.endDate <= weekEnd,
          lane,
        };
      });
  }, [tripSpans]);

  // Set of all trip-event dates so we can exclude them from the per-day items
  const tripEventDates = useMemo(() => {
    const s = new Set();
    calendarEvents.forEach(e => { if (e.trip_id) s.add(e.event_date); });
    return s;
  }, [calendarEvents]);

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

      {weeks.map((weekDays, weekIdx) => {
        const banners = getBannersForWeek(weekDays);
        const bannerLaneCount = banners.length;

        return (
          <div key={weekIdx} className="relative grid grid-cols-7">
            {/* Day cells */}
            {weekDays.map((day, dayIdx) => {
              const { dayMeals, dayEvents, dayCompletions } = getDayData(day);
              const isCurrentMonth = isSameMonth(day, currentMonth);
              const isSelected = selectedDate && isSameDay(day, selectedDate);
              const todayDay = isToday(day);
              const dateStr = format(day, 'yyyy-MM-dd');

              // Exclude trip events — shown as banners
              const nonTripEvents = dayEvents.filter(e => !e.trip_id);
              const items = [
                ...nonTripEvents.map(e => ({ label: e.title, color: e.color || '#10b981' })),
                ...dayMeals.map(m => ({ label: m.meal_recipes?.name || m.custom_meal_name || 'Meal', color: '#f59e0b' })),
              ].slice(0, 2);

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
                    isSelected ? 'relative bg-primary/5' : '',
                    dayIdx === 0 ? 'border-l' : ''
                  )}
                >
                  <span className={cn(
                    'text-[10px] font-semibold leading-none w-4 h-4 flex items-center justify-center rounded-full transition-colors shrink-0',
                    todayDay ? 'bg-primary text-primary-foreground' : isCurrentMonth ? 'text-foreground' : 'text-muted-foreground/30'
                  )}>
                    {format(day, 'd')}
                  </span>
                  {/* Spacer to push content below banner lanes */}
                  {bannerLaneCount > 0 && (
                    <div style={{ height: `${bannerLaneCount * 20}px` }} className="shrink-0" />
                  )}
                  <div className="flex flex-col gap-0.5 mt-0.5 w-full overflow-hidden flex-1">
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
                  {isSelected && (
                    <div className="absolute inset-0 z-20 pointer-events-none ring-2 ring-inset ring-primary" />
                  )}
                </div>
              );
            })}

            {/* Multi-day trip banners overlaid on the row */}
            {banners.map((banner) => {
              const colWidth = 100 / 7;
              const leftPct = banner.startCol * colWidth;
              const widthPct = (banner.endCol - banner.startCol + 1) * colWidth;
              const topPx = 20 + banner.lane * 20;
              const trip = trips.find(t => t.id === banner.trip_id);
              const color = banner.color;

              // Border radius: rounded on the side where the trip starts/ends, flat otherwise
              const borderRadius = [
                banner.isStartOfTrip ? '4px' : '0',
                banner.isEndOfTrip ? '4px' : '0',
                banner.isEndOfTrip ? '4px' : '0',
                banner.isStartOfTrip ? '4px' : '0',
              ].join(' ');

              return (
                <button
                  key={banner.trip_id}
                  className="absolute flex items-center gap-0.5 overflow-hidden z-10 hover:brightness-105 transition-all"
                  style={{
                    left: `calc(${leftPct}% + ${banner.isStartOfTrip ? 2 : 0}px)`,
                    width: `calc(${widthPct}% - ${(banner.isStartOfTrip ? 2 : 0) + (banner.isEndOfTrip ? 2 : 0)}px)`,
                    top: `${topPx}px`,
                    height: '16px',
                    backgroundColor: `${color}26`,
                    border: `1px solid ${color}66`,
                    borderRadius,
                    paddingLeft: banner.isStartOfTrip ? '4px' : '2px',
                    paddingRight: banner.isEndOfTrip ? '4px' : '0',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (trip && onTripClick) onTripClick(trip);
                  }}
                >
                  {banner.isStartOfTrip && (
                    <Plane className="shrink-0 opacity-80" style={{ width: 9, height: 9, color }} />
                  )}
                  {banner.isStartOfTrip && (
                    <span className="text-[9px] font-medium leading-none truncate opacity-90" style={{ color }}>
                      {banner.title}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        );
      })}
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
              {dayMeals.map(meal => {
                const entreeName = meal.meal_recipes?.name || meal.custom_meal_name;
                const sides = meal.sides || [];
                return (
                  <div key={meal.id} className="flex items-start gap-2 text-sm">
                    <span className="mt-0.5">{getMealIcon(meal.meal_type)}</span>
                    <div className="min-w-0">
                      <span className="text-foreground font-medium">{entreeName}</span>
                      {sides.length > 0 && (
                        <span className="text-xs text-muted-foreground ml-1.5">
                          + {sides.map(s => s.custom_name).join(', ')}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground capitalize shrink-0">{meal.meal_type}</span>
                  </div>
                );
              })}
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
    if (delta < 0) return;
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
      <div
        className="lg:hidden fixed inset-0 z-40 bg-black/50 transition-opacity duration-300"
        style={{ opacity: open ? 1 : 0, pointerEvents: open ? 'auto' : 'none' }}
        onClick={onClose}
      />
      <div
        ref={sheetRef}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-50 flex flex-col bg-background rounded-t-2xl shadow-2xl border-t"
        style={{
          height: '88dvh',
          transform: open ? 'translateY(0)' : 'translateY(100%)',
          transition: 'transform 0.35s cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      >
        <div
          className="shrink-0 flex justify-center pt-3 pb-2 cursor-grab active:cursor-grabbing touch-none"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
        </div>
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
  const [view, setView] = useState('week'); // 'month' | 'week' | 'day' — always opens in Week
  const [dayDrawerOpen, setDayDrawerOpen] = useState(false);
  const [bannerTrip, setBannerTrip] = useState(null);
  const [tripSheetOpen, setTripSheetOpen] = useState(false);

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

  const isMobile = () => typeof window !== 'undefined' && window.innerWidth < 1024;

  const handleDaySelect = (day) => {
    setSelectedDate(day);
    setCurrentMonth(day);
    if (view === 'month') {
      if (isMobile()) {
        setDayDrawerOpen(true);
      } else {
        setView('day');
      }
    } else {
      setView('day');
    }
  };

  const goToday = () => {
    const t = new Date();
    setCurrentMonth(t);
    setSelectedDate(t);
  };

  const shiftSelectedDate = (days) => {
    const d = addDays(selectedDate, days);
    setSelectedDate(d);
    setCurrentMonth(d);
  };

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['taskCompletionsAll'] });
    queryClient.invalidateQueries({ queryKey: ['household-pending-completions'] });
    queryClient.invalidateQueries({ queryKey: ['household-children'] });
    queryClient.invalidateQueries({ queryKey: ['tasksAll'] });
  };

  const VIEW_OPTIONS = [
    { key: 'month', label: 'Month' },
    { key: 'week', label: 'Week' },
    { key: 'day', label: 'Day' },
  ];

  return (
    <div className="flex flex-col min-h-full">
      <div className="flex-1 flex flex-col">
        <div className="p-2 md:p-0 lg:grid lg:grid-cols-[1fr_320px] lg:gap-4 lg:items-start">

          {/* Calendar grid card */}
          <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
            <div className="flex items-center gap-2 px-3 pt-3 pb-2 flex-wrap">
              {view === 'month' && (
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
                  <Button variant="outline" size="sm" className="h-8 text-xs px-2.5 shrink-0 ml-1"
                    onClick={goToday}>
                    Today
                  </Button>
                </div>
              )}
              <div className={cn('flex rounded-lg border p-0.5 gap-0.5', view !== 'month' && 'ml-auto')}>
                {VIEW_OPTIONS.map(({ key, label }) => (
                  <button
                    key={key}
                    onClick={() => setView(key)}
                    className={cn(
                      'px-2.5 py-1 text-xs font-medium rounded-md transition-colors',
                      view === key
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {view === 'month' && (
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
                trips={trips}
                onTripClick={(trip) => { setBannerTrip(trip); setTripSheetOpen(true); }}
              />
            )}
            {view === 'week' && (
              <div className="px-3 pb-3">
                <CalendarWeekView
                  selectedDate={selectedDate}
                  onSelectDay={handleDaySelect}
                  mealEntries={mealEntries}
                  tasks={tasks}
                  taskCompletions={allCompletions}
                  calendarEvents={calendarEvents}
                  trips={trips}
                  childColors={childColors}
                  childProfiles={childProfiles}
                  onPrev={() => shiftSelectedDate(-7)}
                  onNext={() => shiftSelectedDate(7)}
                  onToday={goToday}
                />
              </div>
            )}
            {view === 'day' && (
              <div className="px-3 pb-3">
                <CalendarDayView
                  selectedDate={selectedDate}
                  onSelectDay={handleDaySelect}
                  mealEntries={mealEntries}
                  tasks={tasks}
                  taskCompletions={allCompletions}
                  calendarEvents={calendarEvents}
                  trips={trips}
                  childColors={childColors}
                  childProfiles={childProfiles}
                  onPrev={() => shiftSelectedDate(-1)}
                  onNext={() => shiftSelectedDate(1)}
                  onToday={goToday}
                  onAction={invalidateAll}
                />
              </div>
            )}
          </div>

          {/* Day detail sidebar — desktop */}
          <div className="hidden lg:block mt-0">
            <CalendarCard standalone selectedDate={selectedDate} />
          </div>
        </div>
      </div>

      {/* Mobile bottom sheet */}
      <MobileBottomSheet
        open={dayDrawerOpen}
        onClose={() => setDayDrawerOpen(false)}
        selectedDate={selectedDate}
        onPrevDay={() => { const d = addDays(selectedDate, -1); setSelectedDate(d); setCurrentMonth(d); }}
        onNextDay={() => { const d = addDays(selectedDate, 1); setSelectedDate(d); setCurrentMonth(d); }}
      >
        {selectedDate && (
          <CalendarCard
            standalone
            selectedDate={selectedDate}
            onSelectedDateChange={(d) => { setSelectedDate(d); setCurrentMonth(d); }}
          />
        )}
      </MobileBottomSheet>

      {/* Trip detail sheet — opened from multi-day banner clicks */}
      {bannerTrip && (
        <TripDetailSheet
          open={tripSheetOpen}
          onOpenChange={(o) => { setTripSheetOpen(o); if (!o) setBannerTrip(null); }}
          trip={bannerTrip}
          onTripUpdated={() => {
            queryClient.invalidateQueries({ queryKey: ['trips'] });
            queryClient.invalidateQueries({ queryKey: ['calendarEvents'] });
          }}
        />
      )}
    </div>
  );
}
