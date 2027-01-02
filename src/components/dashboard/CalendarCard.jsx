import React, { useState, useMemo, useCallback } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useProfile } from '@/contexts/ProfileContext';
import { calendarEventsAPI } from '@/api/calendarEvents';
import { calendarPreferencesAPI } from '@/api/calendarPreferences';
import { childProfilesAPI } from '@/api/childProfiles';
import { tasksAPI } from '@/api/tasks';
import { taskCompletionsAPI } from '@/api/taskCompletions';
import { mealPlanEntriesAPI } from '@/api/mealPlanEntries';
import { mealRecipesAPI } from '@/api/mealRecipes';
import { tripsAPI } from '@/api/trips';
import { supabase } from '@/api/supabaseClient';
import { useHouseholdPeople } from '@/hooks/useHouseholdPeople';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/pages/utils';
import { format, addDays, subDays, startOfDay, isBefore, isAfter, startOfWeek, endOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import DayDetailPanel from '@/components/calendar/DayDetailPanel';
import MealPlannerSheet from '@/components/calendar/MealPlannerSheet';
import EventDialog from '@/components/calendar/EventDialog';
import TaskManagerSheet from '@/components/calendar/TaskManagerSheet';

function taskAppearsOnDay(task, day) {
  if (task.due_date) {
    const s = typeof task.due_date === 'string' ? task.due_date.slice(0, 10) : format(new Date(task.due_date), 'yyyy-MM-dd');
    return s === format(day, 'yyyy-MM-dd');
  }
  const today = startOfDay(new Date());
  const dayStart = startOfDay(day);
  if (isBefore(dayStart, today)) return false;
  const { reset_mode, frequency } = task;
  if (frequency === 'always_available' || reset_mode === 'daily') return true;
  if (reset_mode === 'weekly') {
    const weekStart = startOfWeek(today, { weekStartsOn: 0 });
    const weekEnd = endOfWeek(today, { weekStartsOn: 0 });
    return !isBefore(dayStart, weekStart) && !isBefore(weekEnd, dayStart);
  }
  return false;
}

export default function CalendarCard({ standalone = false, initialDate = null, selectedDate: controlledDate = null, onSelectedDateChange = null }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { activeProfile } = useProfile();
  const profileId = activeProfile?.id;

  const [internalDate, setInternalDate] = useState(initialDate ? startOfDay(initialDate) : startOfDay(new Date()));
  const selectedDate = controlledDate ? startOfDay(controlledDate) : internalDate;
  const setSelectedDate = (d) => {
    setInternalDate(d);
    onSelectedDateChange?.(d);
  };
  const [mealSheetOpen, setMealSheetOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState(null);
  const [taskSheetOpen, setTaskSheetOpen] = useState(false);
  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);

  const dateStr = format(selectedDate, 'yyyy-MM-dd');
  const rangeStart = format(subDays(selectedDate, 1), 'yyyy-MM-dd');
  const rangeEnd = format(addDays(selectedDate, 1), 'yyyy-MM-dd');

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

  const { data: householdPeople } = useHouseholdPeople(profileId);
  const adults = useMemo(() => {
    const list = [];
    if (householdPeople?.owner?.userId) list.push({ ...householdPeople.owner, name: householdPeople.owner.name || 'You' });
    if (householdPeople?.member?.userId) list.push({ ...householdPeople.member, name: householdPeople.member.name || 'Adult' });
    return list;
  }, [householdPeople]);

  const { data: calendarEvents = [] } = useQuery({
    queryKey: ['calendarEvents', profileId, dateStr, dateStr],
    queryFn: () => calendarEventsAPI.getEventsForRange(profileId, dateStr, dateStr),
    enabled: !!profileId,
    staleTime: 30000,
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks', profileId],
    queryFn: () => tasksAPI.getTasks(profileId),
    enabled: !!profileId,
    staleTime: 30000,
  });

  const { data: taskCompletions = [] } = useQuery({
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
            .limit(100);
          return data || [];
        })
      );
      return results.flat();
    },
    enabled: !!profileId && childProfiles.length > 0,
    staleTime: 30000,
  });

  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 0 });
  const weekEnd = endOfWeek(selectedDate, { weekStartsOn: 0 });
  const weekStartStr = format(weekStart, 'yyyy-MM-dd');
  const weekEndStr = format(weekEnd, 'yyyy-MM-dd');

  const { data: mealEntries = [] } = useQuery({
    queryKey: ['mealPlanEntries', profileId, weekStartStr, weekEndStr],
    queryFn: () => mealPlanEntriesAPI.getEntriesForRange(profileId, weekStartStr, weekEndStr),
    enabled: !!profileId,
    staleTime: 30000,
  });

  const { data: recipes = [] } = useQuery({
    queryKey: ['mealRecipes', profileId],
    queryFn: () => mealRecipesAPI.getRecipes(profileId),
    enabled: !!profileId,
    staleTime: 60000,
  });

  const { data: trips = [] } = useQuery({
    queryKey: ['trips', profileId],
    queryFn: () => tripsAPI.getTrips(profileId),
    enabled: !!profileId,
    staleTime: 60000,
  });

  const childColors = useMemo(() => {
    const existing = preferences?.child_colors || {};
    if (Object.keys(existing).length > 0) return existing;
    return calendarPreferencesAPI.assignColorsToChildren(childProfiles, {});
  }, [preferences?.child_colors, childProfiles]);

  const dayTasks = useMemo(
    () => tasks.filter(t => taskAppearsOnDay(t, selectedDate)),
    [tasks, selectedDate]
  );

  const addMealEntry = useMutation({
    mutationFn: (data) => mealPlanEntriesAPI.createEntry(profileId, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mealPlanEntries', profileId] }),
  });

  const updateMealEntry = useMutation({
    mutationFn: ({ id, data }) => mealPlanEntriesAPI.updateEntry(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mealPlanEntries', profileId] }),
  });

  const removeMealEntry = useMutation({
    mutationFn: (id) => mealPlanEntriesAPI.deleteEntry(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mealPlanEntries', profileId] }),
  });

  const createRecipe = useMutation({
    mutationFn: (data) => mealRecipesAPI.createRecipe(profileId, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mealRecipes', profileId] }),
  });

  const updateRecipe = useMutation({
    mutationFn: ({ id, data }) => mealRecipesAPI.updateRecipe(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mealRecipes', profileId] }),
  });

  const deleteRecipe = useMutation({
    mutationFn: (id) => mealRecipesAPI.deleteRecipe(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mealRecipes', profileId] }),
  });

  const createEvent = useMutation({
    mutationFn: (data) => calendarEventsAPI.createEvent({ ...data, profile_id: profileId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['calendarEvents', profileId] }),
  });

  const updateEvent = useMutation({
    mutationFn: ({ id, data }) => calendarEventsAPI.updateEvent(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['calendarEvents', profileId] }),
  });

  const deleteEvent = useMutation({
    mutationFn: (id) => calendarEventsAPI.deleteEvent(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['calendarEvents', profileId] }),
  });

  const approveTask = useMutation({
    mutationFn: (completionId) => taskCompletionsAPI.approveCompletion(completionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taskCompletionsAll', profileId] });
      toast.success('Task approved');
    },
  });

  const rejectTask = useMutation({
    mutationFn: (completionId) => taskCompletionsAPI.rejectCompletion(completionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taskCompletionsAll', profileId] });
      toast.success('Task rejected');
    },
  });

  const awardTask = useCallback(async ({ task, child, stars, note }) => {
    try {
      await taskCompletionsAPI.awardStarsDirectly(child.id, stars, note, task.id);
      queryClient.invalidateQueries({ queryKey: ['taskCompletionsAll', profileId] });
      queryClient.invalidateQueries({ queryKey: ['childProfiles'] });
      toast.success('Stars awarded!');
    } catch {
      toast.error('Failed to award stars');
    }
  }, [profileId, queryClient]);

  const isPastDay = isBefore(startOfDay(selectedDate), startOfDay(new Date()));
  const isFutureDay = isAfter(startOfDay(selectedDate), startOfDay(new Date()));
  const isTodaySelected = !isPastDay && !isFutureDay;

  return (
    <Card className="shadow-sm border-slate-200">
      <CardHeader className="pb-2 pt-3 px-4">
        {!standalone && (
          <div className="flex items-start justify-between">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Calendar</p>
            <Button
              variant="link"
              className="text-[10px] p-0 h-auto text-sky-blue font-medium"
              onClick={() => navigate(createPageUrl('Calendar'), { state: { selectedDate: dateStr } })}
            >
              View all
            </Button>
          </div>
        )}
        <div className="flex items-center justify-center gap-2 mt-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-slate-500 hover:text-slate-700 shrink-0"
            onClick={() => setSelectedDate(d => subDays(d, 1))}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <div className="text-center min-w-0">
            {isTodaySelected && (
              <p className="text-[10px] font-semibold text-sky-500 uppercase tracking-wide leading-none mb-0.5">Today</p>
            )}
            <p className="text-sm font-semibold text-slate-700 leading-tight">
              {format(selectedDate, 'EEEE, MMMM d')}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-slate-500 hover:text-slate-700 shrink-0"
            onClick={() => setSelectedDate(d => addDays(d, 1))}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="px-0 pb-3 pt-0">
        <DayDetailPanel
          selectedDate={selectedDate}
          mealEntries={mealEntries}
          tasks={dayTasks}
          taskCompletions={taskCompletions}
          calendarEvents={calendarEvents}
          transactions={[]}
          recipes={recipes}
          childProfiles={childProfiles}
          childColors={childColors}
          showFinancials={false}
          trips={trips}
          onAddMealEntry={(data) => addMealEntry.mutateAsync(data)}
          onUpdateMealEntry={(id, data) => updateMealEntry.mutateAsync({ id, data })}
          onRemoveMealEntry={(id) => removeMealEntry.mutateAsync(id)}
          onCreateRecipe={(data) => createRecipe.mutateAsync(data)}
          onCreateEvent={(data) => createEvent.mutateAsync(data)}
          onUpdateEvent={(id, data) => updateEvent.mutateAsync({ id, data })}
          onDeleteEvent={(id) => deleteEvent.mutateAsync(id)}
          onApproveTask={(id) => approveTask.mutateAsync(id)}
          onRejectTask={(id) => rejectTask.mutateAsync(id)}
          onAwardTask={awardTask}
          onOpenEventDialog={(ev) => { setEditingEvent(ev || null); setEventDialogOpen(true); }}
          onOpenTaskDialog={() => setTaskSheetOpen(true)}
          onTripUpdated={() => queryClient.invalidateQueries({ queryKey: ['trips', profileId] })}
          hideHeader={true}
          sectionHeaderBar={true}
          onMealsBarClick={() => { setEditingMeal(null); setMealSheetOpen(true); }}
          onEditMeal={(entry) => { setEditingMeal(entry); setMealSheetOpen(true); }}
        />

        <EventDialog
          open={eventDialogOpen}
          onOpenChange={(open) => { setEventDialogOpen(open); if (!open) setEditingEvent(null); }}
          event={editingEvent}
          defaultDate={selectedDate}
          childProfiles={childProfiles}
          adults={adults}
          onSave={async (data) => {
            if (editingEvent) {
              await updateEvent.mutateAsync({ id: editingEvent.id, data });
            } else if (data._isTrip) {
              const { _isTrip, ...tripData } = data;
              await tripsAPI.createTrip(profileId, tripData);
              queryClient.invalidateQueries({ queryKey: ['trips', profileId] });
              toast.success('Trip created!');
            } else {
              await createEvent.mutateAsync(data);
            }
          }}
        />

        <TaskManagerSheet
          open={taskSheetOpen}
          onOpenChange={setTaskSheetOpen}
          profileId={profileId}
        />

        <MealPlannerSheet
          open={mealSheetOpen}
          onOpenChange={setMealSheetOpen}
          recipes={recipes}
          selectedDate={selectedDate}
          initialMealType={editingMeal?.meal_type || 'dinner'}
          existingEntry={editingMeal}
          onSaveMeal={async (data) => {
            if (editingMeal?.id) {
              await updateMealEntry.mutateAsync({ id: editingMeal.id, data });
            } else {
              await addMealEntry.mutateAsync(data);
            }
          }}
          onRemoveMeal={async (id) => { await removeMealEntry.mutateAsync(id); }}
          onCreateRecipe={(data) => createRecipe.mutateAsync(data)}
          onUpdateRecipe={(id, data) => updateRecipe.mutateAsync({ id, data })}
          onDeleteRecipe={(id) => deleteRecipe.mutateAsync(id)}
        />
      </CardContent>
    </Card>
  );
}
