import { format, isBefore, startOfDay, startOfWeek, endOfWeek } from 'date-fns';

// Whether a task (chore) shows on a given calendar day: dated tasks match their
// due date; recurring tasks match their reset cadence and never appear in the past.
export function taskAppearsOnDay(task, day) {
  if (task.due_date) {
    const dueDateStr = task.due_date.startsWith
      ? task.due_date.slice(0, 10)
      : format(new Date(task.due_date), 'yyyy-MM-dd');
    return dueDateStr === format(day, 'yyyy-MM-dd');
  }

  const today = startOfDay(new Date());
  const dayStart = startOfDay(day);

  if (isBefore(dayStart, today)) return false;

  const { reset_mode, frequency } = task;

  const isRecurring = frequency === 'always_available' || reset_mode === 'daily' || reset_mode === 'weekly';
  if (!isRecurring) return false;

  if (reset_mode === 'daily' || frequency === 'always_available') return true;

  if (reset_mode === 'weekly') {
    const weekStart = startOfWeek(today, { weekStartsOn: 0 });
    const weekEnd = endOfWeek(today, { weekStartsOn: 0 });
    return !isBefore(dayStart, weekStart) && !isBefore(weekEnd, dayStart);
  }

  return false;
}

// Kids with a task on this day that isn't done yet (submitted-but-pending counts
// as unfinished). Only meaningful for today and future days.
export function getUnfinishedKids(day, tasks, taskCompletions, childProfiles) {
  const dateStr = format(day, 'yyyy-MM-dd');
  const kids = [];
  tasks.filter(t => taskAppearsOnDay(t, day)).forEach(task => {
    const assignees = (task.assignments || task.task_assignments || [])
      .map(a => childProfiles.find(c => c.id === a.child_profile_id))
      .filter(Boolean);
    assignees.forEach(kid => {
      if (kids.some(k => k.id === kid.id)) return;
      const hasCompletion = taskCompletions.some(c =>
        c.task_id === task.id &&
        c.child_profile_id === kid.id &&
        c.submitted_at &&
        format(new Date(c.submitted_at), 'yyyy-MM-dd') === dateStr
      );
      if (!hasCompletion) kids.push(kid);
    });
  });
  return kids;
}
