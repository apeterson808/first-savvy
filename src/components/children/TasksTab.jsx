import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { tasksAPI } from '@/api/tasks';
import { taskCompletionsAPI } from '@/api/taskCompletions';
import { tripsAPI } from '@/api/trips';
import { supabase } from '@/api/supabaseClient';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Star, Sparkles, ListTodo, Plane } from 'lucide-react';
import { toast } from 'sonner';
import { AwardStarsDialog } from './AwardStarsDialog';
import { PICKER_ICON_MAP } from '@/components/common/AppearancePicker';

export function TasksTab({ childId, profileId, childName = '', onUpdate, activeTrip = null, awardedById = null, onTripStarsAwarded }) {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [awardingTask, setAwardingTask] = useState(null);
  const [showOneTimeAward, setShowOneTimeAward] = useState(false);
  const [todaySubmittedTaskIds, setTodaySubmittedTaskIds] = useState(new Set());

  useEffect(() => {
    if (profileId) loadData();
  }, [profileId, childId]);

  const loadData = async () => {
    try {
      setLoading(true);

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const [allTasks, todayCompletions] = await Promise.all([
        tasksAPI.getAllTasks(profileId),
        childId
          ? supabase
              .from('task_completions')
              .select('task_id')
              .eq('child_profile_id', childId)
              .in('status', ['pending', 'approved'])
              .gte('submitted_at', todayStart.toISOString())
              .then(({ data }) => data || [])
          : Promise.resolve([]),
      ]);

      const filtered = childId
        ? allTasks.filter(t =>
            (t.assignments || []).some(a => a.child_profile_id === childId)
          )
        : allTasks;

      setTasks(filtered);
      setTodaySubmittedTaskIds(new Set(todayCompletions.map(c => c.task_id).filter(Boolean)));
    } catch (error) {
      console.error('Error loading tasks:', error);
      toast.error('Failed to load tasks');
    } finally {
      setLoading(false);
    }
  };

  const handleDirectAward = async (stars, note) => {
    if (!childId) return;
    try {
      await taskCompletionsAPI.awardStarsDirectly(childId, stars, note, awardingTask?.id);
      toast.success(`Awarded ${stars} ${stars === 1 ? 'star' : 'stars'} to ${childName || 'child'}!`);
      setAwardingTask(null);
      loadData();
      if (onUpdate) onUpdate();
    } catch (error) {
      console.error('Error awarding stars:', error);
      toast.error('Failed to award stars');
    }
  };

  const handleOneTimeAward = async (stars, note) => {
    if (!childId) return;
    try {
      await taskCompletionsAPI.awardStarsDirectly(childId, stars, note, null);
      toast.success(`Awarded ${stars} ${stars === 1 ? 'star' : 'stars'} to ${childName || 'child'}!`);
      setShowOneTimeAward(false);
      if (onUpdate) onUpdate();
    } catch (error) {
      console.error('Error awarding stars:', error);
      toast.error('Failed to award stars');
    }
  };

  const [showTripAward, setShowTripAward] = useState(false);

  const handleTripAward = async (stars, note) => {
    if (!childId || !activeTrip) return;
    try {
      await tripsAPI.awardStars(activeTrip.id, childId, stars, note || null, awardedById);
      toast.success(`Awarded ${stars} trip ${stars === 1 ? 'star' : 'stars'} to ${childName || 'child'}!`);
      setShowTripAward(false);
      if (onTripStarsAwarded) onTripStarsAwarded();
      if (onUpdate) onUpdate();
    } catch (error) {
      console.error('Error awarding trip stars:', error);
      toast.error('Failed to award trip stars');
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading tasks...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Tasks</h3>
        <div className="flex items-center gap-1.5">
          {childId && activeTrip && (
            <Button
              size="sm"
              variant="outline"
              className="border-amber-400 text-amber-700 hover:bg-amber-50 gap-1.5 px-2 sm:px-3"
              onClick={() => setShowTripAward(true)}
            >
              <Plane className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Trip Stars</span>
            </Button>
          )}
          {childId && (
            <Button
              size="sm"
              variant="outline"
              className="border-yellow-400 text-yellow-700 hover:bg-yellow-50 px-2 sm:px-3"
              onClick={() => setShowOneTimeAward(true)}
            >
              <Sparkles className="h-4 w-4 text-yellow-500 shrink-0" />
              <span className="hidden sm:inline ml-1.5">Award Stars</span>
            </Button>
          )}
          <Button size="sm" variant="outline" className="px-2 sm:px-3" onClick={() => navigate('/Tasks')}>
            <ListTodo className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline ml-1.5">Manage Tasks</span>
          </Button>
        </div>
      </div>

      {tasks.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-8">
              <ListTodo className="w-8 h-8 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-600 font-medium">No tasks yet</p>
              <p className="text-slate-400 text-sm mt-1">Create tasks from the Tasks page</p>
              <Button className="mt-4" size="sm" variant="outline" onClick={() => navigate('/Tasks')}>
                <ListTodo className="mr-2 h-4 w-4" />
                Manage Tasks
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => {
            const IconComp = PICKER_ICON_MAP[task.icon] || Star;
            const stars = task.star_reward || 1;
            const alreadySubmittedToday = todaySubmittedTaskIds.has(task.id);

            return (
              <Card key={task.id}>
                <CardContent className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: task.color || '#52A5CE' }}
                    >
                      <IconComp className="w-4 h-4 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-slate-900 leading-tight truncate">{task.title}</p>
                      <span className="text-xs font-medium text-yellow-600 flex items-center gap-0.5 mt-0.5">
                        <Star className="w-3 h-3 fill-yellow-500" />
                        {stars} {stars === 1 ? 'star' : 'stars'}
                      </span>
                    </div>
                    {childId && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs flex-shrink-0 disabled:opacity-50"
                        disabled={alreadySubmittedToday}
                        onClick={() => !alreadySubmittedToday && setAwardingTask(task)}
                        title={alreadySubmittedToday ? 'Already submitted today' : undefined}
                        style={alreadySubmittedToday ? {} : { color: '#ca8a04' }}
                      >
                        <Star className={`w-3 h-3 mr-1 ${alreadySubmittedToday ? '' : 'fill-yellow-500'}`} />
                        {alreadySubmittedToday ? 'Submitted' : 'Award'}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {childId && (
        <>
          <AwardStarsDialog
            open={!!awardingTask}
            onOpenChange={(val) => { if (!val) setAwardingTask(null); }}
            onAward={handleDirectAward}
            task={awardingTask}
            childName={childName}
          />

          <AwardStarsDialog
            open={showOneTimeAward}
            onOpenChange={setShowOneTimeAward}
            onAward={handleOneTimeAward}
            task={null}
            childName={childName}
          />

          {activeTrip && (
            <AwardStarsDialog
              open={showTripAward}
              onOpenChange={setShowTripAward}
              onAward={handleTripAward}
              task={null}
              childName={childName}
            />
          )}
        </>
      )}
    </div>
  );
}
