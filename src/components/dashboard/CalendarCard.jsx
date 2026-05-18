import React, { useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useProfile } from '@/contexts/ProfileContext';
import { calendarEventsAPI } from '@/api/calendarEvents';
import { calendarPreferencesAPI } from '@/api/calendarPreferences';
import { childProfilesAPI } from '@/api/childProfiles';
import { tasksAPI } from '@/api/tasks';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/pages/utils';
import {
  format, startOfWeek, endOfWeek,
  startOfMonth, endOfMonth,
  eachDayOfInterval, isToday, startOfDay, isBefore, isSameMonth
} from 'date-fns';
import { cn } from '@/lib/utils';

function taskAppearsOnDay(task, day) {
  if (task.due_date) {
    const s = typeof task.due_date === 'string' ? task.due_date.slice(0, 10) : format(new Date(task.due_date), 'yyyy-MM-dd');
    return s === format(day, 'yyyy-MM-dd');
  }
  const today = startOfDay(new Date());
  const dayStart = startOfDay(day);
  if (isBefore(dayStart, today)) return false;
  const { reset_mode, frequency } = task;
  if (reset_mode === 'instant') return false;
  if (frequency === 'always_available' || reset_mode === 'daily') return true;
  if (reset_mode === 'weekly') {
    const weekStart = startOfWeek(today, { weekStartsOn: 0 });
    const weekEnd = endOfWeek(today, { weekStartsOn: 0 });
    return !isBefore(dayStart, weekStart) && !isBefore(weekEnd, dayStart);
  }
  return false;
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarCard() {
  const navigate = useNavigate();
  const { activeProfile } = useProfile();
  const profileId = activeProfile?.id;

  const { today, monthLabel, calStart, calEnd, weeks, rangeStart, rangeEnd } = useMemo(() => {
    const today = new Date();
    const monthStart = startOfMonth(today);
    const monthEnd = endOfMonth(today);
    const calStart = startOfWeek(monthStart, { weekStartsOn: 0 });
    const calEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
    const allDays = eachDayOfInterval({ start: calStart, end: calEnd });
    const weeks = [];
    for (let i = 0; i < allDays.length; i += 7) weeks.push(allDays.slice(i, i + 7));
    return {
      today,
      monthLabel: format(today, 'MMMM yyyy'),
      calStart,
      calEnd,
      weeks,
      rangeStart: format(calStart, 'yyyy-MM-dd'),
      rangeEnd: format(calEnd, 'yyyy-MM-dd'),
    };
  }, []);

  const { data: preferences } = useQuery({
    queryKey: ['calendarPreferences', profileId],
    queryFn: () => calendarPreferencesAPI.getPreferences(profileId),
    enabled: !!profileId,
    staleTime: 60000,
  });

  const { data: childProfiles = [] } = useQuery({
    queryKey: ['childProfiles', profileId],
    queryFn: () => childProfilesAPI.getChildProfiles(profileId),
    enabled: !!profileId,
    staleTime: 60000,
  });

  const { data: calendarEvents = [] } = useQuery({
    queryKey: ['calendarEvents', profileId, rangeStart, rangeEnd],
    queryFn: () => calendarEventsAPI.getEventsForRange(profileId, rangeStart, rangeEnd),
    enabled: !!profileId,
    staleTime: 30000,
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks', profileId],
    queryFn: () => tasksAPI.getTasks(profileId),
    enabled: !!profileId,
    staleTime: 30000,
  });

  const childColors = useMemo(() => {
    const existing = preferences?.child_colors || {};
    if (Object.keys(existing).length > 0) return existing;
    return calendarPreferencesAPI.assignColorsToChildren(childProfiles, {});
  }, [preferences?.child_colors, childProfiles]);

  const getDayItems = useCallback((day) => {
    const dateStr = format(day, 'yyyy-MM-dd');
    const items = [];
    calendarEvents
      .filter(e => e.event_date === dateStr)
      .slice(0, 3)
      .forEach(e => items.push({ label: e.title || 'Event', color: e.color || '#10b981' }));
    tasks
      .filter(t => taskAppearsOnDay(t, day))
      .slice(0, Math.max(0, 3 - items.length))
      .forEach(t => items.push({ label: t.title || 'Task', color: childColors[t.assigned_to_child_id] || '#3b82f6' }));
    return items.slice(0, 3);
  }, [calendarEvents, tasks, childColors]);

  const handleDayClick = (day) => {
    navigate(createPageUrl('Calendar'), { state: { selectedDate: format(day, 'yyyy-MM-dd') } });
  };

  return (
    <Card className="shadow-sm border-slate-200">
      <CardHeader className="flex flex-row items-center justify-between pb-2 pt-3 px-4">
        <div>
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Calendar</p>
          <p className="text-sm font-semibold text-slate-700 leading-tight">{monthLabel}</p>
        </div>
        <Button
          variant="link"
          className="text-[10px] p-0 h-auto text-sky-blue font-medium"
          onClick={() => navigate(createPageUrl('Calendar'))}
        >
          View all
        </Button>
      </CardHeader>

      <CardContent className="px-3 pb-3 pt-0">
        <div className="grid grid-cols-7 mb-1">
          {DOW.map((d, i) => (
            <div key={i} className="text-center text-[9px] font-medium text-slate-400 pb-1">
              {d.slice(0, 2)}
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-px">
          {weeks.map((week, wi) => (
            <div key={wi} className="grid grid-cols-7 gap-px">
              {week.map((day) => {
                const items = getDayItems(day);
                const todayDay = isToday(day);
                const inMonth = isSameMonth(day, today);
                return (
                  <div
                    key={day.toISOString()}
                    onClick={() => handleDayClick(day)}
                    className={cn(
                      'relative flex flex-col min-h-[72px] p-1 cursor-pointer border rounded transition-colors hover:bg-slate-50 overflow-hidden',
                      todayDay ? 'bg-sky-50 border-sky-200' : inMonth ? 'bg-white border-slate-100' : 'bg-slate-50/50 border-slate-100'
                    )}
                  >
                    <span className={cn(
                      'text-[10px] font-semibold leading-none w-4 h-4 flex items-center justify-center rounded-full shrink-0',
                      todayDay ? 'bg-sky-500 text-white' : inMonth ? 'text-slate-600' : 'text-slate-300'
                    )}>
                      {format(day, 'd')}
                    </span>
                    <div className="flex flex-col gap-px mt-1 w-full">
                      {items.map((item, i) => (
                        <div
                          key={i}
                          className="rounded px-0.5 py-px"
                          style={{ backgroundColor: item.color + '22', borderLeft: `2px solid ${item.color}` }}
                        >
                          <span
                            className="block text-[8px] font-medium leading-tight truncate"
                            style={{ color: item.color }}
                          >
                            {item.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
