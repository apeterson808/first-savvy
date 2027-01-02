import { useMemo, useState, useEffect } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { format, addDays } from 'date-fns';
import {
  Plus, Star, Check, Plane, Users, Sunrise, Sun, Moon, CircleDot,
  ShoppingCart, CalendarDays, ChevronLeft, ChevronRight, Check as CheckIcon, X, Loader2,
  UtensilsCrossed,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useProfile, usePlanMode } from '@/contexts/ProfileContext';
import { useAuth } from '@/contexts/AuthContext';
import { childProfilesAPI } from '@/api/childProfiles';
import { tasksAPI } from '@/api/tasks';
import { taskCompletionsAPI } from '@/api/taskCompletions';
import { calendarEventsAPI } from '@/api/calendarEvents';
import { mealPlanEntriesAPI } from '@/api/mealPlanEntries';
import { mealRecipesAPI } from '@/api/mealRecipes';
import { rewardsAPI } from '@/api/rewards';
import { tripsAPI } from '@/api/trips';
import { householdGrabsAPI } from '@/api/householdGrabs';
import { logHouseholdAction, AUDIT_ACTIONS } from '@/api/auditLog';
import { taskAppearsOnDay } from '@/utils/taskSchedule';
import { useHouseholdPeople } from '@/hooks/useHouseholdPeople';
import { supabase } from '@/api/supabaseClient';
import { householdListsAPI } from '@/api/householdLists';
import { getViewPreferences, saveViewPreferences } from '@/api/viewPreferences';
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown';
import { TaskDialog } from '@/components/children/TaskDialog';
import EventDialog from '@/components/calendar/EventDialog';
import MealPlannerSheet from '@/components/calendar/MealPlannerSheet';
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

function daysUntil(dateStr) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + 'T00:00:00');
  return Math.round((target - today) / 86400000);
}

function countdownLabel(dateStr) {
  const d = daysUntil(dateStr);
  if (d === 0) return 'today';
  if (d === 1) return 'tomorrow';
  if (d < 0) return null;
  if (d < 31) return `in ${d} days`;
  const months = Math.floor(d / 30);
  return months <= 1 ? 'in 1 month' : `in ${months} months`;
}

export default function CommandCenter() {
  const { activeProfile } = useProfile();
  const { isFamilyMode } = usePlanMode();
  const { user, userProfile } = useAuth();
  const householdName = activeProfile?.household_name || activeProfile?.display_name || 'Our Family';
  const navigate = useNavigate();
  const profileId = activeProfile?.id;
  const queryClient = useQueryClient();

  const [selectedDay, setSelectedDay] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; });
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [mealSheetOpen, setMealSheetOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState(null);
  const [mealPlannerDate, setMealPlannerDate] = useState(null);
  const [processingKey, setProcessingKey] = useState(null);
  const [approveTarget, setApproveTarget] = useState(null);   // {completion, claim}
  const [approveStars, setApproveStars] = useState(1);
  const [approveComment, setApproveComment] = useState('');
  const [parentQueueOpen, setParentQueueOpen] = useState(false);
  const [showCompleted, setShowCompleted] = useState(true);
  const [grabs, setGrabs] = useState([]);

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const isToday = selectedStr0 => selectedStr0 === todayStr;

  const [weekOffset, setWeekOffset] = useState(0);
  const days = useMemo(() => {
    const start = addDays(new Date(), weekOffset * 7);
    start.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [weekOffset]);
  const weekStart = format(days[0], 'yyyy-MM-dd');
  const weekEnd = format(days[6], 'yyyy-MM-dd');
  const selectedStr = format(selectedDay, 'yyyy-MM-dd');

  // Per-parent saved settings (hide completed). Menu state is handled by the sidebar.
  useEffect(() => {
    let cancelled = false;
    if (!profileId) return;
    getViewPreferences(profileId, 'command_center').then(({ data }) => {
      if (!cancelled && data?.showCompleted != null) setShowCompleted(data.showCompleted);
    });
    return () => { cancelled = true; };
  }, [profileId]);

  const setShowCompletedPersisted = (v) => {
    setShowCompleted(v);
    saveViewPreferences(profileId, 'command_center', { showCompleted: v });
  };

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

  const { data: recipes = [] } = useQuery({
    queryKey: ['command-recipes', profileId],
    queryFn: () => mealRecipesAPI.getRecipes(profileId),
    enabled: !!profileId,
  });

  const saveMealEntry = useMutation({
    mutationFn: async ({ existing, data }) =>
      existing?.id
        ? mealPlanEntriesAPI.updateEntry(existing.id, data)
        : mealPlanEntriesAPI.createEntry(profileId, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['command-meals', profileId] }),
  });
  const removeMealEntry = useMutation({
    mutationFn: (id) => mealPlanEntriesAPI.deleteEntry(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['command-meals', profileId] }),
  });
  const createRecipe = useMutation({
    mutationFn: (data) => mealRecipesAPI.createRecipe(profileId, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['command-recipes', profileId] }),
  });
  const updateRecipe = useMutation({
    mutationFn: ({ id, data }) => mealRecipesAPI.updateRecipe(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['command-recipes', profileId] }),
  });
  const deleteRecipe = useMutation({
    mutationFn: (id) => mealRecipesAPI.deleteRecipe(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['command-recipes', profileId] }),
  });

  const openMealPlanner = (dateStr, entry = null) => {
    setEditingMeal(entry);
    setMealPlannerDate(dateStr);
    setMealSheetOpen(true);
  };

  const handleMealSave = async (data) => {
    try {
      await saveMealEntry.mutateAsync({ existing: editingMeal, data });
    } catch (err) {
      console.error('Error saving meal:', err);
    }
  };

  const handleMealRemove = async (id) => {
    try {
      await removeMealEntry.mutateAsync(id);
    } catch (err) {
      console.error('Error removing meal:', err);
    }
  };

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

  // Grab claims for the visible week (kept in state so optimistic claim feedback works)
  useEffect(() => {
    let cancelled = false;
    if (!profileId) return;
    householdGrabsAPI.getGrabs(profileId, weekStart, weekEnd).then(rows => {
      if (!cancelled) setGrabs(rows || []);
    }).catch(() => {
      if (!cancelled) setGrabs([]); // table not migrated yet — grab sections stay empty
    });
    return () => { cancelled = true; };
  }, [profileId, weekStart, weekEnd]);

  const refreshGrabs = () => {
    householdGrabsAPI.getGrabs(profileId, weekStart, weekEnd)
      .then(rows => setGrabs(rows || []))
      .catch(() => setGrabs([]));
  };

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

  // Grab claim for a task occurrence. Pending + approved claims are both "taken";
  // rejected claims have reopened it.
  const grabFor = (taskId, dateStr) => {
    const task = tasks.find(t => t.id === taskId);
    const periodStart = grabPeriodStart(task, dateStr);
    return grabs.find(g => g.task_id === taskId && g.period_start === periodStart && g.status !== 'rejected') || null;
  };

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['command-week-state', profileId] });
    queryClient.invalidateQueries({ queryKey: ['command-tasks', profileId] });
    queryClient.invalidateQueries({ queryKey: ['household-children', profileId] });
    refreshGrabs();
  };

  const audit = (action, entityType, entityId, description, metadata) => {
    if (!profileId || !user) return;
    logHouseholdAction({
      profileId,
      userId: user.id,
      actorName: userProfile?.display_name || userProfile?.full_name || 'Parent',
      action,
      entityType,
      entityId,
      description,
      metadata,
    });
  };

  const checkOffKid = async (task, kid) => {
    const key = `${task.id}-${kid.id}`;
    setProcessingKey(key);
    try {
      await taskCompletionsAPI.submitCompletion(task.id, kid.id, 'Checked off on Command Center');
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

  // Parent un-checks a kid's completion (only allowed while pending — before approval)
  const withdrawKidCompletion = async (completion) => {
    setProcessingKey(`wd-${completion.id}`);
    try {
      await taskCompletionsAPI.withdrawCompletion(completion.id);
      refresh();
    } catch (err) {
      console.error('Error withdrawing completion:', err);
    } finally {
      setProcessingKey(null);
    }
  };

  const handleEventSave = async (data) => {
    if (data._isTrip) {
      if (data.id) {
        await tripsAPI.updateTrip(data.id, profileId, data);
      } else {
        await tripsAPI.createTrip(profileId, data);
      }
    } else if (data.id) {
      const { id, ...updates } = data;
      await calendarEventsAPI.updateEvent(id, updates);
    } else {
      await calendarEventsAPI.createEvent(profileId, data);
    }
    setEditingEvent(null);
    queryClient.invalidateQueries({ queryKey: ['command-events', profileId] });
    queryClient.invalidateQueries({ queryKey: ['command-upcoming', profileId] });
  };

  const handleEventDelete = async () => {
    if (!editingEvent || editingEvent.trip_id) return;
    try {
      await calendarEventsAPI.deleteEvent(editingEvent.id);
      setEditingEvent(null);
      setEventDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ['command-events', profileId] });
      queryClient.invalidateQueries({ queryKey: ['command-upcoming', profileId] });
    } catch (err) {
      console.error('Error deleting event:', err);
    }
  };

  const openEditEvent = (e) => {
    if (e.trip_id) return; // trips edit through the calendar page for now
    setEditingEvent(e);
    setEventDialogOpen(true);
  };

  // ----- approvals ----------------------------------------------------------

  const openApprove = (completion, claim = null) => {
    setApproveTarget({ completion, claim });
    setApproveStars(claim ? (claim.stars_awarded || 0) : (completion?.stars_earned || 1));
    setApproveComment('');
  };

  const confirmApprove = async () => {
    const { completion, claim } = approveTarget;
    setProcessingKey(claim ? `grab-${claim.id}` : `approval-${completion.id}`);
    try {
      if (claim) {
        await householdGrabsAPI.approve(claim.id, {
          stars: approveStars,
          reviewNotes: approveComment.trim() || null,
        });
        audit(
          AUDIT_ACTIONS.APPROVE_TASK,
          'task_grab',
          claim.id,
          `Approved up-for-grabs task (${claim.claimed_by_name})`,
          { grab_id: claim.id, stars: approveStars, comment: approveComment.trim() || null }
        );
      } else {
        await taskCompletionsAPI.approveCompletion(completion.id, approveComment.trim() || null, approveStars);
        audit(
          AUDIT_ACTIONS.APPROVE_TASK,
          'task_completion',
          completion.id,
          `Approved "${completion.tasks?.title || 'task'}" for ${completion.child_profiles?.display_name || completion.child_profiles?.child_name || 'kid'}`,
          { completion_id: completion.id, stars: approveStars, comment: approveComment.trim() || null }
        );
      }
      setApproveTarget(null);
      queryClient.invalidateQueries({ queryKey: ['command-pending-approvals', profileId] });
      queryClient.invalidateQueries({ queryKey: ['household-pending-completions'] });
      refresh();
    } catch (err) {
      console.error('Error approving:', err);
    } finally {
      setProcessingKey(null);
    }
  };

  const rejectTarget = async ({ completion, claim }) => {
    setProcessingKey(claim ? `grab-${claim.id}` : `approval-${completion.id}`);
    try {
      if (claim) {
        await householdGrabsAPI.reject(claim.id, { reviewNotes: null });
        audit(
          AUDIT_ACTIONS.REJECT_TASK,
          'task_grab',
          claim.id,
          `Rejected claim by ${claim.claimed_by_name} — reopened for everyone`,
          { grab_id: claim.id }
        );
      } else {
        await taskCompletionsAPI.rejectCompletion(completion.id);
        audit(
          AUDIT_ACTIONS.REJECT_TASK,
          'task_completion',
          completion.id,
          `Rejected "${completion.tasks?.title || 'task'}" for ${completion.child_profiles?.display_name || completion.child_profiles?.child_name || 'kid'}`,
          { completion_id: completion.id }
        );
      }
      queryClient.invalidateQueries({ queryKey: ['command-pending-approvals', profileId] });
      queryClient.invalidateQueries({ queryKey: ['household-pending-completions'] });
      refresh();
    } catch (err) {
      console.error('Error rejecting:', err);
    } finally {
      setProcessingKey(null);
    }
  };

  // ----- up for grabs -------------------------------------------------------

  // Claim window start: one-time tasks are claimable once ever (sentinel date),
  // weekly tasks once per week (Monday of that week), everything else per day.
  const grabPeriodStart = (task, dateStr) => {
    if (!task) return dateStr;
    if (task.frequency === 'one_time') return '1900-01-01';
    if (task.frequency === 'weekly') {
      const d = new Date(dateStr + 'T00:00:00');
      const dow = (d.getDay() + 6) % 7; // Monday = 0
      d.setDate(d.getDate() - dow);
      return format(d, 'yyyy-MM-dd');
    }
    return dateStr;
  };

  const claimGrab = async (task, person) => {
    const key = `grab-${task.id}-${person.key}`;
    setProcessingKey(key);
    try {
      // Parent claims are completed instantly by the database (no stars);
      // child claims go to "Waiting for OK" for a parent.
      await householdGrabsAPI.claim({
        taskId: task.id,
        occurrenceDate: selectedStr,
        childProfileId: person.kind === 'kid' ? person.person.id : null,
      });
      if (person.kind === 'adult') {
        audit(AUDIT_ACTIONS.APPROVE_TASK, 'task_grab', task.id, `Claimed by parent ${person.name}`);
      }
      refresh();
    } catch (err) {
      if (err?.code === 'ALREADY_CLAIMED' || /duplicate|violates|unique|already/i.test(err?.message || '')) {
        alert('Someone claimed it first.');
      } else {
        console.error('Error claiming task:', err);
      }
      refreshGrabs();
    } finally {
      setProcessingKey(null);
    }
  };

  const withdrawGrab = async (claim) => {
    setProcessingKey(`grab-${claim.id}`);
    try {
      await householdGrabsAPI.withdraw(claim.id);
      refresh();
    } catch (err) {
      console.error('Error withdrawing claim:', err);
    } finally {
      setProcessingKey(null);
    }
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
  const sharedEvents = (dateStr) => eventsOnDay(dateStr).filter(e => !e.assigned_to_child_id && !e.assigned_to_user_id);
  const dinner = (dateStr) => {
    const entry = (meals || []).find(m => m.scheduled_date === dateStr && m.meal_type === 'dinner');
    return entry ? mealName(entry) : '';
  };

  const grabTasks = useMemo(
    () => tasks.filter(t => t.up_for_grabs && taskAppearsOnDay(t, selectedDay)),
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

  // Approvals: pending completions + pending grab claims (both always show on Today)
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

  const pendingGrabs = grabs.filter(g => g.status === 'pending');
  const totalPending = pendingApprovals.length + pendingGrabs.length;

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

  // "Coming up": trips + countdown-flagged events in the next 90 days (3 max)
  const { data: allUpcoming = [] } = useQuery({
    queryKey: ['command-upcoming', profileId],
    queryFn: async () => {
      const todayStr0 = format(new Date(), 'yyyy-MM-dd');
      const endStr = format(addDays(new Date(), 90), 'yyyy-MM-dd');
      // Trips + all upcoming non-trip events (closest first)
      const [evs, tripList] = await Promise.all([
        calendarEventsAPI.getEventsForRange(profileId, todayStr0, endStr),
        tripsAPI.getTrips(profileId),
      ]);
      const regularEvents = (evs || []).filter(e => !e.trip_id);
      const tripEvents = (evs || []).filter(e => e.trip_id);
      const seen = new Set();
      return [...tripEvents, ...regularEvents]
        .filter(e => {
          if (seen.has(e.trip_id || e.id)) return false;
          seen.add(e.trip_id || e.id);
          return e.event_date <= endStr;
        })
        .sort((a, b) => a.event_date.localeCompare(b.event_date))
        .slice(0, 3);
    },
    enabled: !!profileId,
  });

  const rejectApproval = async (completion) => rejectTarget({ completion });

  // ----- render helpers -----------------------------------------------------

  const renderTaskRow = (p, task, dateStr) => {
    const kid = p.kind === 'kid' ? p.person : null;
    const adult = p.kind === 'adult' ? p.person : null;
    let done = false;
    let isPending = false;
    let skipped = false;
    let completion = null;
    if (kid) {
      // Pending completions always count as visible on their submitted day, and
      // pending rows show on Today regardless of which day they were submitted.
      completion = getKidCompletion(task.id, kid.id, dateStr);
      done = !!completion;
      isPending = completion?.status === 'pending';
      skipped = isKidSkipped(task.id, kid.id, dateStr);
    } else {
      done = isAdultDone(task.id, adult.userId, dateStr);
      skipped = isAdultSkipped(task.id, adult.userId, dateStr);
    }
    // Hide completed rows when the parent has completed rows hidden (pending stay visible)
    if (!showCompleted && (done || skipped) && !isPending) return null;
    const key = `${task.id}-${p.key}-${dateStr}`;
    const isProcessing = processingKey === key;
    const isFuture = dateStr > todayStr;
    const canCheck = !done && !skipped && dateStr >= todayStr;
    const stars = task.star_reward || 1;

    return (
      <div key={key}>
        <div
          className={cn(
            'flex items-center gap-2.5 w-full bg-white rounded-xl px-3 py-2.5 min-h-[52px] text-left transition-colors',
            canCheck && 'hover:border-slate-400 border border-transparent',
            (done || skipped) && 'opacity-70'
          )}
        >
          <button
            onClick={() => {
              if (isProcessing) return;
              if (done && isPending && kid) { withdrawKidCompletion(completion); return; }
              if (!canCheck) return;
              if (kid) checkOffKid(task, kid); else checkOffAdult(task, adult);
            }}
            disabled={isProcessing}
            className="flex-none"
            title={done && isPending ? 'Un-check to withdraw' : undefined}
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
          </button>
          <span className={cn('flex-1 text-sm text-slate-900 min-w-0', (done || skipped) && 'line-through text-slate-400')}>
            {task.title}
          </span>
          {kid && stars > 0 && (
            <span className="text-xs text-slate-500 flex-none">
              {done ? (isPending ? 'Waiting for OK' : 'Done') : `${stars} star${stars !== 1 ? 's' : ''}`}
            </span>
          )}
          {!kid && done && <span className="text-xs text-slate-500 flex-none">Done</span>}
          {skipped && !done && <span className="text-xs text-slate-500 flex-none">Skipped</span>}
          {isPending && kid && (
            <span className="flex items-center gap-1 flex-none">
              <button
                onClick={() => rejectTarget({ completion })}
                disabled={isProcessing}
                className="w-7 h-7 rounded-md border border-red-200 text-red-500 hover:bg-red-50 flex items-center justify-center"
                title="Reject"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => openApprove({ completion })}
                disabled={isProcessing}
                className="w-7 h-7 rounded-md border border-[#2b8179] text-[#2b8179] hover:bg-[#eaf5f2] flex items-center justify-center"
                title="Approve"
              >
                <CheckIcon className="w-3.5 h-3.5" />
              </button>
            </span>
          )}
          {isFuture && <span className="text-[10px] text-slate-300 flex-none">Upcoming</span>}
        </div>
      </div>
    );
  };

  // An event belongs to a person when it's assigned to them (kid id or adult
  // user id); everything else is a whole-family event.
  const eventOwnerKey = (e) => {
    if (e.assigned_to_child_id) return e.assigned_to_child_id;
    if (e.assigned_to_user_id) return `adult:${e.assigned_to_user_id}`;
    return null;
  };

  const MemberCard = ({ p }) => {
    const dateStr = selectedStr;
    const isKid = p.kind === 'kid';
    const dayEvents = eventsOnDay(dateStr).filter(e => eventOwnerKey(e) === p.key);
    const allDayTasks = tasksForPerson(p, dateStr)
      .slice()
      .sort((a, b) => TIME_ORDER.indexOf(a.time_of_day || 'anytime') - TIME_ORDER.indexOf(b.time_of_day || 'anytime'));

    // Split into waiting-for-OK group (time-of-day tasks pending) vs rest
    const pendingCompletionFor = (task) => {
      if (!isKid) return null;
      const c = getKidCompletion(task.id, p.person.id, dateStr);
      return c && c.status === 'pending' ? c : null;
    };

    const waiting = [];
    const sections = { morning: [], afternoon: [], evening: [], anytime: [] };
    for (const task of allDayTasks) {
      const pc = pendingCompletionFor(task);
      if (pc) waiting.push({ task, completion: pc });
      else sections[task.time_of_day || 'anytime'].push(task);
    }

    const grabSection = grabTasks.map(task => {
      const claim = grabFor(task.id, dateStr);
      return { task, claim };
    });

    const goal = isKid ? goalForKid(p.person) : null;
    const pendingStars = isKid ? pendingKidStars(p.person.id) : 0;
    const tasksToApprove = p.kind === 'adult' ? totalPending : 0;

    const renderRow = (task) => renderTaskRow(p, task, dateStr);

    return (
      <div
        className="flex-none w-[250px] h-[520px] rounded-2xl p-3 flex flex-col snap-start"
        style={{ backgroundColor: `${p.color}14` }}
      >
        {/* Card header: avatar ringed in their color; kids get gold star box */}
        <div className="flex items-center gap-2 pb-2 flex-none">
          <div className="rounded-full p-[3px] flex-none" style={{ border: `2px solid ${p.color}` }}>
            {isKid ? (
              <ChildAvatar child={p.person} size="sm" className="!w-9 !h-9 !text-[11px] shadow-none" />
            ) : (
              <span className="w-9 h-9 rounded-full bg-white flex items-center justify-center text-sm font-bold" style={{ color: p.color }}>
                {(p.name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
              </span>
            )}
          </div>
          <span className="font-bold text-[15px] truncate" style={{ color: p.color }}>{p.name}</span>
          {isKid && (
            <span
              className="ml-auto flex-none rounded-lg px-2 py-1 text-xs font-bold flex items-center gap-1"
              style={{ backgroundColor: '#fff8e1', border: '1.5px solid #b8860b', color: '#8a6d0f' }}
              title="Star balance"
            >
              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
              {p.person.stars_balance || 0}
            </span>
          )}
        </div>
        {!isKid && tasksToApprove > 0 && (
          <button
            onClick={() => setParentQueueOpen(true)}
            className="flex-none mb-2 w-full rounded-lg px-3 py-2 text-sm font-semibold text-left transition-colors hover:brightness-95"
            style={{ backgroundColor: '#fff1bf', color: '#7a5c00' }}
          >
            {tasksToApprove} task{tasksToApprove !== 1 ? 's' : ''} to approve
          </button>
        )}

        {/* Scrollable body */}
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1.5 pr-1">
          {dayEvents.length > 0 && (
            <div className="space-y-1.5 mb-1">
              {dayEvents.map(e => (
                <div
                  key={e.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openEditEvent(e)}
                  onKeyDown={(ev) => { if (ev.key === 'Enter') openEditEvent(e); }}
                  className="bg-white rounded-lg px-2.5 py-1.5 flex gap-2 text-sm cursor-pointer hover:bg-slate-50 transition-colors"
                  style={{ borderLeft: `4px solid ${p.color}` }}
                  title="Click to edit"
                >
                  <span className="text-slate-500 w-14 flex-none">{e.all_day ? 'All day' : fmtTime(e.start_time) || ''}</span>
                  <span className="font-semibold text-slate-900 flex items-center gap-1 min-w-0">
                    {e.trip_id && <Plane className="w-3.5 h-3.5 text-amber-500 flex-none" />}
                    <span className="truncate">{e.title}</span>
                  </span>
                </div>
              ))}
            </div>
          )}

          {waiting.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wide" style={{ color: '#8a6d0f' }}>Waiting for OK</div>
              {waiting.map(({ task, completion }) => renderRow(task, completion))}
            </div>
          )}

          {TIME_ORDER.map(tod => {
            if (sections[tod].length === 0) return null;
            const { icon: TIcon } = TIME_META[tod];
            return (
              <div key={tod} className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wide flex items-center gap-1" style={{ color: '#3d4a47' }}>
                  <TIcon className="w-3 h-3" />
                  {TIME_META[tod].label}
                </div>
                {sections[tod].map(task => renderRow(task, null))}
              </div>
            );
          })}

          {/* Up for grabs — on every member's card */}
          {grabSection.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wide" style={{ color: '#3d4a47' }}>Up for grabs</div>
              {grabSection.map(({ task, claim }) => {
                const mine = claim && (
                  (p.kind === 'kid' && claim.child_profile_id === p.person.id) ||
                  (p.kind === 'adult' && claim.claimed_by_user_id === p.person.userId)
                );
                const isDone = claim?.status === 'approved';
                const isPendingClaim = claim?.status === 'pending';
                const stars = task.star_reward || 1;
                return (
                  <div key={task.id} className="bg-white rounded-xl px-3 py-2.5 min-h-[52px] flex items-center gap-2.5">
                    {isDone && (
                      <>
                        <Check className="w-4 h-4 text-slate-400 flex-none" />
                        <span className="flex-1 text-sm text-slate-400 line-through min-w-0">
                          Done by {claim.claimed_by_name}
                        </span>
                      </>
                    )}
                    {isPendingClaim && (
                      <>
                        {mine ? (
                          <>
                            <span className="flex-1 text-sm text-amber-700 font-medium truncate min-w-0">{task.title}</span>
                            <span className="text-xs text-amber-600 flex-none">Waiting for OK</span>
                            <button onClick={() => withdrawGrab(claim)} className="text-xs text-slate-400 hover:text-red-500 flex-none" title="Withdraw claim">✕</button>
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4 text-slate-400 flex-none" />
                            <span className="flex-1 text-sm text-slate-400 line-through min-w-0">Claimed by {claim.claimed_by_name}</span>
                          </>
                        )}
                      </>
                    )}
                    {!claim && (
                      <>
                        <button
                          onClick={() => claimGrab(task, p)}
                          disabled={processingKey === `grab-${task.id}-${p.key}`}
                          className="flex-none w-[22px] h-[22px] rounded-md border-2 flex items-center justify-center"
                          style={{ borderColor: p.color }}
                        >
                          {processingKey === `grab-${task.id}-${p.key}` && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        </button>
                        <span className="flex-1 text-sm text-slate-900 min-w-0">{task.title}</span>
                        {stars > 0 && (
                          <span className="text-xs text-slate-500 flex-none">{stars} star{stars !== 1 ? 's' : ''}</span>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {allDayTasks.length === 0 && grabSection.length === 0 && dayEvents.length === 0 && (
            <p className="text-sm text-slate-400 py-4 text-center">No tasks today</p>
          )}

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
      </div>
    );
  };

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
          <Button
            variant="outline"
            onClick={() => openMealPlanner(selectedStr, null)}
            className="text-[#2b8179] border-[#2b8179] font-semibold"
          >
            <UtensilsCrossed className="w-4 h-4 mr-1.5" />
            Add meal
          </Button>
          {isFamilyMode && <UserAvatarDropdown size={48} />}
        </div>
      </div>

      {/* Week strip */}
      <section className="bg-white rounded-2xl p-3.5">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5">
            <Button size="icon" variant="outline" className="h-8 w-8" aria-label="Previous week"
              onClick={() => setWeekOffset(o => o - 1)}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button size="icon" variant="outline" className="h-8 w-8" aria-label="Next week"
              onClick={() => setWeekOffset(o => o + 1)}>
              <ChevronRight className="w-4 h-4" />
            </Button>
            {weekOffset !== 0 && (
              <Button size="sm" variant="outline" className="h-8 text-[#2b8179] border-[#2b8179] font-semibold"
                onClick={() => setWeekOffset(0)}>
                Today
              </Button>
            )}
          </div>
          <span className="text-sm font-medium text-slate-600">
            {format(days[0], 'MMM d')} – {format(days[6], 'MMM d, yyyy')}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {days.map(day => {
            const dateStr = format(day, 'yyyy-MM-dd');
            const on = dateStr === selectedStr;
            const dayEvents = eventsOnDay(dateStr);
            const dinnerShort = dinner(dateStr);
            const dinnerEntry = (meals || []).find(m => m.scheduled_date === dateStr && m.meal_type === 'dinner') || null;
            return (
              <div
                key={dateStr}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedDay(day)}
                onKeyDown={(ev) => { if (ev.key === 'Enter') setSelectedDay(day); }}
                aria-pressed={on}
                className="flex flex-col gap-1.5 items-stretch text-left rounded-xl p-2 transition-all min-w-0 h-[150px] cursor-pointer"
                style={{
                  borderColor: on ? '#2b8179' : '#dde4e2',
                  backgroundColor: on ? '#eaf5f2' : '#ffffff',
                  border: `2px solid ${on ? '#2b8179' : '#dde4e2'}`,
                }}
              >
                <span className="text-[13px] text-slate-900 truncate">
                  <b>{dateStr === todayStr ? 'Today' : format(day, 'EEE')}</b>{' '}
                  <span className="text-slate-500">{format(day, 'd')}</span>
                </span>
                <div className="h-[80px] overflow-y-auto space-y-1 min-h-0">
                  {dayEvents.map(e => {
                    const who = people.find(p => p.key === eventOwnerKey(e));
                    const c = who?.color || '#3d4a47';
                    return (
                      <span key={e.id} className="block text-[11px] truncate text-slate-700" style={{ borderLeft: `3px solid ${c}`, paddingLeft: 5 }}>
                        {e.trip_id ? <Plane className="w-3 h-3 inline mr-0.5 text-amber-500" /> : null}
                        {e.all_day ? e.title : `${fmtTime(e.start_time) || ''} ${e.title}`.trim()}
                      </span>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={(ev) => { ev.stopPropagation(); openMealPlanner(dateStr, dinnerEntry); }}
                  title={dinnerShort ? `Edit dinner: ${dinnerShort}` : 'Plan dinner'}
                  className="text-[11px] text-slate-500 truncate mt-auto pt-1 w-full text-left hover:text-[#2b8179] hover:underline transition-colors"
                >
                  {dinnerShort || '+ Dinner'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Everyone bar */}
      <div
        className="rounded-xl px-3.5 py-2.5 text-sm flex items-center justify-between gap-3"
        style={{ backgroundColor: '#e9eceb' }}
      >
        <div className="min-w-0 flex-1">
          {isToday(selectedStr) ? (
            shared.length > 0
              ? <span className="block truncate"><b>Everyone:</b> {shared.map(e => `${e.title}${e.all_day ? '' : ` at ${fmtTime(e.start_time) || ''}`}`).join(', ')}</span>
              : <span className="text-slate-500">Nothing shared today</span>
          ) : (
            <span className="block truncate">
              <b>{heading}</b>
              <button onClick={() => setSelectedDay(new Date())} className="ml-2 text-[#2b8179] font-semibold underline">Back to today</button>
            </span>
          )}
        </div>
        <button
          onClick={() => setShowCompletedPersisted(!showCompleted)}
          className="text-[#2b8179] font-medium flex-none whitespace-nowrap hover:underline"
        >
          {showCompleted ? 'Hide completed' : 'Show completed'}
        </button>
      </div>

      {/* Member cards — one row, scrolls sideways */}
      <div
        aria-label="Family members, scroll sideways"
        tabIndex={0}
        className="flex gap-3 overflow-x-auto overscroll-x-contain pb-3 snap-x items-stretch"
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
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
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

        {/* Coming up — trips + countdown events, 3 items, 90 days */}
        <section className="bg-white rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <CalendarDays className="w-4 h-4 text-[#2b8179]" />
            <h3 className="font-semibold text-slate-900">Coming up</h3>
          </div>
          {allUpcoming.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">Nothing coming up.</p>
          ) : (
            <div className="space-y-1.5">
              {allUpcoming.map(e => {
                const dayLabel = format(new Date(e.event_date + 'T00:00:00'), 'EEE d');
                const cd = countdownLabel(e.event_date);
                return (
                  <div key={e.id} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5" style={{ backgroundColor: '#e4f1fb', borderLeft: `3px solid #14507f` }}>
                    <span className="text-xs text-slate-500 w-12 flex-none">{dayLabel}</span>
                    <span className="text-sm text-slate-900 truncate flex items-center gap-1 min-w-0 flex-1">
                      {e.trip_id && <Plane className="w-3.5 h-3.5 text-amber-500 flex-none" />}
                      {e.title}
                    </span>
                    {cd && <span className="text-xs font-semibold text-[#14507f] flex-none">{cd}</span>}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Approve popup */}
      <Dialog open={!!approveTarget} onOpenChange={(o) => !o && setApproveTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Approve task</DialogTitle>
          </DialogHeader>
          {approveTarget && (
            <div className="space-y-3">
              <p className="text-sm text-slate-600">
                {approveTarget.completion
                  ? `"${approveTarget.completion.tasks?.title || 'Task'}" for ${approveTarget.completion.child_profiles?.display_name || approveTarget.completion.child_profiles?.child_name || 'kid'}`
                  : `Claim by ${approveTarget.claim?.claimed_by_name}: "${tasks.find(t => t.id === approveTarget.claim?.task_id)?.title || 'task'}"`}
              </p>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Stars:</span>
                <Button size="icon" variant="outline" className="h-8 w-8"
                  onClick={() => setApproveStars(s => Math.max(0, s - 1))}>−</Button>
                <span className="w-10 text-center text-lg font-bold">{approveStars}</span>
                <Button size="icon" variant="outline" className="h-8 w-8"
                  onClick={() => setApproveStars(s => s + 1)}>+</Button>
                <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
              </div>
              <Input
                placeholder="Add a comment (optional)"
                value={approveComment}
                onChange={e => setApproveComment(e.target.value)}
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveTarget(null)}>Cancel</Button>
            <Button className="bg-[#2b8179] hover:bg-[#236e67] text-white" onClick={confirmApprove}>Approve</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Parent "N tasks to approve" queue dialog */}
      <Dialog open={parentQueueOpen} onOpenChange={setParentQueueOpen}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Tasks to approve</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {pendingApprovals.length === 0 && pendingGrabs.length === 0 ? (
              <p className="text-sm text-slate-400 py-4 text-center">All caught up.</p>
            ) : (
              <>
                {pendingApprovals.map(c => {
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
                        <Button size="icon" variant="outline" className="h-8 w-8 border-[#2b8179] text-[#2b8179] hover:bg-[#eaf5f2]"
                          disabled={busy} onClick={() => openApprove({ completion: c })}>
                          <CheckIcon className="w-4 h-4" />
                        </Button>
                        <Button size="icon" variant="outline" className="h-8 w-8 border-red-200 text-red-500 hover:bg-red-50"
                          disabled={busy} onClick={() => rejectTarget({ completion: c })}>
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
                {pendingGrabs.map(g => {
                  const task = tasks.find(t => t.id === g.task_id);
                  const busy = processingKey === `grab-${g.id}`;
                  return (
                    <div key={g.id} className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/60 p-2.5">
                      <span className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center text-sm">🎯</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {g.claimed_by_name} · {task?.title || 'Up-for-grabs task'}
                        </p>
                        <span className="text-xs font-semibold text-amber-600 flex items-center gap-0.5">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                          {task?.star_reward || 1}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-none">
                        <Button size="icon" variant="outline" className="h-8 w-8 border-[#2b8179] text-[#2b8179] hover:bg-[#eaf5f2]"
                          disabled={busy} onClick={() => openApprove({ claim: g })}>
                          <CheckIcon className="w-4 h-4" />
                        </Button>
                        <Button size="icon" variant="outline" className="h-8 w-8 border-red-200 text-red-500 hover:bg-red-50"
                          disabled={busy} onClick={() => rejectTarget({ claim: g })}>
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialogs */}
      <TaskDialog
        isOpen={taskDialogOpen}
        onClose={() => { setTaskDialogOpen(false); refresh(); }}
        profileId={profileId}
      />
      <EventDialog
        open={eventDialogOpen}
        onOpenChange={(o) => { setEventDialogOpen(o); if (!o) setEditingEvent(null); }}
        event={editingEvent}
        defaultDate={editingEvent ? editingEvent.event_date : selectedStr}
        childProfiles={children}
        adults={adults}
        onSave={handleEventSave}
        onDelete={editingEvent && !editingEvent.trip_id ? handleEventDelete : undefined}
      />
      <MealPlannerSheet
        open={mealSheetOpen}
        onOpenChange={setMealSheetOpen}
        recipes={recipes}
        selectedDate={mealPlannerDate || selectedStr}
        initialMealType={editingMeal?.meal_type || 'dinner'}
        existingEntry={editingMeal}
        onSaveMeal={handleMealSave}
        onRemoveMeal={handleMealRemove}
        onCreateRecipe={(data) => createRecipe.mutateAsync(data)}
        onUpdateRecipe={(id, data) => updateRecipe.mutateAsync({ id, data })}
        onDeleteRecipe={(id) => deleteRecipe.mutateAsync(id)}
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
