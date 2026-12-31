import { useState, useEffect, useCallback, useMemo } from 'react';
import { format } from 'date-fns';
import {
  Check, ClipboardCheck, Star, Users, Sunrise, Sun, Moon,
  CircleDot, Gift, Clock, RotateCcw,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { supabase } from '@/api/supabaseClient';
import { tasksAPI } from '@/api/tasks';
import { taskCompletionsAPI } from '@/api/taskCompletions';
import { taskAppearsOnDay } from '@/utils/taskSchedule';
import { useHouseholdPeople } from '@/hooks/useHouseholdPeople';
import { PICKER_ICON_MAP } from '@/components/common/AppearancePicker';
import ChildAvatar from '@/components/children/ChildAvatar';

const TIME_OF_DAY_ORDER = ['morning', 'afternoon', 'evening', 'anytime'];
const TIME_OF_DAY_META = {
  morning: { label: 'Morning', icon: Sunrise },
  afternoon: { label: 'Afternoon', icon: Sun },
  evening: { label: 'Evening', icon: Moon },
  anytime: { label: 'Anytime', icon: CircleDot },
};

// When each routine window ends and the chore counts as late
const LATE_HOUR = { morning: 12, afternoon: 17, evening: 21, anytime: 24 };

function isLate(task, now) {
  const hour = LATE_HOUR[task.time_of_day] ?? 24;
  if (hour >= 24) return false;
  return now.getHours() >= hour;
}

function todayStr() {
  return format(new Date(), 'yyyy-MM-dd');
}

function rowKey(taskId, personKey) {
  return `${taskId}-${personKey}`;
}

function TaskIconBubble({ task, className = 'w-9 h-9', dimmed = false }) {
  const IconComp = PICKER_ICON_MAP[task.icon] || ClipboardCheck;
  return (
    <div
      className={cn(className, 'rounded-lg flex items-center justify-center flex-shrink-0', dimmed && 'opacity-50')}
      style={{ backgroundColor: task.color || '#52A5CE' }}
    >
      <IconComp className="w-4 h-4 text-white" />
    </div>
  );
}

function AdultAvatar({ person, className }) {
  const initials = (person.name || '?')
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
  if (person.avatarUrl) {
    return (
      <img
        src={person.avatarUrl}
        alt={person.name}
        className={cn('rounded-full object-cover flex-shrink-0', className)}
      />
    );
  }
  return (
    <div className={cn('rounded-full bg-slate-500 text-white flex items-center justify-center font-bold flex-shrink-0', className)}>
      {initials}
    </div>
  );
}

export default function TasksTodayView({ profileId, children = [], tasks = [], onChanged }) {
  const [completions, setCompletions] = useState([]);
  const [adultCompletions, setAdultCompletions] = useState([]);
  const [skips, setSkips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTabId, setActiveTabId] = useState(null); // kid id, 'adult:<uid>', or 'grabs'
  const [processingId, setProcessingId] = useState(null);
  const [showCompleted, setShowCompleted] = useState(false);

  const { data: householdPeople } = useHouseholdPeople(profileId);
  const adults = useMemo(() => {
    const list = [];
    if (householdPeople?.owner?.userId) list.push({ ...householdPeople.owner, userId: householdPeople.owner.userId, name: householdPeople.owner.name || 'You' });
    if (householdPeople?.member?.userId) list.push({ ...householdPeople.member, userId: householdPeople.member.userId, name: householdPeople.member.name || 'Adult' });
    return list;
  }, [householdPeople]);

  const loadCompletions = useCallback(async () => {
    if (!profileId || children.length === 0) {
      setCompletions([]);
      setAdultCompletions([]);
      setSkips([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const weekStart = new Date();
      weekStart.setHours(0, 0, 0, 0);
      weekStart.setDate(weekStart.getDate() - weekStart.getDay());
      const [kidResults, adultComps, skipRows] = await Promise.all([
        Promise.all(
          children.map(child =>
            supabase
              .from('task_completions')
              .select('id, task_id, child_profile_id, status, stars_earned, submitted_at')
              .eq('child_profile_id', child.id)
              .gte('submitted_at', weekStart.toISOString())
              .order('submitted_at', { ascending: false })
              .limit(200)
              .then(({ data, error }) => {
                if (error) throw error;
                return data || [];
              })
          )
        ),
        taskCompletionsAPI.getAdultCompletions(profileId, todayStr(), todayStr()),
        tasksAPI.getSkips(profileId, todayStr(), todayStr()),
      ]);
      setCompletions(kidResults.flat());
      setAdultCompletions(adultComps);
      setSkips(skipRows);
    } catch (err) {
      console.error('Error loading completions:', err);
    } finally {
      setLoading(false);
    }
  }, [profileId, children]);

  useEffect(() => { loadCompletions(); }, [loadCompletions]);

  // ----- lookups -----------------------------------------------------------

  const getKidCompletion = useCallback((taskId, kidId) => {
    const ts = todayStr();
    return (completions || [])
      .filter(c => c.task_id === taskId && c.child_profile_id === kidId &&
        c.submitted_at && format(new Date(c.submitted_at), 'yyyy-MM-dd') === ts)
      .sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at))[0] || null;
  }, [completions]);

  const isKidSkipped = useCallback((taskId, kidId) =>
    skips.some(s => s.task_id === taskId && s.child_profile_id === kidId), [skips]);
  const isAdultSkipped = useCallback((taskId, userId) =>
    skips.some(s => s.task_id === taskId && s.adult_user_id === userId), [skips]);
  const isAdultDone = useCallback((taskId, userId) =>
    adultCompletions.some(c => c.task_id === taskId && c.adult_user_id === userId), [adultCompletions]);

  // ----- actions -----------------------------------------------------------

  const refresh = async () => {
    await loadCompletions();
    if (onChanged) onChanged();
  };

  const withProcessing = async (key, fn) => {
    setProcessingId(key);
    try {
      await fn();
      await refresh();
    } catch (err) {
      console.error('Error updating task:', err);
    } finally {
      setProcessingId(null);
    }
  };

  const checkOffKid = (task, kid) =>
    withProcessing(rowKey(task.id, kid.id), () =>
      taskCompletionsAPI.awardStarsDirectly(kid.id, task.star_reward || 1, 'Checked off by parent', task.id));

  const checkOffAdult = (task, adult) =>
    withProcessing(rowKey(task.id, `adult-${adult.userId}`), () =>
      taskCompletionsAPI.checkOffAdult(task.id, profileId, adult.userId, 'Checked off by parent'));

  const skipKid = (task, kid) =>
    withProcessing(rowKey(task.id, kid.id), () =>
      tasksAPI.skipTaskForDay(task.id, profileId, { childProfileId: kid.id }));

  const skipAdult = (task, adult) =>
    withProcessing(rowKey(task.id, `adult-${adult.userId}`), () =>
      tasksAPI.skipTaskForDay(task.id, profileId, { adultUserId: adult.userId }));

  const unskip = (task, { kid = null, adult = null }) =>
    withProcessing(rowKey(task.id, kid ? kid.id : `adult-${adult.userId}`), () =>
      tasksAPI.unskipTaskForDay(task.id, profileId,
        kid ? { childProfileId: kid.id } : { adultUserId: adult.userId }));

  // ----- derived data ------------------------------------------------------

  const now = new Date();

  const todayTasks = useMemo(
    () => tasks.filter(t => taskAppearsOnDay(t, now)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks]
  );

  const grabTasks = useMemo(
    () => tasks.filter(t => t.up_for_grabs && !t.due_date),
    [tasks]
  );

  const people = useMemo(() => [
    ...children.map(c => ({ key: c.id, kind: 'kid', kid: c, name: c.display_name || c.child_name })),
    ...adults.map(a => ({ key: `adult:${a.userId}`, kind: 'adult', adult: a, name: a.name })),
  ], [children, adults]);

  const activeTab = people.some(p => p.key === activeTabId) || activeTabId === 'grabs'
    ? activeTabId
    : (people[0]?.key ?? null);

  // Build ordered sections for one person: Late first, then morning /
  // afternoon / evening / anytime. Done+skipped rows only included when
  // showCompleted is on.
  const buildSections = (person) => {
    const tasksForPerson = todayTasks.filter(t => !t.up_for_grabs && (
      person.kind === 'kid'
        ? (t.assignments || []).some(a => a.child_profile_id === person.kid.id)
        : (t.adult_assignments || []).some(a => a.adult_user_id === person.adult.userId)
    ));

    const getState = (task) => {
      if (person.kind === 'kid') {
        const completion = getKidCompletion(task.id, person.kid.id);
        return {
          done: !!completion && (completion.status === 'approved' || completion.status === 'pending'),
          isPendingApproval: completion?.status === 'pending',
          skipped: isKidSkipped(task.id, person.kid.id),
        };
      }
      return {
        done: isAdultDone(task.id, person.adult.userId),
        isPendingApproval: false,
        skipped: isAdultSkipped(task.id, person.adult.userId),
      };
    };

    const sections = { late: [], morning: [], afternoon: [], evening: [], anytime: [] };
    tasksForPerson.forEach(task => {
      const state = getState(task);
      if (!showCompleted && (state.done || state.skipped)) return;
      const bucket = !state.done && !state.skipped && isLate(task, now) ? 'late' : (task.time_of_day || 'anytime');
      (sections[bucket] || sections.anytime).push({ task, ...state });
    });
    return sections;
  };

  // ----- row rendering -----------------------------------------------------

  const RowShell = ({ id, task, state, children: content }) => (
    <div
      className={cn(
        'flex items-center gap-3 p-3 rounded-xl border transition-colors',
        (state.done || state.skipped) ? 'border-slate-100 bg-slate-50' : 'bg-white hover:border-slate-300'
      )}
    >
      <div className={cn(
        'w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0',
        state.done ? 'bg-green-500 border-green-500 text-white' : 'border-slate-300 text-transparent'
      )}>
        <Check className="w-3.5 h-3.5" strokeWidth={3} />
      </div>
      <TaskIconBubble task={task} dimmed={state.done || state.skipped} />
      {content}
    </div>
  );

  const KidRow = ({ task, person, state }) => {
    const kid = person.kid;
    const isProcessing = processingId === rowKey(task.id, kid.id);
    return (
      <RowShell id={rowKey(task.id, kid.id)} task={task} state={state}>
        <div className="flex-1 min-w-0">
          <p className={cn(
            'text-sm font-semibold leading-snug truncate',
            (state.done || state.skipped) ? 'text-slate-400 line-through' : 'text-slate-900'
          )}>
            {task.title}
          </p>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <span className="text-xs font-medium text-amber-600 flex items-center gap-0.5">
              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
              {task.star_reward || 1}
            </span>
            {state.isPendingApproval && (
              <span className="text-xs font-medium text-slate-400">Pending approval</span>
            )}
            {state.done && !state.isPendingApproval && (
              <span className="text-xs font-medium text-green-600">Done</span>
            )}
            {state.skipped && (
              <span className="text-xs font-medium text-slate-400">Skipped today</span>
            )}
          </div>
        </div>
        {state.done ? null : state.skipped ? (
          <Button
            size="sm" variant="ghost" disabled={isProcessing}
            onClick={() => unskip(task, { kid })}
            className="h-8 text-xs px-2.5 flex-shrink-0 text-slate-500"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1" /> Undo
          </Button>
        ) : (
          <div className="flex items-center gap-0.5 flex-shrink-0">
            <Button
              size="sm" variant="outline" disabled={isProcessing}
              onClick={() => checkOffKid(task, kid)}
              className="h-8 text-xs px-3"
            >
              Done
            </Button>
            <Button
              size="icon" variant="ghost" disabled={isProcessing}
              onClick={() => skipKid(task, kid)}
              title="Skip for today"
              className="h-8 w-8 text-slate-300 hover:text-slate-600"
            >
              <Clock className="w-4 h-4" />
            </Button>
          </div>
        )}
      </RowShell>
    );
  };

  const AdultRow = ({ task, person, state }) => {
    const adult = person.adult;
    const key = rowKey(task.id, `adult-${adult.userId}`);
    const isProcessing = processingId === key;
    return (
      <RowShell id={key} task={task} state={state}>
        <div className="flex-1 min-w-0">
          <p className={cn(
            'text-sm font-semibold leading-snug truncate',
            (state.done || state.skipped) ? 'text-slate-400 line-through' : 'text-slate-900'
          )}>
            {task.title}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            {state.done && <span className="text-xs font-medium text-green-600">Done</span>}
            {state.skipped && <span className="text-xs font-medium text-slate-400">Skipped today</span>}
          </div>
        </div>
        {state.done ? null : state.skipped ? (
          <Button
            size="sm" variant="ghost" disabled={isProcessing}
            onClick={() => unskip(task, { adult })}
            className="h-8 text-xs px-2.5 flex-shrink-0 text-slate-500"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1" /> Undo
          </Button>
        ) : (
          <div className="flex items-center gap-0.5 flex-shrink-0">
            <Button
              size="sm" variant="outline" disabled={isProcessing}
              onClick={() => checkOffAdult(task, adult)}
              className="h-8 text-xs px-3"
            >
              Done
            </Button>
            <Button
              size="icon" variant="ghost" disabled={isProcessing}
              onClick={() => skipAdult(task, adult)}
              title="Skip for today"
              className="h-8 w-8 text-slate-300 hover:text-slate-600"
            >
              <Clock className="w-4 h-4" />
            </Button>
          </div>
        )}
      </RowShell>
    );
  };

  // Up for Grabs rows: anyone can be credited, so "Done" opens a picker.
  const GrabRow = ({ task }) => (
    <div className="flex items-center gap-3 p-3 rounded-xl border bg-white hover:border-slate-300 transition-colors">
      <div className="w-6 h-6 rounded-full border-2 border-slate-300 flex-shrink-0" />
      <TaskIconBubble task={task} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold leading-snug truncate text-slate-900">{task.title}</p>
        <span className="text-xs font-medium text-amber-600 flex items-center gap-0.5 mt-0.5">
          <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
          {task.star_reward || 1}
        </span>
      </div>
      <Popover>
        <PopoverTrigger asChild>
          <Button size="sm" variant="outline" className="h-8 text-xs px-2.5 flex-shrink-0">
            <Check className="w-3.5 h-3.5 mr-1" /> Claim
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto min-w-[180px] p-2" align="end">
          <p className="text-xs font-medium text-slate-500 px-2 pb-1.5">Who is claiming it?</p>
          {children.map(person => (
            <button
              key={person.id}
              onClick={() => checkOffKid(task, person)}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-100 transition-colors text-left"
            >
              <ChildAvatar child={person} size="sm" className="!w-6 !h-6 text-[9px] shadow-none" />
              <span className="text-sm">{person.display_name || person.child_name}</span>
            </button>
          ))}
          {adults.map(person => (
            <button
              key={person.userId}
              onClick={() => checkOffAdult(task, person)}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-100 transition-colors text-left"
            >
              <AdultAvatar person={person} className="w-6 h-6 text-[9px]" />
              <span className="text-sm">{person.name}</span>
            </button>
          ))}
        </PopoverContent>
      </Popover>
    </div>
  );

  // ----- sections / columns ------------------------------------------------

  const AlertIcon = () => (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  );

  // Sections render Late first, then morning / afternoon / evening / anytime.
  const LATE_FIRST = ['late', ...TIME_OF_DAY_ORDER];

  const renderSections = (person) => {
    const sections = buildSections(person);
    const Row = person.kind === 'kid' ? KidRow : AdultRow;
    const allEmpty = LATE_FIRST.every(k => sections[k].length === 0);
    return (
      <div className="space-y-4">
        {LATE_FIRST.map(tod => {
          const rows = sections[tod];
          if (rows.length === 0) return null;
          if (tod === 'late') {
            return (
              <div key={tod} className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-600 px-1">
                  <AlertIcon />
                  Late
                </div>
                <div className="space-y-2">
                  {rows.map(({ task, ...state }) => (
                    <Row key={rowKey(task.id, person.key)} task={task} person={person} state={state} />
                  ))}
                </div>
              </div>
            );
          }
          const meta = TIME_OF_DAY_META[tod];
          const Icon = meta.icon;
          return (
            <div key={tod} className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400 px-1">
                <Icon className="w-3.5 h-3.5" />
                {meta.label}
              </div>
              <div className="space-y-2">
                {rows.map(({ task, ...state }) => (
                  <Row key={rowKey(task.id, person.key)} task={task} person={person} state={state} />
                ))}
              </div>
            </div>
          );
        })}
        {allEmpty && (
          <div className="py-6 text-center">
            <ClipboardCheck className="w-6 h-6 text-slate-200 mx-auto mb-2" />
            <p className="text-sm text-slate-400">
              {showCompleted ? 'Nothing scheduled today' : 'All done for today!'}
            </p>
          </div>
        )}
      </div>
    );
  };

  const PersonCard = ({ person }) => {
    const sections = buildSections(person);
    const left = LATE_FIRST.reduce((n, k) => n + (sections[k] || []).length, 0);
    return (
      <Card className="w-[min(340px,calc(100vw-48px))] h-full flex flex-col shrink-0 bg-white border-slate-200 shadow-sm">
        <CardContent className="p-4 flex-1">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 min-w-0">
              {person.kind === 'kid'
                ? <ChildAvatar child={person.kid} size="sm" className="!w-8 !h-8 text-[10px] shadow-none" />
                : <AdultAvatar person={person.adult} className="w-8 h-8 text-[10px]" />}
              <span className="text-sm font-bold text-slate-900 truncate">{person.name}</span>
            </div>
            {left > 0 && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 bg-slate-100 text-slate-500">
                {left} left
              </span>
            )}
          </div>
          {renderSections(person)}
        </CardContent>
      </Card>
    );
  };

  const GrabsCard = () => (
    <Card className="w-[min(340px,calc(100vw-48px))] h-full flex flex-col shrink-0 bg-white border-amber-200 shadow-sm">
      <CardContent className="p-4 flex-1">
        <div className="flex items-center gap-2 mb-3">
          <Gift className="w-4 h-4 text-amber-500" />
          <span className="text-sm font-bold text-slate-900">Up for Grabs</span>
        </div>
        <div className="space-y-2">
          {grabTasks.map(task => <GrabRow key={task.id} task={task} />)}
        </div>
      </CardContent>
    </Card>
  );

  // ----- empty / loading states --------------------------------------------

  if (children.length === 0 && adults.length === 0) {
    return (
      <Card className="border-dashed border-2 border-slate-200 bg-white">
        <CardContent className="py-12 text-center">
          <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 font-medium">No family members yet</p>
          <p className="text-slate-400 text-sm mt-1">
            Add a child profile to start assigning tasks
          </p>
        </CardContent>
      </Card>
    );
  }

  const grabsActive = grabTasks.length > 0;
  const showGrabsTab = activeTab === 'grabs';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="text-xs text-slate-400">
          {format(now, 'EEEE, MMMM d')}
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-500 cursor-pointer">
          Show completed
          <Switch checked={showCompleted} onCheckedChange={setShowCompleted} />
        </label>
      </div>

      {/* Phone: people tabs across the top, selected person's list below */}
      <div className="lg:hidden">
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1 -mx-1 px-1">
          {people.map(person => (
            <button
              key={person.key}
              onClick={() => setActiveTabId(person.key)}
              className={cn(
                'flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0',
                activeTab === person.key ? 'bg-slate-800' : 'bg-white border border-slate-200'
              )}
            >
              {person.kind === 'kid'
                ? <ChildAvatar child={person.kid} size="sm" className="!w-9 !h-9 text-xs shadow-none" />
                : <AdultAvatar person={person.adult} className="w-9 h-9 text-xs" />}
              <span className={cn(
                'text-[11px] font-medium',
                activeTab === person.key ? 'text-white' : 'text-slate-600'
              )}>
                {person.name.split(' ')[0]}
              </span>
            </button>
          ))}
          {grabsActive && (
            <button
              onClick={() => setActiveTabId('grabs')}
              className={cn(
                'flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0',
                showGrabsTab ? 'bg-amber-500' : 'bg-white border border-amber-200'
              )}
            >
              <div className={cn(
                'w-9 h-9 rounded-full flex items-center justify-center',
                showGrabsTab ? 'bg-white/20' : 'bg-amber-50'
              )}>
                <Gift className={cn('w-4 h-4', showGrabsTab ? 'text-white' : 'text-amber-500')} />
              </div>
              <span className={cn(
                'text-[11px] font-medium',
                showGrabsTab ? 'text-white' : 'text-amber-600'
              )}>
                Grabs
              </span>
            </button>
          )}
        </div>
        <div className="mt-3">
          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map(i => <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />)}
            </div>
          ) : showGrabsTab ? (
            <GrabsCard />
          ) : (
            activeTab && people.filter(p => p.key === activeTab).map(person => (
              <PersonCard key={person.key} person={person} />
            ))
          )}
        </div>
      </div>

      {/* Desktop: every person stays on one horizontal, scrollable row */}
      <div className="hidden lg:block">
        {loading ? (
          <div className="flex gap-4 overflow-hidden pb-2">
            {people.slice(0, 3).map(p => (
              <div key={p.key} className="w-[min(340px,calc(100vw-48px))] h-40 shrink-0 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="flex items-stretch gap-4 overflow-x-auto scrollbar-none overscroll-x-contain pb-4 -mx-2 px-2 snap-x snap-mandatory">
            {people.map(person => (
              <div key={person.key} className="shrink-0 snap-start flex">
                <PersonCard person={person} />
              </div>
            ))}
            {grabsActive && (
              <div className="shrink-0 snap-start flex">
                <GrabsCard />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
