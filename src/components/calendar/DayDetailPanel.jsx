import React, { useState } from 'react';
import {
  ChefHat, CheckSquare, CalendarDays, DollarSign, Plus,
  Star, ChevronRight, Pencil, Trash2,
  ArrowUpRight, ArrowDownRight, ChevronDown, Check, X, Plane, CheckCircle2
} from 'lucide-react';
import { PICKER_ICON_MAP } from '@/components/common/AppearancePicker';
import { getIconComponent } from '@/components/utils/iconMapper';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { format, parseISO, isSameDay, isBefore, isAfter, startOfDay, startOfWeek, endOfWeek } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/pages/utils';
import MealPickerPanel from './MealPickerPanel';
import TripDetailSheet from './TripDetailSheet';
import { AwardStarsDialog } from '@/components/children/AwardStarsDialog';
import { tripsAPI } from '@/api/trips';
import { toast } from 'sonner';

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];
const MEAL_TYPE_LABELS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };

function getMealDisplay(entries, mealType) {
  return entries.filter(e => e.meal_type === mealType);
}

function ChildTaskRow({ child, tasks, childColor, taskCompletions, onApproveTask, onRejectTask, onAwardTask, isPastDay, isFutureDay, dateStr, selectedDate }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const childId = child?.id;

  const weekStart = format(startOfWeek(selectedDate, { weekStartsOn: 0 }), 'yyyy-MM-dd');
  const weekEnd = format(endOfWeek(selectedDate, { weekStartsOn: 0 }), 'yyyy-MM-dd');

  // Convert a submitted_at timestamp to local YYYY-MM-DD
  const toLocalDate = (ts) => {
    if (!ts) return null;
    return format(new Date(ts), 'yyyy-MM-dd');
  };

  // Completions for this child on this date (using local timezone)
  const childCompletionsToday = taskCompletions.filter(c =>
    c.child_profile_id === childId &&
    toLocalDate(c.submitted_at) === dateStr
  );

  // Completions for this child this week (for weekly tasks, using local timezone)
  const childCompletionsThisWeek = taskCompletions.filter(c => {
    if (c.child_profile_id !== childId) return false;
    const d = toLocalDate(c.submitted_at);
    return d && d >= weekStart && d <= weekEnd;
  });

  const pendingCount = childCompletionsToday.filter(c => c.status === 'pending').length;

  // Count how many distinct tasks have been awarded in their relevant period
  const completedTaskCount = tasks.filter(task => {
    const pool = task.reset_mode === 'weekly' ? childCompletionsThisWeek : childCompletionsToday;
    return pool.some(c => c.task_id === task.id && c.status === 'approved');
  }).length;

  const approvedCount = completedTaskCount;
  const total = tasks.length;

  const initials = (child?.display_name || child?.child_name || '?').charAt(0).toUpperCase();
  const name = child?.display_name || child?.child_name || 'Child';

  const subtitle = isPastDay
    ? approvedCount > 0 ? `${approvedCount}/${total} completed` : 'No completions'
    : isFutureDay
      ? `${total} task${total !== 1 ? 's' : ''}`
      : pendingCount > 0
        ? `${pendingCount} need${pendingCount === 1 ? 's' : ''} approval`
        : completedTaskCount > 0
          ? `${completedTaskCount}/${total} completed`
          : `${total} task${total !== 1 ? 's' : ''}`;

  return (
    <div className="rounded-lg border overflow-hidden">
      <button
        className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-muted/40 transition-colors text-left"
        onClick={() => setOpen(o => !o)}
      >
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
          style={{ backgroundColor: childColor }}
          onClick={e => { e.stopPropagation(); navigate(`/Contacts/family/${childId}`); }}
        >
          {child?.avatar_url ? (
            <img src={child.avatar_url} alt={name} className="w-8 h-8 rounded-full object-cover" />
          ) : initials}
        </div>
        <div className="flex-1 min-w-0">
          <p
            className="text-sm font-medium hover:underline w-fit"
            onClick={e => { e.stopPropagation(); navigate(`/Contacts/family/${childId}`); }}
          >{name}</p>
          <p className={cn('text-xs',
            pendingCount > 0 && !isPastDay && !isFutureDay ? 'text-amber-600 font-medium' :
            completedTaskCount > 0 ? 'text-green-600 font-medium' :
            'text-muted-foreground'
          )}>
            {subtitle}
          </p>
        </div>
        <ChevronDown className={cn('w-4 h-4 text-muted-foreground transition-transform shrink-0', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="border-t divide-y">
          {[...tasks].sort((a, b) => {
            const getCompletionStatus = (task) => {
              const pool = task.reset_mode === 'weekly' ? childCompletionsThisWeek : childCompletionsToday;
              const c = pool
                .filter(c => c.task_id === task.id && c.status === 'approved')
                .sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at))[0];
              const pending = childCompletionsToday
                .filter(c => c.task_id === task.id && c.status === 'pending')
                .sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at))[0];
              if (pending) return 0; // needs approval — top
              if (c) return 2; // awarded — bottom
              return 1; // unstarted — middle
            };
            return getCompletionStatus(a) - getCompletionStatus(b);
          }).map(task => {
            // Find the most recent completion for this task/child in the relevant period
            const periodCompletions = task.reset_mode === 'weekly' ? childCompletionsThisWeek : childCompletionsToday;
            const completionInPeriod = periodCompletions
              .filter(c => c.task_id === task.id && c.status === 'approved')
              .sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at))[0];

            const completionToday = childCompletionsToday
              .filter(c => c.task_id === task.id)
              .sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at))[0];

            const isPending = completionToday?.status === 'pending';
            const isApproved = !!completionInPeriod;
            const isRejected = completionToday?.status === 'rejected' && !isApproved;

            return (
              <div key={task.id} className="flex items-center gap-2 px-3 py-2 bg-muted/20">
                {(() => {
                  const IconComp = task.icon ? (PICKER_ICON_MAP[task.icon] || getIconComponent(task.icon)) : Star;
                  return (
                    <div className="w-6 h-6 rounded-md flex items-center justify-center shrink-0" style={{ backgroundColor: task.color || childColor }}>
                      <IconComp className="w-3.5 h-3.5 text-white" />
                    </div>
                  );
                })()}
                <div className="flex-1 min-w-0">
                  <p className={cn('text-sm truncate', isApproved && 'line-through text-muted-foreground')}>{task.title}</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    {(task.star_reward || task.tasks?.star_reward) > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-xs text-amber-600 font-medium">
                        <Star className="w-3 h-3 fill-amber-500" />{task.star_reward || task.tasks?.star_reward}
                      </span>
                    )}
                    {isApproved && completionToday.reviewerName && (
                      <span className="text-xs text-muted-foreground">
                        by {completionToday.reviewerName}
                      </span>
                    )}
                    {isRejected && completionToday.reviewerName && (
                      <span className="text-xs text-muted-foreground">
                        by {completionToday.reviewerName}
                      </span>
                    )}
                  </div>
                </div>
                {isPending && !isFutureDay ? (
                  <div className="flex gap-1 shrink-0">
                    <Button
                      size="icon"
                      className="h-6 w-6 bg-green-500 hover:bg-green-600"
                      onClick={() => onApproveTask(completionToday.id)}
                    >
                      <Check className="w-3 h-3" />
                    </Button>
                    <Button
                      size="icon"
                      variant="outline"
                      className="h-6 w-6 border-red-300 text-red-500 hover:bg-red-50"
                      onClick={() => onRejectTask(completionToday.id)}
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                ) : isApproved ? (
                  <Badge variant="outline" className="text-xs shrink-0 border-green-300 text-green-600 bg-green-50">
                    Approved
                  </Badge>
                ) : isPastDay && !isRejected ? (
                  <Badge variant="outline" className="text-xs shrink-0">Not done</Badge>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs shrink-0"
                    style={{ color: '#ca8a04' }}
                    onClick={() => onAwardTask({ task, child })}
                  >
                    <Star className="w-3 h-3 mr-1 fill-yellow-500" />
                    Award
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SectionBar({ icon, label, color, onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-center gap-2 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 transition-colors mb-2"
    >
      {React.cloneElement(icon, { className: `w-3.5 h-3.5 shrink-0`, style: { color } })}
      <span className="text-xs font-semibold text-slate-700 tracking-wide">{label}</span>
    </button>
  );
}

function TasksByChildSection({ tasks, taskCompletions, childProfiles, childColors, onApproveTask, onRejectTask, onAwardTask, onNavigateToTasks, isPastDay, isFutureDay, dateStr, selectedDate, sectionHeaderBar }) {
  // Group tasks by assigned child using the `assignments` array from getAllTasks
  const grouped = tasks.reduce((acc, task) => {
    const assignments = task.assignments || task.task_assignments || [];
    assignments.forEach(a => {
      const id = a.child_profile_id;
      if (!acc[id]) acc[id] = [];
      acc[id].push(task);
    });
    return acc;
  }, {});

  return (
    <section>
      {sectionHeaderBar ? (
        <SectionBar
          icon={<CheckSquare />}
          label="Tasks"
          color="#3b82f6"
          onClick={onNavigateToTasks}
        />
      ) : (
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <CheckSquare className="w-4 h-4 text-blue-500" />
            Tasks
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs gap-1"
            onClick={onNavigateToTasks}
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </Button>
        </div>
      )}
      <div className="space-y-2">
        {Object.keys(grouped).length === 0 && (
          <p className="text-sm text-muted-foreground">No tasks</p>
        )}
        {Object.entries(grouped).map(([childId, childTasks]) => {
          const child = childProfiles.find(c => c.id === childId);
          const color = childColors[childId] || '#3b82f6';
          return (
            <ChildTaskRow
              key={childId}
              child={child}
              tasks={childTasks}
              childColor={color}
              taskCompletions={taskCompletions}
              onApproveTask={onApproveTask}
              onRejectTask={onRejectTask}
              onAwardTask={onAwardTask}
              isPastDay={isPastDay}
              isFutureDay={isFutureDay}
              dateStr={dateStr}
              selectedDate={selectedDate}
            />
          );
        })}
      </div>
    </section>
  );
}

export default function DayDetailPanel({
  selectedDate,
  onClose,
  mealEntries = [],
  tasks = [],
  taskCompletions = [],
  calendarEvents = [],
  transactions = [],
  recipes = [],
  childProfiles = [],
  childColors = {},
  showFinancials = true,
  trips = [],
  onAddMealEntry,
  onUpdateMealEntry,
  onRemoveMealEntry,
  onCreateRecipe,
  onApproveTask,
  onRejectTask,
  onAwardTask,
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
  onOpenEventDialog,
  onOpenTaskDialog,
  onTripUpdated,
  hideHeader = false,
  sectionHeaderBar = false,
  onMealsBarClick = null,
}) {
  const navigate = useNavigate();
  const [mealPickerState, setMealPickerState] = useState(null);
  const [awardingContext, setAwardingContext] = useState(null); // { task, child }
  const [tripSheetOpen, setTripSheetOpen] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [completingTripId, setCompletingTripId] = useState(null);

  if (!selectedDate) return null;

  const isPastDay = isBefore(startOfDay(selectedDate), startOfDay(new Date()));
  const isFutureDay = isAfter(startOfDay(selectedDate), startOfDay(new Date()));
  const isTodaySelected = !isPastDay && !isFutureDay;
  const dateStr = format(selectedDate, 'yyyy-MM-dd');

  const dayMeals = mealEntries.filter(e => {
    const d = typeof e.scheduled_date === 'string' ? parseISO(e.scheduled_date) : e.scheduled_date;
    return isSameDay(d, selectedDate);
  });

  const dayTasks = tasks; // already filtered by caller to match this day

  const dayEvents = calendarEvents.filter(e => e.event_date === dateStr);

  // Active trips whose end date has passed — show on today until marked complete
  const overdueTrips = isTodaySelected
    ? trips.filter(t => t.status === 'active' && t.end_date < dateStr)
    : [];

  const handleCompleteTrip = async (trip) => {
    setCompletingTripId(trip.id);
    try {
      await tripsAPI.completeTrip(trip.id);
      toast.success(`"${trip.name}" marked as complete! Kids can now claim their stars.`);
      onTripUpdated?.();
    } catch {
      toast.error('Failed to complete trip');
    } finally {
      setCompletingTripId(null);
    }
  };

  const dayTransactions = transactions.filter(t => t.date === dateStr || t.date?.startsWith(dateStr));

  const dayIncome = dayTransactions.filter(t => t.type === 'income' && t.status === 'posted');
  const dayExpenses = dayTransactions.filter(t => t.type === 'expense' && t.status === 'posted');

  const getChildName = (childId) => {
    const child = childProfiles.find(c => c.id === childId);
    return child?.display_name || child?.child_name || 'Child';
  };

  const getChildColor = (childId) => childColors[childId] || '#3b82f6';

  const handleMealSelect = async (mealType, mealData) => {
    const existing = dayMeals.find(e => e.meal_type === mealType);
    const payload = {
      scheduled_date: dateStr,
      meal_type: mealType,
      recipe_id: mealData.recipe_id || null,
      custom_meal_name: mealData.custom_meal_name || '',
      sides: mealData.sides || [],
    };
    if (existing) {
      await onUpdateMealEntry(existing.id, payload);
    } else {
      await onAddMealEntry(payload);
    }
  };

  return (
    <div className="flex flex-col bg-background">
      {!hideHeader && (
        <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
          <div>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
              {format(selectedDate, 'EEEE')}
            </p>
            <h3 className="font-semibold text-base">{format(selectedDate, 'MMMM d, yyyy')}</h3>
          </div>
        </div>
      )}

      {mealPickerState ? (
        <MealPickerPanel
          date={selectedDate}
          mealType={mealPickerState}
          recipes={recipes}
          existingEntry={dayMeals.find(e => e.meal_type === mealPickerState)}
          onSelect={(data) => handleMealSelect(mealPickerState, data)}
          onCustom={(data) => handleMealSelect(mealPickerState, data)}
          onRemove={async (id) => { await onRemoveMealEntry(id); }}
          onClose={() => setMealPickerState(null)}
          onAddRecipe={onCreateRecipe}
        />
      ) : (
        <div>
          <div className="px-4 py-3 space-y-5">

            {/* Meals */}
            <section>
              {sectionHeaderBar ? (
                <SectionBar
                  icon={<ChefHat />}
                  label="Meals"
                  color="#f59e0b"
                  onClick={onMealsBarClick ?? (() => navigate('/Calendar?tab=meals'))}
                />
              ) : (
                <div className="flex items-center justify-between mb-2">
                  <button
                    onClick={onMealsBarClick ?? (() => navigate('/Calendar?tab=meals'))}
                    className="flex items-center gap-1.5 text-sm font-semibold text-foreground hover:text-primary transition-colors group"
                  >
                    <ChefHat className="w-4 h-4 text-amber-500" />
                    Meals
                    <ChevronRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
                  </button>
                </div>
              )}
              <div className="grid grid-cols-3 gap-2">
                {MEAL_TYPES.filter(t => t !== 'snack').map(mealType => {
                  const entry = dayMeals.find(e => e.meal_type === mealType);
                  const mealName = entry?.meal_recipes?.name || entry?.custom_meal_name;
                  const sides = entry?.sides || [];
                  return (
                    <div
                      key={mealType}
                      className="relative flex flex-col items-start gap-1 p-2.5 rounded-lg border hover:border-primary hover:bg-primary/5 transition-all text-left group cursor-pointer"
                      onClick={() => setMealPickerState(mealType)}
                    >
                      {entry && (
                        <button
                          onClick={(e) => { e.stopPropagation(); onRemoveMealEntry?.(entry.id); }}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-muted hover:bg-destructive hover:text-white flex items-center justify-center transition-colors opacity-0 group-hover:opacity-100"
                          title="Remove meal"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                      <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                        {MEAL_TYPE_LABELS[mealType]}
                      </span>
                      {mealName ? (
                        <>
                          <span className="text-xs font-medium text-foreground line-clamp-2 leading-snug">{mealName}</span>
                          {sides.length > 0 && (
                            <span className="text-[10px] text-muted-foreground leading-tight line-clamp-2">
                              {sides.map(s => s.custom_name).join(', ')}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground/60 italic">Not planned</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Calendar Events */}
            <section>
              {sectionHeaderBar ? (
                <SectionBar
                  icon={<CalendarDays />}
                  label="Events"
                  color="#10b981"
                  onClick={() => { onOpenEventDialog && onOpenEventDialog(null); }}
                />
              ) : (
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <CalendarDays className="w-4 h-4 text-emerald-500" />
                    Events
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={() => { onOpenEventDialog && onOpenEventDialog(null); }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </Button>
                </div>
              )}
              {dayEvents.length === 0 && overdueTrips.length === 0 ? (
                <p className="text-xs text-muted-foreground italic py-1">No events</p>
              ) : (
                <div className="space-y-1.5">
                  {overdueTrips.map(trip => (
                    <div
                      key={`overdue-${trip.id}`}
                      className="flex items-center gap-2.5 p-2.5 rounded-lg border-2 border-amber-300 bg-amber-50 text-left"
                    >
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: trip.color || '#f59e0b' }}
                      >
                        <Plane className="w-3.5 h-3.5 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-medium truncate">{trip.name}</p>
                          <Badge variant="outline" className="text-xs h-4 px-1 border-amber-300 text-amber-700 bg-amber-50 shrink-0">Trip</Badge>
                        </div>
                        <p className="text-xs text-amber-600 font-medium">
                          Ended {format(parseISO(trip.end_date), 'MMM d')} · Needs completion
                        </p>
                      </div>
                      <button
                        onClick={() => handleCompleteTrip(trip)}
                        disabled={completingTripId === trip.id}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-600 text-white transition-colors disabled:opacity-60 shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {completingTripId === trip.id ? 'Saving…' : 'Complete'}
                      </button>
                    </div>
                  ))}
                  {dayEvents.map(event => {
                    const isTrip = !!event.trip_id;
                    const tripData = isTrip ? trips.find(t => t.id === event.trip_id) : null;
                    if (isTrip) {
                      return (
                        <button
                          key={event.id}
                          className="w-full flex items-center gap-2.5 p-2.5 rounded-lg border hover:border-amber-300 bg-amber-50/50 hover:bg-amber-100/60 transition-colors text-left"
                          onClick={() => {
                            if (tripData) {
                              setSelectedTrip(tripData);
                              setTripSheetOpen(true);
                            }
                          }}
                        >
                          <Plane className="w-3.5 h-3.5 shrink-0" style={{ color: event.color || '#f59e0b' }} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-medium truncate">{event.title}</p>
                              <Badge variant="outline" className="text-xs h-4 px-1 border-amber-300 text-amber-700 bg-amber-50 shrink-0">
                                Trip
                              </Badge>
                            </div>
                          </div>
                          {tripData?.stars_enabled && <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />}
                        </button>
                      );
                    }
                    return (
                      <div
                        key={event.id}
                        className="flex items-center gap-2.5 p-2.5 rounded-lg border group hover:border-primary/40 transition-colors"
                      >
                        <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: event.color || '#3b82f6' }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{event.title}</p>
                          {!event.all_day && event.start_time && (
                            <p className="text-xs text-muted-foreground">{event.start_time}{event.end_time ? ` – ${event.end_time}` : ''}</p>
                          )}
                          {event.child_profiles && (
                            <p className="text-xs text-muted-foreground">
                              {event.child_profiles.display_name || event.child_profiles.child_name}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => { onOpenEventDialog && onOpenEventDialog(event); }}
                          >
                            <Pencil className="w-3 h-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-destructive hover:text-destructive"
                            onClick={() => onDeleteEvent(event.id)}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Tasks grouped by child */}
            <TasksByChildSection
              tasks={dayTasks}
              taskCompletions={taskCompletions}
              childProfiles={childProfiles}
              childColors={childColors}
              onApproveTask={onApproveTask}
              onRejectTask={onRejectTask}
              onAwardTask={setAwardingContext}
              onNavigateToTasks={onOpenTaskDialog}
              isPastDay={isPastDay}
              isFutureDay={isFutureDay}
              dateStr={dateStr}
              selectedDate={selectedDate}
              sectionHeaderBar={sectionHeaderBar}
            />

            {/* Financial */}
            {showFinancials && (dayIncome.length > 0 || dayExpenses.length > 0) && (
              <section>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <DollarSign className="w-4 h-4 text-slate-500" />
                    Transactions
                    <Badge variant="secondary" className="text-xs h-5">
                      {dayIncome.length + dayExpenses.length}
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={() => navigate(`${createPageUrl('Banking')}?tab=transactions&date=${dateStr}`)}
                  >
                    View all
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
                <div className="space-y-1">
                  {[...dayIncome, ...dayExpenses].slice(0, 5).map(txn => (
                    <div key={txn.id} className="flex items-center gap-2 p-2 rounded-md hover:bg-muted/50 transition-colors">
                      {txn.type === 'income' ? (
                        <ArrowUpRight className="w-4 h-4 text-green-500 shrink-0" />
                      ) : (
                        <ArrowDownRight className="w-4 h-4 text-red-400 shrink-0" />
                      )}
                      <p className="flex-1 text-xs truncate text-foreground/80">{txn.description || txn.notes || 'Transaction'}</p>
                      <span className={cn(
                        'text-xs font-semibold shrink-0',
                        txn.type === 'income' ? 'text-green-600' : 'text-red-500'
                      )}>
                        {txn.type === 'income' ? '+' : '-'}${Math.abs(txn.amount || 0).toFixed(2)}
                      </span>
                    </div>
                  ))}
                  {dayIncome.length + dayExpenses.length > 5 && (
                    <p className="text-xs text-muted-foreground text-center pt-1">
                      +{dayIncome.length + dayExpenses.length - 5} more
                    </p>
                  )}
                </div>
              </section>
            )}

          </div>
        </div>
      )}

<AwardStarsDialog
        open={!!awardingContext}
        onOpenChange={(open) => { if (!open) setAwardingContext(null); }}
        onAward={async (stars, note) => {
          if (awardingContext && onAwardTask) {
            await onAwardTask({ task: awardingContext.task, child: awardingContext.child, stars, note });
          }
          setAwardingContext(null);
        }}
        task={awardingContext?.task}
        childName={awardingContext?.child?.display_name || awardingContext?.child?.child_name || ''}
      />

      <TripDetailSheet
        open={tripSheetOpen}
        onOpenChange={(open) => { setTripSheetOpen(open); if (!open) setSelectedTrip(null); }}
        trip={selectedTrip}
        onTripUpdated={() => { onTripUpdated?.(); }}
      />
    </div>
  );
}
