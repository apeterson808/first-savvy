import { useMemo, useRef, useState } from 'react';
import { format, isSameDay, isToday, addDays, startOfDay, startOfWeek } from 'date-fns';
import { Check, ChevronRight, Clock, Plane, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { taskAppearsOnDay } from '@/utils/taskSchedule';
import { toast } from 'sonner';
import { taskCompletionsAPI } from '@/api/taskCompletions';

const MEAL_ICONS = { breakfast: '🌅', lunch: '☀️', dinner: '🍽' };

// Everything scheduled on one day: trips, events, meals, chores, completions.
function getDayData(day, { mealEntries, tasks, taskCompletions, calendarEvents }) {
  const dateStr = format(day, 'yyyy-MM-dd');
  const dayEvents = calendarEvents.filter(e => e.event_date === dateStr);
  const tripEvents = dayEvents.filter(e => e.trip_id);
  const nonTripEvents = dayEvents.filter(e => !e.trip_id);
  const dayMeals = mealEntries.filter(e => (e.scheduled_date || '').startsWith(dateStr));
  const dayTasks = tasks.filter(t => taskAppearsOnDay(t, day));
  const dayCompletions = taskCompletions.filter(c =>
    c.submitted_at && format(new Date(c.submitted_at), 'yyyy-MM-dd') === dateStr
  );
  return { dateStr, tripEvents, nonTripEvents, dayMeals, dayTasks, dayCompletions };
}

// The stacked list of items for a single day (trips, events, meals, chores).
function DayItems({ data, trips, childColors, childProfiles, compact = false }) {
  const { tripEvents, nonTripEvents, dayMeals, dayTasks, dayCompletions } = data;
  const hasAnything = nonTripEvents.length > 0 || dayMeals.length > 0 || dayTasks.length > 0;
  const textSize = compact ? 'text-xs' : 'text-sm';

  if (!hasAnything && tripEvents.length === 0) {
    return <p className={cn(textSize, 'text-muted-foreground/60 py-0.5')}>Nothing planned</p>;
  }

  return (
    <div className="space-y-1.5">
      {tripEvents.map(e => {
        const trip = trips.find(t => t.id === e.trip_id);
        const color = e.color || '#f59e0b';
        return (
          <div key={`t-${e.id}`} className="flex items-center gap-2">
            <Plane className="w-3.5 h-3.5 shrink-0" style={{ color }} />
            <span className={cn('truncate font-medium', textSize)} style={{ color }}>
              {trip?.name || e.title || 'Trip'}
            </span>
          </div>
        );
      })}
      {nonTripEvents.map(e => (
        <div key={e.id} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: e.color || '#10b981' }} />
          <span className={cn('text-foreground truncate', textSize)}>{e.title}</span>
          {!e.all_day && e.start_time && (
            <span className="text-xs text-muted-foreground shrink-0 flex items-center gap-0.5">
              <Clock className="w-3 h-3" />{e.start_time}
            </span>
          )}
        </div>
      ))}
      {dayMeals.map(m => (
        <div key={m.id} className="flex items-center gap-2">
          <span className="shrink-0">{MEAL_ICONS[m.meal_type] || '🍴'}</span>
          <span className={cn('text-foreground font-medium truncate', textSize)}>
            {m.meal_recipes?.name || m.custom_meal_name || 'Meal'}
          </span>
          <span className="text-xs text-muted-foreground capitalize shrink-0">{m.meal_type}</span>
        </div>
      ))}
      {dayTasks.map(task => {
        const assignees = ((task.assignments || task.task_assignments || []))
          .map(a => childProfiles.find(c => c.id === a.child_profile_id))
          .filter(Boolean);
        const pendingCount = dayCompletions.filter(
          c => assignees.some(a => a.id === c.child_profile_id) && c.status === 'pending'
        ).length;
        return (
          <div key={task.id} className="flex items-center gap-2">
            <div
              className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center text-white text-[8px] font-bold overflow-hidden"
              style={{ backgroundColor: childColors[assignees[0]?.id] || '#3b82f6' }}
            >
              {assignees[0]?.avatar_url
                ? <img src={assignees[0].avatar_url} alt="" className="w-full h-full object-cover" />
                : (assignees[0]?.display_name || assignees[0]?.child_name || '?').charAt(0).toUpperCase()}
            </div>
            <span className={cn('truncate', textSize, pendingCount > 0 && 'font-medium')}>{task.title}</span>
            {pendingCount > 0 && (
              <span className="text-[10px] font-bold min-w-[14px] h-[14px] px-1 bg-red-500 text-white rounded-full flex items-center justify-center shrink-0">
                {pendingCount}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

// One row per day: date gutter on the left, events / meals / chores on the right.
function DayRows({
  days, selectedDate, onSelectDay,
  mealEntries, tasks, calendarEvents, trips,
  childColors, childProfiles, taskCompletions,
}) {
  return (
    <div className="divide-y">
      {days.map((day) => {
        const data = getDayData(day, { mealEntries, tasks, taskCompletions, calendarEvents });
        const isSelected = isSameDay(day, selectedDate);

        return (
          <div
            key={data.dateStr}
            className={cn(
              'flex gap-3 px-3 py-3 cursor-pointer transition-colors',
              isSelected ? 'bg-primary/5' : 'hover:bg-muted/30'
            )}
            onClick={() => onSelectDay(day)}
          >
            <div className="shrink-0 w-14 text-center pt-0.5">
              <p className={cn(
                'text-[11px] uppercase font-medium leading-none',
                isToday(day) ? 'text-primary' : 'text-muted-foreground'
              )}>
                {format(day, 'EEE')}
              </p>
              <p className={cn(
                'text-lg font-bold w-9 h-9 flex items-center justify-center rounded-full mx-auto mt-1',
                isToday(day) ? 'bg-primary text-primary-foreground' : 'text-foreground'
              )}>
                {format(day, 'd')}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">{format(day, 'MMM')}</p>
            </div>

            <div className="flex-1 min-w-0 pt-0.5">
              <DayItems
                data={data}
                trips={trips}
                childColors={childColors}
                childProfiles={childProfiles}
              />
            </div>

            <ChevronRight className="w-4 h-4 text-muted-foreground/40 self-center shrink-0" />
          </div>
        );
      })}
    </div>
  );
}

function ViewHeader({ label, todayLabel, isTodayShown, onPrev, onNext, onToday }) {
  return (
    <div className="flex items-center justify-between px-1 pb-2">
      <span className="text-sm font-semibold text-foreground select-none">
        {label}
        {isTodayShown && todayLabel}
      </span>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onPrev} aria-label="Previous">
          <ChevronRight className="w-4 h-4 rotate-180" />
        </Button>
        {!isTodayShown && (
          <Button variant="outline" size="sm" className="h-8 text-xs px-2.5" onClick={onToday}>Today</Button>
        )}
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onNext} aria-label="Next">
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

// Per-kid chore rows: pending submissions get approve/decline,
// anything not yet done can be marked done by the parent directly.
function DayChores({ day, tasks, completions, childProfiles, childColors, onAction }) {
  const [processingId, setProcessingId] = useState(null);
  const dateStr = format(day, 'yyyy-MM-dd');
  const dayTasks = tasks.filter(t => taskAppearsOnDay(t, day));

  if (dayTasks.length === 0) return null;

  const handleApprove = async (completion) => {
    setProcessingId(completion.id);
    try {
      await taskCompletionsAPI.approveCompletion(completion.id);
      toast.success('Approved');
      if (onAction) onAction();
    } catch (err) {
      toast.error(err.message || 'Failed to approve');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDecline = async (completion) => {
    setProcessingId(completion.id);
    try {
      await taskCompletionsAPI.rejectCompletion(completion.id);
      toast.success('Declined');
      if (onAction) onAction();
    } catch (err) {
      toast.error(err.message || 'Failed to decline');
    } finally {
      setProcessingId(null);
    }
  };

  const handleMarkDone = async (task, kid) => {
    setProcessingId(`${task.id}-${kid.id}`);
    try {
      await taskCompletionsAPI.awardStarsDirectly(
        kid.id,
        task.star_reward || 0,
        `Marked done by parent: ${task.title}`
      );
      toast.success(`Marked "${task.title}" done for ${kid.display_name || kid.child_name}`);
      if (onAction) onAction();
    } catch (err) {
      toast.error(err.message || 'Failed to mark done');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="px-3 py-3 border-t">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">Chores</p>
      <div className="space-y-1.5">
        {dayTasks.map(task => {
          const assignments = task.assignments || task.task_assignments || [];
          const kids = assignments
            .map(a => childProfiles.find(c => c.id === a.child_profile_id))
            .filter(Boolean);
          const targets = kids.length > 0 ? kids : [null];
          return targets.map(kid => {
            const comps = kid
              ? completions.filter(c => c.task_id === task.id && c.child_profile_id === kid.id)
              : completions.filter(c => c.task_id === task.id);
            const pending = comps.find(c =>
              c.status === 'pending' && c.submitted_at &&
              format(new Date(c.submitted_at), 'yyyy-MM-dd') === dateStr
            );
            const done = comps.find(c => {
              if (c.status !== 'approved') return false;
              const stamp = c.reviewed_at || c.submitted_at;
              return stamp && format(new Date(stamp), 'yyyy-MM-dd') === dateStr;
            });
            const busy = pending
              ? processingId === pending.id
              : processingId === `${task.id}-${kid?.id || 'any'}`;

            return (
              <div
                key={`${task.id}-${kid?.id || 'any'}`}
                className="flex items-center gap-2.5 p-2 rounded-lg border bg-white"
              >
                <div
                  className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-white text-[10px] font-bold overflow-hidden"
                  style={{ backgroundColor: kid ? (childColors[kid.id] || '#3b82f6') : '#94a3b8' }}
                >
                  {kid?.avatar_url
                    ? <img src={kid.avatar_url} alt="" className="w-full h-full object-cover" />
                    : (kid?.display_name || kid?.child_name || '?').charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground truncate">
                    {kid && <span className="font-medium">{kid.display_name || kid.child_name}</span>}
                    {kid && <span className="text-muted-foreground"> · </span>}
                    {task.title}
                  </p>
                </div>
                {(task.star_reward || 0) > 0 && (
                  <span className="text-xs font-semibold text-amber-600 shrink-0">
                    {task.star_reward}★
                  </span>
                )}
                {pending ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      size="icon" variant="outline"
                      className="h-7 w-7 border-green-200 text-green-600 hover:bg-green-50"
                      disabled={busy}
                      onClick={() => handleApprove(pending)}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      size="icon" variant="outline"
                      className="h-7 w-7 border-red-200 text-red-500 hover:bg-red-50"
                      disabled={busy}
                      onClick={() => handleDecline(pending)}
                    >
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ) : done ? (
                  <span className="flex items-center gap-1 text-xs font-semibold text-green-600 shrink-0">
                    <Check className="w-3.5 h-3.5" /> Done
                  </span>
                ) : (
                  <Button
                    variant="outline" size="sm"
                    className="h-7 text-xs px-2.5 shrink-0"
                    disabled={busy}
                    onClick={() => handleMarkDone(task, kid)}
                  >
                    Mark done
                  </Button>
                )}
              </div>
            );
          });
        })}
      </div>
    </div>
  );
}

// Week view: seven columns in a row on desktop; on phone, an iPhone-style
// week strip up top with the selected day's agenda (and chore actions) below.
export default function CalendarWeekView({
  selectedDate, onSelectDay, onOpenDay,
  mealEntries, tasks, taskCompletions,
  calendarEvents, trips,
  childColors, childProfiles,
  onPrev, onNext, onToday, onAction,
}) {
  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 0 });
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  );
  const end = days[6];
  const sameMonth = format(weekStart, 'MMM') === format(end, 'MMM');
  const day = startOfDay(selectedDate);
  const dataArgs = { mealEntries, tasks, taskCompletions, calendarEvents };

  // Swipe left/right on the mobile card moves between weeks.
  const touchStartX = useRef(null);
  const handleTouchStart = (e) => { touchStartX.current = e.touches[0].clientX; };
  const handleTouchEnd = (e) => {
    if (touchStartX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) > 60) (dx < 0 ? onNext : onPrev)();
  };

  return (
    <div>
      <ViewHeader
        label={`${format(weekStart, 'MMM d')} – ${format(end, sameMonth ? 'd' : 'MMM d, yyyy')}`}
        isTodayShown={false}
        onPrev={onPrev}
        onNext={onNext}
        onToday={onToday}
      />

      {/* Desktop: seven vertical day columns in one row */}
      <div className="hidden lg:grid grid-cols-7 rounded-xl border bg-card overflow-hidden">
        {days.map((dayCol, i) => {
          const data = getDayData(dayCol, dataArgs);
          const selected = isSameDay(dayCol, selectedDate);
          return (
            <div
              key={data.dateStr}
              onClick={() => onOpenDay && onOpenDay(dayCol)}
              className={cn(
                'flex flex-col min-h-[280px] cursor-pointer transition-colors',
                i > 0 && 'border-l',
                selected ? 'bg-primary/5' : 'hover:bg-muted/30'
              )}
            >
              <div className="pt-2.5 pb-2 text-center border-b shrink-0">
                <p className={cn(
                  'text-[10px] uppercase font-medium tracking-wide',
                  isToday(dayCol) ? 'text-primary' : 'text-muted-foreground'
                )}>
                  {format(dayCol, 'EEE')}
                </p>
                <p className={cn(
                  'text-sm font-bold w-7 h-7 mx-auto mt-1 flex items-center justify-center rounded-full',
                  isToday(dayCol)
                    ? 'bg-primary text-primary-foreground'
                    : selected ? 'text-primary' : 'text-foreground'
                )}>
                  {format(dayCol, 'd')}
                </p>
              </div>
              <div className="flex-1 p-1.5 overflow-hidden">
                <DayItems
                  data={data}
                  trips={trips}
                  childColors={childColors}
                  childProfiles={childProfiles}
                  compact
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Mobile: compact week strip with the selected day's details below */}
      <div
        className="lg:hidden rounded-xl border bg-card overflow-hidden"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="grid grid-cols-7 gap-1 p-1.5 border-b">
          {days.map((dayCol) => {
            const data = getDayData(dayCol, dataArgs);
            const selected = isSameDay(dayCol, selectedDate);
            const hasItems = data.tripEvents.length > 0 || data.nonTripEvents.length > 0 ||
              data.dayMeals.length > 0 || data.dayTasks.length > 0;
            const indicatorColors = [
              ...data.tripEvents.map(e => e.color || '#f59e0b'),
              ...data.nonTripEvents.map(e => e.color || '#10b981'),
              ...data.dayMeals.map(() => '#f59e0b'),
              ...data.dayTasks.map(t => {
                const a = (t.assignments || t.task_assignments || [])[0];
                return childColors[a?.child_profile_id] || '#3b82f6';
              }),
            ].slice(0, 3);
            return (
              <button
                key={data.dateStr}
                onClick={() => onSelectDay(dayCol)}
                className={cn(
                  'flex flex-col items-center gap-0.5 py-1.5 rounded-lg transition-colors',
                  selected ? 'bg-primary/10' : 'active:bg-muted'
                )}
              >
                <span className={cn(
                  'text-[10px] uppercase font-medium leading-none',
                  isToday(dayCol) ? 'text-primary' : 'text-muted-foreground'
                )}>
                  {format(dayCol, 'EEEEE')}
                </span>
                <span className={cn(
                  'text-sm font-bold w-7 h-7 flex items-center justify-center rounded-full',
                  isToday(dayCol)
                    ? 'bg-primary text-primary-foreground'
                    : selected ? 'bg-foreground text-background' : 'text-foreground'
                )}>
                  {format(dayCol, 'd')}
                </span>
                <span className="flex items-center gap-0.5 h-1.5">
                  {hasItems && indicatorColors.map((c, i) => (
                    <span key={i} className="w-1 h-1 rounded-full" style={{ backgroundColor: c }} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>

        <div className="px-3 py-2.5 border-b flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground font-medium leading-none">
              {format(day, 'EEEE')}
            </p>
            <p className="text-sm font-semibold mt-0.5 leading-none">{format(day, 'MMMM d')}</p>
          </div>
          {isToday(day) && <span className="text-xs font-medium text-primary">Today</span>}
        </div>

        <div className="px-3 py-2.5">
          <DayItems
            data={getDayData(day, dataArgs)}
            trips={trips}
            childColors={childColors}
            childProfiles={childProfiles}
          />
        </div>

        <DayChores
          day={day}
          tasks={tasks}
          completions={taskCompletions}
          childProfiles={childProfiles}
          childColors={childColors}
          onAction={onAction}
        />
      </div>
    </div>
  );
}

// Single-day view — the household "today" screen for the selected date.
export function CalendarDayView({
  selectedDate, onSelectDay,
  mealEntries, tasks, taskCompletions,
  calendarEvents, trips,
  childColors, childProfiles,
  onPrev, onNext, onToday, onAction,
}) {
  const day = startOfDay(selectedDate);
  const isTodayShown = isToday(day);

  return (
    <div>
      <ViewHeader
        label={format(day, 'EEEE, MMMM d')}
        todayLabel={<span className="ml-2 text-xs font-medium text-primary">Today</span>}
        isTodayShown={isTodayShown}
        onPrev={onPrev}
        onNext={onNext}
        onToday={onToday}
      />
      <div className="rounded-xl border bg-card overflow-hidden">
        <DayRows
          days={[day]}
          selectedDate={selectedDate}
          onSelectDay={onSelectDay}
          mealEntries={mealEntries}
          tasks={tasks}
          taskCompletions={taskCompletions}
          calendarEvents={calendarEvents}
          trips={trips}
          childColors={childColors}
          childProfiles={childProfiles}
        />
        <DayChores
          day={day}
          tasks={tasks}
          completions={taskCompletions}
          childProfiles={childProfiles}
          childColors={childColors}
          onAction={onAction}
        />
      </div>
    </div>
  );
}
