import React, { useState, useEffect, useCallback } from 'react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Plus, Star, Edit, Trash2, MoreVertical, Users, ListTodo } from 'lucide-react';
import { toast } from 'sonner';
import { tasksAPI } from '@/api/tasks';
import { childProfilesAPI } from '@/api/childProfiles';
import { TaskDialog } from '@/components/children/TaskDialog';
import { PICKER_ICON_MAP } from '@/components/common/AppearancePicker';
import ChildAvatar from '@/components/children/ChildAvatar';

const SCHEDULE_LABELS = {
  instant: 'Always available',
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

export default function TaskManagerSheet({ open, onOpenChange, profileId }) {
  const [tasks, setTasks] = useState([]);
  const [children, setChildren] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filterChildId, setFilterChildId] = useState(null);
  const [isTaskDialogOpen, setIsTaskDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);

  const loadData = useCallback(async () => {
    if (!profileId) return;
    try {
      setLoading(true);
      const [allTasks, allChildren] = await Promise.all([
        tasksAPI.getAllTasks(profileId),
        childProfilesAPI.getChildProfiles(profileId),
      ]);
      setTasks(allTasks || []);
      setChildren(allChildren || []);
    } catch (err) {
      console.error('Error loading tasks:', err);
      toast.error('Failed to load tasks');
    } finally {
      setLoading(false);
    }
  }, [profileId]);

  useEffect(() => {
    if (open) loadData();
  }, [open, loadData]);

  const handleDelete = async () => {
    if (!deletingTask) return;
    try {
      await tasksAPI.deleteTask(deletingTask.id);
      toast.success('Task deleted');
      setDeletingTask(null);
      loadData();
    } catch (err) {
      console.error('Error deleting task:', err);
      toast.error('Failed to delete task');
    }
  };

  const getAssignedChildren = (task) =>
    (task.assignments || [])
      .map(a => children.find(c => c.id === a.child_profile_id))
      .filter(Boolean);

  const filteredTasks = filterChildId
    ? tasks.filter(t => (t.assignments || []).some(a => a.child_profile_id === filterChildId))
    : tasks;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col">

          {/* Header — pr-10 avoids the SheetContent's built-in X button at right-4 */}
          <div className="flex items-center gap-2 pl-4 pr-10 pt-5 pb-4 border-b shrink-0">
            <ListTodo className="w-5 h-5 text-slate-600 shrink-0" />
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-semibold leading-tight">Tasks</h2>
              <p className="text-xs text-muted-foreground">
                {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
              </p>
            </div>
            <Button
              size="sm"
              className="h-8 gap-1.5 shrink-0"
              onClick={() => { setEditingTask(null); setIsTaskDialogOpen(true); }}
            >
              <Plus className="w-3.5 h-3.5" />
              New
            </Button>
          </div>

          {/* Child filter */}
          {children.length > 1 && (
            <div className="px-4 pt-3 pb-2 border-b shrink-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => setFilterChildId(null)}
                  className={`px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors ${
                    !filterChildId
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  All
                </button>
                {children.map(child => (
                  <button
                    key={child.id}
                    onClick={() => setFilterChildId(child.id === filterChildId ? null : child.id)}
                    className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors ${
                      filterChildId === child.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <ChildAvatar child={child} size="sm" className="w-3.5 h-3.5 text-[8px] shadow-none" />
                    {child.display_name || child.child_name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Task list */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map(i => (
                  <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : filteredTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <ListTodo className="w-10 h-10 mb-3 text-muted-foreground/25" />
                <p className="font-medium text-sm text-muted-foreground mb-1">
                  {filterChildId ? 'No tasks for this family member' : 'No tasks yet'}
                </p>
                {!filterChildId && (
                  <Button
                    size="sm"
                    className="mt-4 gap-1.5"
                    onClick={() => { setEditingTask(null); setIsTaskDialogOpen(true); }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create First Task
                  </Button>
                )}
              </div>
            ) : (
              filteredTasks.map(task => {
                const IconComp = PICKER_ICON_MAP[task.icon] || Star;
                const stars = task.star_reward || 1;
                const assignedChildren = getAssignedChildren(task);
                const scheduleLabel = SCHEDULE_LABELS[task.reset_mode] || task.reset_mode;

                return (
                  <Card key={task.id} className="bg-white hover:shadow-sm transition-shadow">
                    <CardContent className="px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                          style={{ backgroundColor: task.color || '#52A5CE' }}
                        >
                          <IconComp className="w-4.5 h-4.5 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm text-slate-900 leading-snug truncate">{task.title}</p>
                          {task.description && (
                            <p className="text-xs text-slate-400 truncate">{task.description}</p>
                          )}
                          <div className="flex items-center gap-2.5 mt-1 flex-wrap">
                            <span className="text-xs font-medium text-amber-600 flex items-center gap-0.5">
                              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                              {stars} {stars === 1 ? 'star' : 'stars'}
                            </span>
                            <span className="text-xs text-slate-400">{scheduleLabel}</span>
                            {assignedChildren.length > 0 && (
                              <div className="flex items-center gap-1">
                                <Users className="w-3 h-3 text-slate-300" />
                                <div className="flex items-center gap-0.5">
                                  {assignedChildren.map(child => (
                                    <ChildAvatar
                                      key={child.id}
                                      child={child}
                                      size="sm"
                                      className="w-4 h-4 text-[8px] shadow-none"
                                    />
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 flex-shrink-0 text-slate-300 hover:text-slate-600"
                            >
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => { setEditingTask(task); setIsTaskDialogOpen(true); }}>
                              <Edit className="h-4 w-4 mr-2" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-red-600 focus:text-red-600"
                              onClick={() => setDeletingTask(task)}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>

        </SheetContent>
      </Sheet>

      <TaskDialog
        isOpen={isTaskDialogOpen}
        onClose={() => { setIsTaskDialogOpen(false); setEditingTask(null); }}
        profileId={profileId}
        childProfiles={children}
        defaultChildIds={[]}
        onSuccess={loadData}
        task={editingTask}
      />

      <AlertDialog open={!!deletingTask} onOpenChange={(v) => { if (!v) setDeletingTask(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Task</AlertDialogTitle>
            <AlertDialogDescription>
              Delete &quot;{deletingTask?.title}&quot;? This removes it for all assigned family members and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700 text-white" onClick={handleDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
