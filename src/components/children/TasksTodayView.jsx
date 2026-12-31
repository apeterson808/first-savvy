import { useState, useEffect, useCallback } from 'react';
import { format } from 'date-fns';
import { Check, Circle, ClipboardCheck, Star, ListTodo, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { supabase } from '@/api/supabaseClient';
import { taskCompletionsAPI } from '@/api/taskCompletions';
import { taskAppearsOnDay } from '@/utils/taskSchedule';
import { PICKER_ICON_MAP } from '@/components/common/AppearancePicker';
import ChildAvatar from '@/components/children/ChildAvatar';

function TaskIconBubble({ task, className = 'w-9 h-9' }) {
  const IconComp = PICKER_ICON_MAP[task.icon] || ClipboardCheck;
  return (
    <div
      className={cn(className, 'rounded-lg flex items-center justify-center flex-shrink-0')}
      style={{ backgroundColor: task.color || '#52A5CE' }}
    >
      <IconComp className="w-4 h-4 text-white" />
    </div>
  );
}

// Latest completion for this kid + task submitted today (any status:
// pending counts, since the chore was done and just awaits review).
function getTodayCompletion(taskId, kidId, completions) {
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  return (completions || [])
    .filter(c =>
      c.task_id === taskId &&
      c.child_profile_id === kidId &&
      c.submitted_at &&
      format(new Date(c.submitted_at), 'yyyy-MM-dd') === todayStr
    )
    .sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at))[0] || null;
}

function TaskRow({ task, kid, completions, childProfiles, onCheckOff, processingId }) {
  const completion = getTodayCompletion(task.id, kid.id, completions);
  const stars = task.star_reward || 1;
  const assignees = (task.assignments || [])
    .map(a => childProfiles.find(c => c.id === a.child_profile_id))
    .filter(Boolean);

  const done = completion?.status === 'approved' || completion?.status === 'pending';
  const isPendingApproval = completion?.status === 'pending';

  return (
    <div
      className={cn(
        'flex items-center gap-3 p-3 rounded-xl border transition-colors',
        done ? 'border-slate-100 bg-slate-50' : 'bg-white hover:border-slate-300'
      )}
    >
      <div className={cn(
        'w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0',
        done ? 'bg-green-500 border-green-500 text-white' : 'border-slate-300 text-transparent'
      )}>
        <Check className="w-3.5 h-3.5" strokeWidth={3} />
      </div>

      <TaskIconBubble task={task} className={cn('w-9 h-9', done && 'opacity-50')} />

      <div className="flex-1 min-w-0">
        <p className={cn(
          'text-sm font-semibold leading-snug truncate',
          done ? 'text-slate-400 line-through' : 'text-slate-900'
        )}>
          {task.title}
        </p>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs font-medium text-amber-600 flex items-center gap-0.5">
            <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
            {stars}
          </span>
          {isPendingApproval && (
            <span className="text-xs font-medium text-slate-400">Pending approval</span>
          )}
          {done && !isPendingApproval && (
            <span className="text-xs font-medium text-green-600">Done</span>
          )}
        </div>
      </div>

      {!done && (
        <Popover>
          <PopoverTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              disabled={processingId === `${task.id}-${kid.id}`}
              className="h-8 text-xs px-2.5 flex-shrink-0"
            >
              <Check className="w-3.5 h-3.5 mr-1" />
              Done
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto min-w-[180px] p-2" align="end">
            <p className="text-xs font-medium text-slate-500 px-2 pb-1.5">
              {assignees.length > 1 ? 'Who did it?' : 'Credit this task to'}
            </p>
            {assignees.map(person => (
              <button
                key={person.id}
                onClick={() => onCheckOff(task, person)}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-100 transition-colors text-left"
              >
                <ChildAvatar child={person} size="sm" className="!w-6 !h-6 text-[9px] shadow-none" />
                <span className="text-sm">{person.display_name || person.child_name}</span>
              </button>
            ))}
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

function KidColumn({ kid, tasks, completions, childProfiles, onCheckOff, processingId }) {
  const dayTasks = tasks.filter(t =>
    taskAppearsOnDay(t, new Date()) &&
    (t.assignments || []).some(a => a.child_profile_id === kid.id)
  );
  const doneCount = dayTasks.filter(t => {
    const c = getTodayCompletion(t.id, kid.id, completions);
    return c && (c.status === 'approved' || c.status === 'pending');
  }).length;

  return (
    <Card className="bg-white border-slate-200 shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <ChildAvatar child={kid} size="sm" className="!w-8 !h-8 text-[10px] shadow-none" />
            <span className="text-sm font-bold text-slate-900 truncate">
              {kid.display_name || kid.child_name}
            </span>
          </div>
          {dayTasks.length > 0 && (
            <span
              className={cn(
                'text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0',
                doneCount === dayTasks.length
                  ? 'bg-green-100 text-green-700'
                  : 'bg-slate-100 text-slate-500'
              )}
            >
              {doneCount}/{dayTasks.length}
            </span>
          )}
        </div>

        {dayTasks.length === 0 ? (
          <div className="py-6 text-center">
            <Circle className="w-6 h-6 text-slate-200 mx-auto mb-2" />
            <p className="text-sm text-slate-400">Nothing scheduled today</p>
          </div>
        ) : (
          <div className="space-y-2">
            {dayTasks.map(task => (
              <TaskRow
                key={task.id}
                task={task}
                kid={kid}
                completions={completions}
                childProfiles={childProfiles}
                onCheckOff={onCheckOff}
                processingId={processingId}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Skylight-style living chore chart: what needs doing today, by person.
// Desktop = one column per kid; phone = avatar tabs across the top with the
// selected kid's list below.
export default function TasksTodayView({ profileId, children = [], tasks = [], onChanged }) {
  const [completions, setCompletions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeKidId, setActiveKidId] = useState(null);
  const [processingId, setProcessingId] = useState(null);

  const loadCompletions = useCallback(async () => {
    if (!profileId || children.length === 0) {
      setCompletions([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const weekStart = new Date();
      weekStart.setHours(0, 0, 0, 0);
      weekStart.setDate(weekStart.getDate() - weekStart.getDay());
      const results = await Promise.all(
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
      );
      setCompletions(results.flat());
    } catch (err) {
      console.error('Error loading completions:', err);
    } finally {
      setLoading(false);
    }
  }, [profileId, children]);

  useEffect(() => { loadCompletions(); }, [loadCompletions]);

  // Keep the phone switcher on a valid kid
  useEffect(() => {
    if (activeKidId && !children.some(c => c.id === activeKidId)) setActiveKidId(null);
  }, [children, activeKidId]);

  const activeKid = children.find(c => c.id === activeKidId) || children[0] || null;

  const handleCheckOff = async (task, kid) => {
    setProcessingId(`${task.id}-${kid.id}`);
    try {
      await taskCompletionsAPI.awardStarsDirectly(
        kid.id,
        task.star_reward || 1,
        'Checked off by parent',
        task.id
      );
      await loadCompletions();
      if (onChanged) onChanged();
    } catch (err) {
      console.error('Error checking off task:', err);
    } finally {
      setProcessingId(null);
    }
  };

  if (children.length === 0) {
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

  const columnProps = { completions, childProfiles: children, onCheckOff: handleCheckOff, processingId };

  return (
    <div className="space-y-4">
      {/* Phone: kid avatars across the top, selected kid's list below */}
      <div className="lg:hidden">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {children.map(kid => (
            <button
              key={kid.id}
              onClick={() => setActiveKidId(kid.id)}
              className={cn(
                'flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0',
                activeKid?.id === kid.id ? 'bg-slate-800' : 'bg-white border border-slate-200'
              )}
            >
              <ChildAvatar
                child={kid}
                size="sm"
                className={cn(
                  '!w-9 !h-9 text-xs',
                  activeKid?.id === kid.id ? 'shadow-none' : 'shadow-none'
                )}
              />
              <span
                className={cn(
                  'text-[11px] font-medium',
                  activeKid?.id === kid.id ? 'text-white' : 'text-slate-600'
                )}
              >
                {(kid.display_name || kid.child_name || '?').split(' ')[0]}
              </span>
            </button>
          ))}
        </div>
        <div className="mt-3">
          {activeKid && (
            <div className="text-xs text-slate-400 mb-2">
              {format(new Date(), 'EEEE, MMMM d')}
            </div>
          )}
          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map(i => <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />)}
            </div>
          ) : (
            activeKid && (
              <KidColumn kid={activeKid} tasks={tasks} {...columnProps} />
            )
          )}
        </div>
      </div>

      {/* Desktop: one column per kid, side by side */}
      <div className="hidden lg:block">
        <div className="text-xs text-slate-400 mb-3">
          {format(new Date(), 'EEEE, MMMM d')}
        </div>
        {loading ? (
          <div className="grid gap-4 grid-cols-2 xl:grid-cols-3">
            {children.slice(0, 3).map(kid => (
              <div key={kid.id} className="h-40 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div
            className={cn(
              'grid gap-4',
              children.length === 1 ? 'grid-cols-1 max-w-md' : 'grid-cols-2 xl:grid-cols-3'
            )}
          >
            {children.map(kid => (
              <KidColumn key={kid.id} kid={kid} tasks={tasks} {...columnProps} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
