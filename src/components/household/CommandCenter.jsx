import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { format, addDays } from 'date-fns';
import {
  Plus, Star, Check, Plane, Users, Sunrise, Sun, Moon, CircleDot,
  ShoppingCart, ClipboardCheck, CalendarDays, ChevronRight, Check as CheckIcon, X, Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { useProfile } from '@/contexts/ProfileContext';
import { childProfilesAPI } from '@/api/childProfiles';
import { tasksAPI } from '@/api/tasks';
import { taskCompletionsAPI } from '@/api/taskCompletions';
import { calendarEventsAPI } from '@/api/calendarEvents';
import { mealPlanEntriesAPI } from '@/api/mealPlanEntries';
import { rewardsAPI } from '@/api/rewards';
import { tripsAPI } from '@/api/trips';
import { taskAppearsOnDay } from '@/utils/taskSchedule';
import { useHouseholdPeople } from '@/hooks/useHouseholdPeople';
import { supabase } from '@/api/supabaseClient';
import { householdListsAPI } from '@/api/householdLists';
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown';
import { TaskDialog } from '@/components/children/TaskDialog';
import EventDialog from '@/components/calendar/EventDialog';
import ChildAvatar from '@/components/children/ChildAvatar';

// Per-person accent colors, assigned deterministically (no purple/violet).
const PERSON_COLORS = ['#0f5e57', '#1d6fb8', '#b4470f', '#3d7a3d', '#b81d5e', '#8a6d0f', '#14507f', '#3d4a47'];

const TIME_ORDER = ['morning', 'afternoon', 'evening', 'anytime'];
const TIME_META = {
  morning: { label: 'Morning', icon: Sunrise },
  afternoon: { label: 'Afternoon', icon: Sun },
  evening: { label: 'Evening', icon: Moon },
  anytime: { label: 'Anytime', icon: CircleDot },
};

function personColor(key, index) {
  let hash = 0;
  const s = String(key || index);
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return PERSON_COLORS[hash % PERSON_COLORS.length];
}

function fmtTime(t) {
  if (!t) return null;
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hr = h % 12 === 0 ? 12 : h % 12;
  return m ? `${hr}:${String(m).padStart(2, '0')} ${ampm}` : `${hr} ${ampm}`;
}

function mealName(entry) {
  return entry.custom_meal_name || entry.meal_recipes?.name || '';
}

export default function CommandCenter() {
  const { activeProfile } = useProfile();
  const householdName = activeProfile?.household_name || activeProfile?.display_name || 'Our Family';
  const navigate = useNavigate();
  const profileId = activeProfile?.id;
  const queryClient = useQueryClient();

  const [selectedDay, setSelectedDay] = useState(() => new Date());
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [processingKey, setProcessingKey] = useState(null);

  const days = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, i) => addDays(today, i));
  }, []);
  const weekStart = format(days[0], 'yyyy-MM-dd');
  const weekEnd = format(days[6], 'yyyy-MM-dd');
  const selectedStr = format(selectedDay, 'yyyy-MM-dd');

  const { data: children = [] } = useQuery({
    queryKey: ['command-children', profileId],
    queryFn: () => childProfilesAPI.getChildProfiles(profileId),
    enabled: !!profileId,
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['command-tasks', profileId],
    queryFn: () => tasksAPI.getAllTasks(profileId),
    enabled: !!profileId,
  });

  const { data: events = [] } = useQuery({
    queryKey: ['command-events', profileId, weekStart],
    queryFn: () => calendarEventsAPI.getEventsForRange(profileId, weekStart, weekEnd),
    enabled: !!profileId,
  });

  const { data: meals = [] } = useQuery({
    queryKey: ['command-meals', profileId, weekStart],
    queryFn: () => mealPlanEntriesAPI.getEntriesForRange(profileId, weekStart, weekEnd),
    enabled: !!profileId,
  });

  const { data: rewards = [] } = useQuery({
    queryKey: ['command-rewards', profileId],
    queryFn: () => rewardsAPI.getRewards(profileId),
    enabled: !!profileId,
  });

  const { data: householdPeople } = useHouseholdPeople(profileId);
  const adults = useMemo(() => {
    const list = [];
    if (householdPeople?.owner?.userId) list.push({ ...householdPeople.owner, name: householdPeople.owner.name || 'You' });
    if (householdPeople?.member?.userId) list.push({ ...householdPeople.member, name: householdPeople.member.name || 'Adult' });
    return list;
  }, [householdPeople]);

  // Kid completions + adult completions + skips for the visible week
  const { data: weekState } = useQuery({
    queryKey: ['command-week-state', profileId, weekStart, children.map(c => c.id).join(',')],
    queryFn: async () => {
      const [kidLists, adultComps, skips] = await Promise.all([
        Promise.all(
          children.map(child =>
            fetchKidCompletions(profileId, child.id, weekStart, weekEnd)
          )
        ),
        taskCompletionsAPI.getAdultCompletions(profileId, weekStart, weekEnd),
        tasksAPI.getSkips(profileId, weekStart, weekEnd),
      ]);
      return { kidCompletions: kidLists.flat(), adultCompletions: adultComps, skips };
    },
    enabled: !!profileId,
  });

  const kidCompletions = weekState?.kidCompletions || [];
  const adultCompletions = weekState?.adultCompletions || [];
  const skips = weekState?.skips || [];

  // ----- lookups ------------------------------------------------------------

  const getKidCompletion = (taskId, kidId, dateStr) =>
    kidCompletions
      .filter(c => c.task_id === taskId && c.child_profile_id === kidId &&
        c.submitted_at && format(new Date(c.submitted_at), 'yyyy-MM-dd') === dateStr)
      .sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at))[0] || null;

  const isAdultDone = (taskId, userId, dateStr) =>
    adultCompletions.some(c => c.task_id === taskId && c.adult_user_id === userId &&
      c.completed_date === dateStr);

  const isKidSkipped = (taskId, kidId, dateStr) =>
    skips.some(s => s.task_id === taskId && s.child_profile_id === kidId && s.skip_date === dateStr);
  const isAdultSkipped = (taskId, userId, dateStr) =>
    skips.some(s => s.task_id === taskId && s.adult_user_id === userId && s.skip_date === dateStr);

  // ----- actions ------------------------------------------------------------

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['command-week-state', profileId] });
    queryClient.invalidateQueries({ queryKey: ['command-tasks', profileId] });
    queryClient.invalidateQueries({ queryKey: ['household-children', profileId] });
  };

  const checkOffKid = async (task, kid) => {
    const key = `${task.id}-${kid.id}`;
    setProcessingKey(key);
    try {
      await taskCompletionsAPI.awardStarsDirectly(kid.id, task.star_reward || 1, 'Checked off by parent', task.id);
      refresh();
    } catch (err) {
      console.error('Error checking off task:', err);
    } finally {
      setProcessingKey(null);
    }
  };

  const checkOffAdult = async (task, adult) => {
    const key = `${task.id}-adult-${adult.userId}`;
    setProcessingKey(key);
    try {
      await taskCompletionsAPI.checkOffAdult(task.id, profileId, adult.userId, 'Checked off by parent');
      refresh();
    } catch (err) {
      console.error('Error checking off task:', err);
    } finally {
      setProcessingKey(null);
    }
  };

  const handleEventSave = async (data) => {
    if (data._isTrip) {
      await tripsAPI.createTrip(profileId, data);
    } else {
      await calendarEventsAPI.createEvent(profileId, data);
    }
    queryClient.invalidateQueries({ queryKey: ['command-events', profileId] });
  };

  // ----- derived ------------------------------------------------------------

  const colorOf = (key, index) => personColor(key, index);

  const people = useMemo(() => [
    ...children.map((c, i) => ({
      key: c.id, kind: 'kid', person: c, name: c.display_name || c.child_name,
      color: colorOf(c.id, i),
    })),
    ...adults.map((a, i) => ({
      key: `adult:${a.userId}`, kind: 'adult', person: a, name: a.name,
      color: colorOf(`adult:${a.userId}`, children.length + i),
    })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [children, adults]);

  const eventsOnDay = (dateStr) => (events || []).filter(e => e.event_date === dateStr);
  const sharedEvents = (dateStr) => eventsOnDay(dateStr).filter(e => !e.assigned_to_child_id);
  const dinner = (dateStr) => {
    const entry = (meals || []).find(m => m.scheduled_date === dateStr && m.meal_type === 'dinner');
    return entry ? mealName(entry) : '';
  };

  const grabTasks = useMemo(
    () => tasks.filter(t => t.up_for_grabs && !t.due_date && taskAppearsOnDay(t, selectedDay)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, selectedStr]
  );

  const tasksForPerson = (p, dateStr) =>
    tasks.filter(t => !t.up_for_grabs && taskAppearsOnDay(t, new Date(dateStr + 'T00:00:00')) && (
      p.kind === 'kid'
        ? (t.assignments || []).some(a => a.child_profile_id === p.person.id)
        : (t.adult_assignments || []).some(a => a.adult_user_id === p.person.userId)
    ));

  const goalForKid = (kid) => {
    const balance = kid.stars_balance || 0;
    const candidates = (rewards || [])
      .filter(r => r.star_cost > balance)
      .filter(r => !r.assigned_to_child_id || r.assigned_to_child_id === kid.id);
    if (candidates.length === 0) return null;
    const goal = candidates.reduce((a, b) => (a.star_cost <= b.star_cost ? a : b));
    return { title: goal.title, cost: goal.star_cost, balance };
  };

  const pendingKidStars = (kidId) =>
    kidCompletions.filter(c => c.child_profile_id === kidId && c.status === 'pending')
      .reduce((sum, c) => sum + (c.stars_earned || 0), 0);

  // ----- bottom panels: Needs your OK / Grocery / Coming up -------------------

  const { data: pendingApprovals = [] } = useQuery({
    queryKey: ['command-pending-approvals', profileId, children.map(c => c.id).join(',')],
    queryFn: async () => {
      const ids = (children || []).map(c => c.id);
      if (ids.length === 0) return [];
      const { data, error } = await supabase
        .from('task_completions')
        .select(`
          *,
          tasks (id, title, star_reward),
          child_profiles (id, child_name, display_name, avatar_url)
        `)
        .eq('status', 'pending')
        .in('child_profile_id', ids);
      if (error) throw error;
      return data || [];
    },
    enabled: !!profileId,
  });

  const { data: groceryList } = useQuery({
    queryKey: ['command-grocery-list', profileId],
    queryFn: () => householdListsAPI.getOrCreateGroceryList(profileId),
    enabled: !!profileId,
  });

  const { data: groceryItems = [] } = useQuery({
    queryKey: ['household-list-items', groceryList?.id],
    queryFn: () => householdListsAPI.getItems(groceryList.id),
    enabled: !!groceryList?.id,
  });

  const groceryOpenCount = groceryItems.filter(i => !i.is_checked).length;
  const nextGroceryItems = groceryItems.filter(i => !i.is_checked).slice(0, 6);

  const [groceryBusy, setGroceryBusy] = useState(false);

  const onToggleGroceryItem = async (item) => {
    setGroceryBusy(true);
    try {
      await householdListsAPI.toggleItem(item.id, !item.is_checked);
      queryClient.invalidateQueries({ queryKey: ['household-list-items', groceryList?.id] });
    } finally {
      setGroceryBusy(false);
    }
  };

  // "Coming up": events in the next 7 days that haven't happened yet
  const upcomingEvents = useMemo(() => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const endStr = format(addDays(new Date(), 7), 'yyyy-MM-dd');
    return (events || [])
      .filter(e => e.event_date > todayStr && e.event_date <= endStr)
      .sort((a, b) => a.event_date.localeCompare(b.event_date) || (a.start_time || '').localeCompare(b.start_time || ''))
      .slice(0, 6);
  }, [events]);

  const approveApproval = async (completion) => {
    setProcessingKey(`approval-${completion.id}`);
    try {
      await taskCompletionsAPI.approveCompletion(completion.id);
      queryClient.invalidateQueries({ queryKey: ['command-pending-approvals', profileId] });
      queryClient.invalidateQueries({ queryKey: ['household-pending-completions'] });
      refresh();
    } catch (err) {
      console.error('Error approving completion:', err);
    } finally {
      setProcessingKey(null);
    }
  };

  const rejectApproval = async (completion) => {
    setProcessingKey(`approval-${completion.id}`);
    try {
      await taskCompletionsAPI.rejectCompletion(completion.id);
      queryClient.invalidateQueries({ queryKey: ['command-pending-approvals', profileId] });
      queryClient.invalidateQueries({ queryKey: ['household-pending-completions'] });
      refresh();
    } catch (err) {
      console.error('Error declining completion:', err);
    } finally {
      setProcessingKey(null);
    }
  };


  // ----- render helpers -----------------------------------------------------

  const renderTaskRow = (p, task, dateStr) => {
    const kid = p.kind === 'kid' ? p.person : null;
    const adult = p.kind === 'adult' ? p.person : null;
    let done = false;
    let isPending = false;
    let skipped = false;
    if (kid) {
      const completion = getKidCompletion(task.id, kid.id, dateStr);
      done = !!completion;
      isPending = completion?.status === 'pending';
      skipped = isKidSkipped(task.id, kid.id, dateStr);
    } else {
      done = isAdultDone(task.id, adult.userId, dateStr);
      skipped = isAdultSkipped(task.id, adult.userId, dateStr);
    }
    const key = `${task.id}-${p.key}-${dateStr}`;
    const isProcessing = processingKey === key;
    const canCheck = !done && !skipped && dateStr >= format(new Date(), 'yyyy-MM-dd');
    const stars = task.star_reward || 1;

    return (
      <div key={key}>
        <div className="text-[11px] font-bold uppercase tracking-wide" style={{ color: '#3d4a47' }}>
          {TIME_META[task.time_of_day || 'anytime'].label}
        </div>
        <button
          onClick={() => {
            if (!canCheck || isProcessing) return;
            if (kid) checkOffKid(task, kid); else checkOffAdult(task, adult);
          }}
          disabled={!canCheck || isProcessing}
          className={cn(
            'flex items-center gap-2.5 w-full bg-white rounded-xl px-3 py-2.5 min-h-[44px] text-left transition-colors',
            canCheck && 'hover:border-slate-400 border border-transparent',
            (done || skipped) && 'opacity-70'
          )}
        >
          <span
            className={cn(
              'flex-none w-[22px] h-[22px] rounded-md border-2 flex items-center justify-center text-sm text-white',
            )}
            style={{
              borderColor: p.color,
              backgroundColor: done ? p.color : '#ffffff',
            }}
          >
            {(done || skipped) && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
          </span>
          <span className={cn('flex-1 text-sm text-slate-900', (done || skipped) && 'line-through text-slate-400')}>
            {task.title}
          </span>
          {kid && stars > 0 && (
            <span className="text-xs text-slate-500 flex-none">
              {done ? (isPending ? 'Waiting for OK' : 'Done') : `${stars} star${stars !== 1 ? 's' : ''}`}
            </span>
          )}
          {!kid && done && <span className="text-xs text-slate-500 flex-none">Done</span>}
          {skipped && !done && <span className="text-xs text-slate-500 flex-none">Skipped</span>}
        </button>
      </div>
    );
  };

  const MemberCard = ({ p }) => {
    const dateStr = selectedStr;
    const isKid = p.kind === 'kid';
    const dayEvents = eventsOnDay(dateStr).filter(e => e.assigned_to_child_id === p.key);
    const dayTasks = tasksForPerson(p, dateStr)
      .slice()
      .sort((a, b) => TIME_ORDER.indexOf(a.time_of_day || 'anytime') - TIME_ORDER.indexOf(b.time_of_day || 'anytime'));
    const goal = isKid ? goalForKid(p.person) : null;
    const pendingStars = isKid ? pendingKidStars(p.person.id) : 0;

    const sub = isKid
      ? `${p.person.stars_balance || 0} stars${pendingStars > 0 ? ` · ${pendingStars} pending` : ''}`
      : 'Parent';

    return (
      <div
        className="flex-none w-[264px] rounded-2xl p-3 flex flex-col gap-2 snap-start"
        style={{ backgroundColor: `${p.color}14` }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-[17px] truncate" style={{ color: p.color }}>{p.name}</span>
          <span className="text-sm font-semibold text-slate-600 flex-none">{sub}</span>
        </div>

        {dayEvents.length === 0 ? (
          <div className="px-2.5 py-2 text-sm text-slate-500">No appointments</div>
        ) : dayEvents.map(e => (
          <div
            key={e.id}
            className="bg-white rounded-lg px-2.5 py-2 flex gap-2.5 text-sm"
            style={{ borderLeft: `4px solid ${p.color}` }}
          >
            <span className="text-slate-500 w-16 flex-none">{e.all_day ? 'All day' : fmtTime(e.start_time) || ''}</span>
            <span className="font-semibold text-slate-900 flex items-center gap-1 min-w-0">
              {e.trip_id && <Plane className="w-3.5 h-3.5 text-amber-500 flex-none" />}
              <span className="truncate">{e.title}</span>
            </span>
          </div>
        ))}

        {dayTasks.map(task => renderTaskRow(p, task, dateStr))}

        {goal && (
          <div className="mt-auto bg-white rounded-xl px-3 py-2.5 text-[13px]">
            <div className="flex items-center justify-between gap-2">
              <b className="text-slate-900 flex items-center gap-1 min-w-0">
                <Star className="w-3 h-3 text-amber-500 fill-amber-500 flex-none" />
                <span className="truncate">Goal: {goal.title}</span>
              </b>
              <span className="text-slate-500 flex-none">{goal.balance} of {goal.cost}</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full mt-1.5 overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{ backgroundColor: p.color, width: `${Math.min(100, Math.round((goal.balance / goal.cost) * 100))}%` }}
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  const GrabChip = ({ task }) => (
    <span className="text-sm">
      <b>{task.title}</b>, {task.star_reward || 1} star{(task.star_reward || 1) !== 1 ? 's' : ''}
    </span>
  );

  const shared = sharedEvents(selectedStr);
  const dinnerText = dinner(selectedStr);
  const heading = format(selectedDay, 'EEEE, MMMM d');

  if (!profileId) return null;

  return (
    <div className="space-y-5">
      {/* Header row — household name, always-today date, actions, account avatar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold text-slate-900 leading-tight">{householdName}</h1>
          <p className="text-slate-500 text-sm mt-0.5">{format(new Date(), 'EEEE, MMMM d')}</p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            onClick={() => setEventDialogOpen(true)}
            className="bg-[#2b8179] hover:bg-[#236e67] text-white font-semibold"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Add event
          </Button>
          <Button
            variant="outline"
            onClick={() => setTaskDialogOpen(true)}
            className="text-[#2b8179] border-[#2b8179] font-semibold"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Add task
          </Button>
          <UserAvatarDropdown size={48} />
        </div>
      </div>

      {/* Week strip */}
      <section className="bg-white rounded-2xl p-3.5">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {days.map(day => {
            const dateStr = format(day, 'yyyy-MM-dd');
            const on = dateStr === selectedStr;
            const dayEvents = eventsOnDay(dateStr);
            const dinnerShort = dinner(dateStr);
            return (
              <button
                key={dateStr}
                onClick={() => setSelectedDay(day)}
                aria-pressed={on}
                className={cn(
                  'flex flex-col gap-1.5 items-stretch text-left rounded-xl p-2 transition-all min-w-0',
                  on ? 'border-2' : 'border-2'
                )}
                style={{
                  borderColor: on ? '#2b8179' : '#dde4e2',
                  backgroundColor: on ? '#eaf5f2' : '#ffffff',
                }}
              >
                <span className="text-[13px] text-slate-900 truncate">
                  <b>{dateStr === format(new Date(), 'yyyy-MM-dd') ? 'Today' : format(day, 'EEE')}</b>{' '}
                  <span className="text-slate-500">{format(day, 'd')}</span>
                </span>
                {dayEvents.slice(0, 2).map(e => {
                  const who = people.find(p => p.key === e.assigned_to_child_id);
                  const c = who?.color || '#3d4a47';
                  return (
                    <span key={e.id} className="text-[11px] truncate text-slate-700" style={{ borderLeft: `3px solid ${c}`, paddingLeft: 5 }}>
                      {e.trip_id ? <Plane className="w-3 h-3 inline mr-0.5 text-amber-500" /> : null}
                      {e.all_day ? e.title : `${fmtTime(e.start_time) || ''} ${e.title}`.trim()}
                    </span>
                  );
                })}
                <span className="text-[11px] text-slate-500 truncate mt-auto pt-1">
                  {dinnerShort || 'No dinner yet'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Tasks header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900">{heading}</h2>
        {grabTasks.length > 0 && (
          <span className="text-sm text-slate-600">
            <b>Up for grabs:</b>{' '}
            {grabTasks.map((t, i) => (
              <span key={t.id}>{i > 0 && ', '}<GrabChip task={t} /></span>
            ))}
          </span>
        )}
      </div>

      {/* Everyone / Dinner line */}
      <div className="rounded-xl px-3.5 py-2.5 text-sm" style={{ backgroundColor: '#e9eceb' }}>
        <b>Everyone:</b>{' '}
        {shared.length > 0
          ? shared.map(e => `${e.title}${e.all_day ? '' : ` at ${fmtTime(e.start_time) || ''}`}`).join(', ')
          : 'Nothing shared'}
        {'  ·  '}
        <b>Dinner:</b> {dinnerText || 'Not planned'}
      </div>

      {/* Member cards — one row, scrolls sideways */}
      <div
        aria-label="Family members, scroll sideways"
        tabIndex={0}
        className="flex gap-3 overflow-x-auto overscroll-x-contain pb-3 snap-x"
      >
        {people.map(p => <MemberCard key={p.key} p={p} />)}
        {people.length === 0 && (
          <div className="w-full text-center py-10 text-slate-400">
            <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            Add family members on the Profiles page to see their day here.
          </div>
        )}
      </div>

      {/* Bottom panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* Needs your OK */}
        <section className="bg-white rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <ClipboardCheck className="w-4 h-4 text-[#2b8179]" />
            <h3 className="font-semibold text-slate-900">Needs your OK</h3>
            {pendingApprovals.length > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {pendingApprovals.length > 9 ? '9+' : pendingApprovals.length}
              </span>
            )}
          </div>
          {pendingApprovals.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">All caught up — nothing waiting for your approval.</p>
          ) : (
            <div className="space-y-2">
              {pendingApprovals.slice(0, 5).map(c => {
                const busy = processingKey === `approval-${c.id}`;
                return (
                  <div key={c.id} className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/60 p-2.5">
                    <ChildAvatar child={c.child_profiles || {}} size="sm" className="!w-8 !h-8 text-[10px] shadow-none" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {c.child_profiles?.display_name || c.child_profiles?.child_name || 'Kid'} · {c.tasks?.title || 'Task'}
                      </p>
                      <span className="text-xs font-semibold text-amber-600 flex items-center gap-0.5">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                        {c.stars_earned}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-none">
                      <Button
                        size="icon" variant="outline" className="h-8 w-8 border-green-200 text-green-600 hover:bg-green-50"
                        disabled={busy} onClick={() => approveApproval(c)}
                      >
                        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckIcon className="w-4 h-4" />}
                      </Button>
                      <Button
                        size="icon" variant="outline" className="h-8 w-8 border-red-200 text-red-500 hover:bg-red-50"
                        disabled={busy} onClick={() => rejectApproval(c)}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Grocery */}
        <section className="bg-white rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-[#2b8179]" />
              <h3 className="font-semibold text-slate-900">Grocery</h3>
            </div>
            <button
              onClick={() => navigate('/Family?tab=lists')}
              className="text-xs text-[#2b8179] font-medium flex items-center"
            >
              {groceryOpenCount > 0 ? `${groceryOpenCount} to buy` : 'Open lists'}
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {nextGroceryItems.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">
              Nothing to buy. Add items on the Lists page.
            </p>
          ) : (
            <div className="space-y-1">
              {nextGroceryItems.map(item => (
                <button
                  key={item.id}
                  onClick={() => onToggleGroceryItem(item)}
                  disabled={groceryBusy}
                  className="flex items-center gap-2.5 w-full rounded-lg px-2 py-1.5 text-left hover:bg-slate-50 transition-colors"
                >
                  <span className="flex-none w-[20px] h-[20px] rounded-md border-2 border-slate-300 bg-white" />
                  <span className="flex-1 text-sm text-slate-900 min-w-0 truncate">
                    {item.title}
                    {item.quantity && <span className="text-slate-400 ml-1.5">{item.quantity}</span>}
                  </span>
                </button>
              ))}
              {groceryOpenCount > nextGroceryItems.length && (
                <p className="text-xs text-slate-400 pt-1 pl-2">
                  + {groceryOpenCount - nextGroceryItems.length} more on the Lists page
                </p>
              )}
            </div>
          )}
        </section>

        {/* Coming up */}
        <section className="bg-white rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <CalendarDays className="w-4 h-4 text-[#2b8179]" />
            <h3 className="font-semibold text-slate-900">Coming up</h3>
          </div>
          {upcomingEvents.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">Nothing in the next 7 days.</p>
          ) : (
            <div className="space-y-1.5">
              {upcomingEvents.map(e => {
                const who = people.find(p => p.key === e.assigned_to_child_id);
                const c = who?.color || '#3d4a47';
                const dayLabel = format(new Date(e.event_date + 'T00:00:00'), 'EEE d');
                return (
                  <div key={e.id} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5" style={{ borderLeft: `3px solid ${c}` }}>
                    <span className="text-xs text-slate-500 w-12 flex-none">{dayLabel}</span>
                    <span className="text-sm text-slate-900 truncate flex items-center gap-1 min-w-0">
                      {e.trip_id && <Plane className="w-3.5 h-3.5 text-amber-500 flex-none" />}
                      {e.title}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Dialogs */}
      <TaskDialog
        isOpen={taskDialogOpen}
        onClose={() => { setTaskDialogOpen(false); refresh(); }}
        profileId={profileId}
      />
      <EventDialog
        open={eventDialogOpen}
        onOpenChange={setEventDialogOpen}
        defaultDate={selectedStr}
        childProfiles={children}
        onSave={handleEventSave}
      />
    </div>
  );
}

async function fetchKidCompletions(profileId, kidId, weekStart, weekEnd) {
  const { data, error } = await supabase
    .from('task_completions')
    .select('id, task_id, child_profile_id, status, stars_earned, submitted_at')
    .eq('child_profile_id', kidId)
    .gte('submitted_at', weekStart)
    .lte('submitted_at', weekEnd + 'T23:59:59')
    .order('submitted_at', { ascending: false })
    .limit(300);
  if (error) throw error;
  return data || [];
}
