import { supabase } from './supabaseClient';

export const tasksAPI = {
  // All task definitions for a parent profile, with their assigned children
  async getTasks(profileId) {
    const { data, error } = await supabase
      .from('tasks')
      .select(`
        *,
        task_assignments!inner (
          id,
          child_profile_id,
          is_active,
          child_profiles (
            id,
            child_name,
            avatar_url,
            current_permission_level
          )
        )
      `)
      .eq('profile_id', profileId)
      .eq('is_active', true)
      .eq('task_assignments.is_active', true)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  // All task definitions for a parent profile (without requiring an assignment)
  async getAllTasks(profileId) {
    const { data: tasks, error: tasksError } = await supabase
      .from('tasks')
      .select('*')
      .eq('profile_id', profileId)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (tasksError) throw tasksError;

    if (!tasks || tasks.length === 0) return [];

    const taskIds = tasks.map(t => t.id);
    const [assignmentsRes, adultsRes] = await Promise.all([
      supabase
        .from('task_assignments')
        .select(`
          task_id,
          child_profile_id,
          child_profiles (
            id,
            child_name,
            avatar_url,
            current_permission_level
          )
        `)
        .in('task_id', taskIds)
        .eq('is_active', true),
      supabase
        .from('household_task_adults')
        .select('task_id, adult_user_id')
        .in('task_id', taskIds),
    ]);

    if (assignmentsRes.error) throw assignmentsRes.error;
    if (adultsRes.error) throw adultsRes.error;

    const assignments = assignmentsRes.data || [];
    const adults = adultsRes.data || [];

    return tasks.map(task => ({
      ...task,
      assignments: assignments.filter(a => a.task_id === task.id),
      adult_assignments: adults.filter(a => a.task_id === task.id),
    }));
  },

  // All adult user ids assigned to a task
  async getAdultAssignments(taskId) {
    const { data, error } = await supabase
      .from('household_task_adults')
      .select('adult_user_id')
      .eq('task_id', taskId);
    if (error) throw error;
    return (data || []).map(a => a.adult_user_id);
  },

  // Diff-sync adult assignees for a task against a full list of user ids
  async setAdultAssignments(taskId, profileId, adultUserIds) {
    const { data: existing, error: fetchError } = await supabase
      .from('household_task_adults')
      .select('adult_user_id')
      .eq('task_id', taskId);
    if (fetchError) throw fetchError;

    const current = new Set((existing || []).map(a => a.adult_user_id));
    const desired = new Set(adultUserIds);

    const toAdd = adultUserIds.filter(id => !current.has(id));
    const toRemove = [...current].filter(id => !desired.has(id));

    if (toAdd.length > 0) {
      const { error } = await supabase.from('household_task_adults').insert(
        toAdd.map(adultUserId => ({ task_id: taskId, adult_user_id: adultUserId, profile_id: profileId }))
      );
      if (error) throw error;
    }
    if (toRemove.length > 0) {
      const { error } = await supabase
        .from('household_task_adults')
        .delete()
        .eq('task_id', taskId)
        .in('adult_user_id', toRemove);
      if (error) throw error;
    }
  },

  // Per-person "skip this chore today" (delete the row to undo)
  async skipTaskForDay(taskId, profileId, { childProfileId = null, adultUserId = null, skipDate = null } = {}) {
    const { error } = await supabase.from('household_task_skips').insert({
      task_id: taskId,
      profile_id: profileId,
      child_profile_id: childProfileId,
      adult_user_id: adultUserId,
      skip_date: skipDate || new Date().toISOString().slice(0, 10),
      created_by_user_id: (await supabase.auth.getUser()).data?.user?.id || null,
    });
    if (error) throw error;
  },

  async unskipTaskForDay(taskId, profileId, { childProfileId = null, adultUserId = null, skipDate = null } = {}) {
    let query = supabase
      .from('household_task_skips')
      .delete()
      .eq('task_id', taskId)
      .eq('profile_id', profileId)
      .eq('skip_date', skipDate || new Date().toISOString().slice(0, 10));
    if (childProfileId) query = query.eq('child_profile_id', childProfileId);
    else if (adultUserId) query = query.eq('adult_user_id', adultUserId);
    const { error } = await query;
    if (error) throw error;
  },

  // All skips for a profile within a date range (inclusive)
  async getSkips(profileId, startDate, endDate) {
    const { data, error } = await supabase
      .from('household_task_skips')
      .select('id, task_id, child_profile_id, adult_user_id, skip_date')
      .eq('profile_id', profileId)
      .gte('skip_date', startDate)
      .lte('skip_date', endDate);
    if (error) throw error;
    return data || [];
  },

  // Tasks assigned to a specific child (child-facing view)
  async getTasksByChild(childId) {
    const { data, error } = await supabase
      .from('task_assignments')
      .select(`
        task_id,
        tasks (
          id,
          profile_id,
          title,
          description,
          icon,
          color,
          star_reward,
          requires_approval,
          reset_mode,
          repeatable,
          frequency,
          is_active,
          created_at,
          updated_at
        )
      `)
      .eq('child_profile_id', childId)
      .eq('is_active', true)
      .eq('tasks.is_active', true);

    if (error) throw error;

    return (data || [])
      .filter(row => row.tasks)
      .map(row => row.tasks);
  },

  async createTask(profileId, taskData) {
    const { childIds, ...rest } = taskData;

    const insertData = {
      profile_id: profileId,
      title: rest.title,
      description: rest.description || null,
      created_by_user_id: rest.created_by_user_id,
      status: 'in_progress',
      icon: rest.icon,
      color: rest.color,
      metadata: rest.metadata || null,
      reset_mode: rest.reset_mode || 'instant',
      repeatable: rest.repeatable !== undefined ? rest.repeatable : true,
      frequency: rest.frequency || 'always_available',
      star_reward: rest.star_reward !== undefined ? rest.star_reward : 1,
      requires_approval: rest.requires_approval !== undefined ? rest.requires_approval : true,
    };

    if (rest.due_date !== undefined) {
      insertData.due_date = rest.due_date;
    }

    const { data: task, error } = await supabase
      .from('tasks')
      .insert(insertData)
      .select()
      .single();

    if (error) throw error;

    const assignTo = childIds && childIds.length > 0
      ? childIds
      : rest.assigned_to_child_id
      ? [rest.assigned_to_child_id]
      : [];

    if (assignTo.length > 0) {
      const { error: assignError } = await supabase
        .from('task_assignments')
        .insert(assignTo.map(childId => ({
          task_id: task.id,
          child_profile_id: childId,
          is_active: true,
        })));
      if (assignError) throw assignError;
    }

    return task;
  },

  async updateTask(taskId, updates) {
    const { data, error } = await supabase
      .from('tasks')
      .update(updates)
      .eq('id', taskId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async assignTaskToChild(taskId, childId) {
    const { error } = await supabase
      .from('task_assignments')
      .upsert({
        task_id: taskId,
        child_profile_id: childId,
        is_active: true,
      }, { onConflict: 'task_id,child_profile_id' });

    if (error) throw error;
  },

  async unassignTaskFromChild(taskId, childId) {
    const { error } = await supabase
      .from('task_assignments')
      .update({ is_active: false })
      .eq('task_id', taskId)
      .eq('child_profile_id', childId);

    if (error) throw error;
  },

  async setTaskAssignments(taskId, childIds) {
    const { data: existing } = await supabase
      .from('task_assignments')
      .select('child_profile_id, is_active')
      .eq('task_id', taskId);

    const currentlyActive = new Set(
      (existing || []).filter(a => a.is_active).map(a => a.child_profile_id)
    );
    const desired = new Set(childIds);

    const toActivate = childIds.filter(id => !currentlyActive.has(id));
    const toDeactivate = [...currentlyActive].filter(id => !desired.has(id));

    if (toActivate.length > 0) {
      await supabase
        .from('task_assignments')
        .upsert(
          toActivate.map(childId => ({
            task_id: taskId,
            child_profile_id: childId,
            is_active: true,
          })),
          { onConflict: 'task_id,child_profile_id' }
        );
    }

    if (toDeactivate.length > 0) {
      await supabase
        .from('task_assignments')
        .update({ is_active: false })
        .eq('task_id', taskId)
        .in('child_profile_id', toDeactivate);
    }
  },

  async deleteTask(taskId) {
    const { error } = await supabase
      .from('tasks')
      .update({ is_active: false })
      .eq('id', taskId);

    if (error) throw error;
  },

  // Legacy: kept for backward compat with ChildDashboard / ParentView queries
  async completeTask(taskId) {
    const { data, error } = await supabase
      .from('tasks')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
      })
      .eq('id', taskId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async approveTask(taskId, userId) {
    const { data: task, error: fetchError } = await supabase
      .from('tasks')
      .select('star_reward, bonus_multiplier, reset_mode, repeatable, frequency')
      .eq('id', taskId)
      .single();

    if (fetchError) throw fetchError;

    const shouldReset = task.reset_mode === 'instant' || task.repeatable === true || task.frequency === 'always_available';
    const newStatus = shouldReset ? 'in_progress' : 'approved';

    const { data, error } = await supabase
      .from('tasks')
      .update({
        status: newStatus,
        approved_by_user_id: userId,
        approved_at: new Date().toISOString(),
        completed_at: null,
      })
      .eq('id', taskId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async rejectTask(taskId, userId, reason) {
    const { data, error } = await supabase
      .from('tasks')
      .update({
        status: 'rejected',
        approved_by_user_id: userId,
        rejected_at: new Date().toISOString(),
        rejection_reason: reason,
      })
      .eq('id', taskId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },
};
