import { useMemo, useRef } from 'react';
import { format, isSameDay, isToday, addDays, startOfDay, startOfWeek } from 'date-fns';
import { ChevronRight, Clock, Plane } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { taskAppearsOnDay, getUnfinishedKids } from '@/utils/taskSchedule';

const MEAL_ICONS = { breakfast: '🌅', lunch: '☀️', dinner: '🍽' };

// Distinct item colors on a day, each weighted by how many items share it —
// used to draw the segmented ring around the mobile day numbers.
function getDayColorSegments(day, { mealEntries, calendarEvents }) {
  const dateStr = format(day, 'yyyy-MM-dd');
  const counts = {};
  calendarEvents.filter(e => e.event_date === dateStr).forEach(e => {
    const color = e.color || '#10b981';
    counts[color] = (counts[color] || 0) + 1;
  });
  mealEntries.filter(e => (e.scheduled_date || '').startsWith(dateStr)).forEach(() => {
    const color = '#f59e0b';
    counts[color] = (counts[color] || 0) + 1;
  });
  const total = Object.values(counts).reduce((s, c) => s + c, 0);
  if (total === 0) return [];
  return Object.entries(counts).map(([color, count]) => ({
    color,
    fraction: count / total,
  }));
}

// Conic-gradient ring around a day number, one colored segment per item color.
function DayRing({ segments, selected, children, className }) {
  if (segments.length === 0) {
    return <div className={className}>{children}</div>;
  }
  const stops = [];
  let acc = 0;
  segments.forEach(({ color, fraction }) => {
    const start = acc * 360;
    acc += fraction;
    const end = acc * 360;
    stops.push(`${color} ${start}deg ${end}deg`);
  });
  return (
    <div
      className={cn('rounded-full p-[2px]', className)}
      style={{
        background: `conic-gradient(${stops.join(', ')})`,
        boxShadow: selected ? '0 0 0 2px rgba(0,0,0,0.08)' : undefined,
      }}
    >
      {children}
    </div>
  );
}

// The stacked list of items for a single day (trips, events, meals).
function DayItems({ data, trips, compact = false }) {
  const { tripEvents, nonTripEvents, dayMeals } = data;
  const hasAnything = nonTripEvents.length > 0 || dayMeals.length > 0;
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
    </div>
  );
}

// One row per day: date gutter on the left, events / meals on the right.
function DayRows({
  days, selectedDate, onSelectDay,
  mealEntries, tasks, taskCompletions, calendarEvents, trips,
  childColors, childProfiles,
}) {
  return (
    <div className="divide-y">
      {days.map((day) => {
        const dateStr = format(day, 'yyyy-MM-dd');
        const dayEvents = calendarEvents.filter(e => e.event_date === dateStr);
        const tripEvents = dayEvents.filter(e => e.trip_id);
        const nonTripEvents = dayEvents.filter(e => !e.trip_id);
        const dayMeals = mealEntries.filter(e => (e.scheduled_date || '').startsWith(dateStr));
        const data = { dateStr, tripEvents, nonTripEvents, dayMeals };
        const isSelected = isSameDay(day, selectedDate);
        const showUnfinished = !day || startOfDay(new Date()).getTime() <= startOfDay(day).getTime();
        const unfinishedKids = showUnfinished
          ? getUnfinishedKids(day, tasks, taskCompletions, childProfiles)
          : [];

        return (
          <div
            key={dateStr}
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
              <DayItems data={data} trips={trips} />
            </div>

            {unfinishedKids.length > 0 && (
              <div className="flex items-center gap-0.5 shrink-0 self-center">
                {unfinishedKids.slice(0, 3).map(kid => (
                  <div
                    key={kid.id}
                    className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[9px] font-bold overflow-hidden ring-2 ring-background"
                    style={{ backgroundColor: childColors[kid.id] || '#3b82f6' }}
                  >
                    {kid.avatar_url
                      ? <img src={kid.avatar_url} alt="" className="w-full h-full object-cover" />
                      : (kid.display_name || kid.child_name || '?').charAt(0).toUpperCase()}
                  </div>
                ))}
              </div>
            )}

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

// Week view: seven columns in a row on desktop; on phone, an iPhone-style
// week strip up top with the selected day's agenda below.
export default function CalendarWeekView({
  selectedDate, onSelectDay, onOpenDay, onGoTasks,
  mealEntries, tasks, taskCompletions,
  calendarEvents, trips,
  childColors, childProfiles,
  onPrev, onNext, onToday,
}) {
  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 0 });
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  );
  const end = days[6];
  const sameMonth = format(weekStart, 'MMM') === format(end, 'MMM');
  const day = startOfDay(selectedDate);
  const todayStart = startOfDay(new Date()).getTime();
  const dataArgs = { mealEntries, calendarEvents };

  // Swipe left/right on the mobile card moves between weeks.
  const touchStartX = useRef(null);
  const handleTouchStart = (e) => { touchStartX.current = e.touches[0].clientX; };
  const handleTouchEnd = (e) => {
    if (touchStartX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) > 60) (dx < 0 ? onNext : onPrev)();
  };

  const handleAvatarClick = (e, kid) => {
    e.stopPropagation();
    if (onGoTasks) onGoTasks(kid);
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
          const dateStr = format(dayCol, 'yyyy-MM-dd');
          const dayEvents = calendarEvents.filter(e => e.event_date === dateStr);
          const data = {
            dateStr,
            tripEvents: dayEvents.filter(e => e.trip_id),
            nonTripEvents: dayEvents.filter(e => !e.trip_id),
            dayMeals: mealEntries.filter(e => (e.scheduled_date || '').startsWith(dateStr)),
          };
          const selected = isSameDay(dayCol, selectedDate);
          const showUnfinished = dayCol.getTime() >= todayStart;
          const unfinishedKids = showUnfinished
          ? getUnfinishedKids(dayCol, tasks, taskCompletions, childProfiles)
          : [];
          return (
            <div
              key={dateStr}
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
                <DayItems data={data} trips={trips} compact />
              </div>
              {unfinishedKids.length > 0 && (
                <button
                  type="button"
                  className="flex items-center gap-0.5 px-1.5 pb-1.5 shrink-0"
                  onClick={(e) => handleAvatarClick(e, unfinishedKids[0])}
                  aria-label="Unfinished tasks — open Tasks"
                >
                  {unfinishedKids.slice(0, 3).map(kid => (
                    <div
                      key={kid.id}
                      className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[8px] font-bold overflow-hidden ring-2 ring-background"
                      style={{ backgroundColor: childColors[kid.id] || '#3b82f6' }}
                    >
                      {kid.avatar_url
                        ? <img src={kid.avatar_url} alt="" className="w-full h-full object-cover" />
                        : (kid.display_name || kid.child_name || '?').charAt(0).toUpperCase()}
                    </div>
                  ))}
                </button>
              )}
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
            const segments = getDayColorSegments(dayCol, dataArgs);
            const selected = isSameDay(dayCol, selectedDate);
            const showUnfinished = dayCol.getTime() >= todayStart;
            const unfinishedKids = showUnfinished
              ? getUnfinishedKids(dayCol, tasks, taskCompletions, childProfiles)
              : [];
            return (
              <button
                key={format(dayCol, 'yyyy-MM-dd')}
                onClick={() => onSelectDay(dayCol)}
                className={cn(
                  'flex flex-col items-center gap-1 py-1.5 rounded-lg transition-colors',
                  selected ? 'bg-primary/10' : 'active:bg-muted'
                )}
              >
                <span className={cn(
                  'text-[10px] uppercase font-medium leading-none',
                  isToday(dayCol) ? 'text-primary' : 'text-muted-foreground'
                )}>
                  {format(dayCol, 'EEEEE')}
                </span>
                <DayRing segments={segments} selected={selected}>
                  <span
                    className={cn(
                      'w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold bg-background',
                      isToday(dayCol) && 'bg-primary text-primary-foreground',
                      !isToday(dayCol) && selected && 'text-primary',
                      !isToday(dayCol) && !selected && 'text-foreground'
                    )}
                  >
                    {format(dayCol, 'd')}
                  </span>
                </DayRing>
                {unfinishedKids.length > 0 && (
                  <span
                    className="flex items-center -mt-0.5"
                    role="button"
                    tabIndex={0}
                    aria-label="Unfinished tasks — open Tasks"
                    onClick={(e) => handleAvatarClick(e, unfinishedKids[0])}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleAvatarClick(e, unfinishedKids[0]); }}
                  >
                    {unfinishedKids.slice(0, 2).map(kid => (
                      <span
                        key={kid.id}
                        className="w-4 h-4 rounded-full flex items-center justify-center text-white text-[7px] font-bold overflow-hidden ring-1 ring-background"
                        style={{ backgroundColor: childColors[kid.id] || '#3b82f6' }}
                      >
                        {kid.avatar_url
                          ? <img src={kid.avatar_url} alt="" className="w-full h-full object-cover" />
                          : (kid.display_name || kid.child_name || '?').charAt(0).toUpperCase()}
                      </span>
                    ))}
                  </span>
                )}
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
            data={{
              dateStr: format(day, 'yyyy-MM-dd'),
              tripEvents: calendarEvents.filter(e => e.event_date === format(day, 'yyyy-MM-dd') && e.trip_id),
              nonTripEvents: calendarEvents.filter(e => e.event_date === format(day, 'yyyy-MM-dd') && !e.trip_id),
              dayMeals: mealEntries.filter(e => (e.scheduled_date || '').startsWith(format(day, 'yyyy-MM-dd'))),
            }}
            trips={trips}
          />
        </div>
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
  onPrev, onNext, onToday, onGoTasks,
}) {
  const day = startOfDay(selectedDate);
  const isTodayShown = isToday(day);
  const showUnfinished = day.getTime() >= startOfDay(new Date()).getTime();
  const unfinishedKids = showUnfinished
    ? getUnfinishedKids(day, tasks, taskCompletions, childProfiles)
    : [];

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
        {unfinishedKids.length > 0 && (
          <button
            type="button"
            onClick={() => onGoTasks && onGoTasks(unfinishedKids[0])}
            className="w-full px-3 py-2.5 border-t flex items-center gap-2 text-left hover:bg-muted/30 transition-colors"
          >
            <div className="flex items-center gap-0.5">
              {unfinishedKids.slice(0, 3).map(kid => (
                <div
                  key={kid.id}
                  className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[9px] font-bold overflow-hidden ring-2 ring-background"
                  style={{ backgroundColor: childColors[kid.id] || '#3b82f6' }}
                >
                  {kid.avatar_url
                    ? <img src={kid.avatar_url} alt="" className="w-full h-full object-cover" />
                    : (kid.display_name || kid.child_name || '?').charAt(0).toUpperCase()}
                </div>
              ))}
            </div>
            <span className="text-xs text-muted-foreground">
              {unfinishedKids.length === 1
                ? `${unfinishedKids[0].display_name || unfinishedKids[0].child_name} has unfinished tasks`
                : `${unfinishedKids.length} kids have unfinished tasks`}
              {' — '}<span className="font-medium text-primary">Open Tasks</span>
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
