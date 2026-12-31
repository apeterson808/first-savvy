import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format, isBefore, startOfDay } from 'date-fns';
import {
  LayoutDashboard, Calendar as CalendarIcon, ListTodo, Gift, Users, Sparkles, ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useProfile, usePlanMode } from '@/contexts/ProfileContext';
import { firstsavvy } from '@/api/firstsavvyClient';
import { tasksAPI } from '@/api/tasks';
import { childProfilesAPI } from '@/api/childProfiles';
import { calendarEventsAPI } from '@/api/calendarEvents';
import { mealPlanEntriesAPI } from '@/api/mealPlanEntries';
import { rewardsAPI } from '@/api/rewards';
import HouseholdTodayPanel from '@/components/household/HouseholdTodayPanel';
import HouseholdRewardsTab from '@/components/household/HouseholdRewardsTab';
import CalendarPage from './Calendar';
import TasksPage from './Tasks';

const HOUSEHOLD_TABS = ['today', 'calendar', 'tasks', 'rewards'];

function taskAppearsOnDay(task, day) {
  if (task.due_date) {
    const dueDateStr = task.due_date.startsWith
      ? task.due_date.slice(0, 10)
      : format(new Date(task.due_date), 'yyyy-MM-dd');
    return dueDateStr === format(day, 'yyyy-MM-dd');
  }
  const today = startOfDay(new Date());
  const dayStart = startOfDay(day);
  if (isBefore(dayStart, today)) return false;
  if (task.frequency === 'weekly') {
    return day.getDay() === (task.day_of_week !== undefined ? task.day_of_week : today.getDay());
  }
  return task.frequency === 'daily' || task.frequency === 'always_available' || true;
}

export default function HouseholdScreen({ initialTab = 'today' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { activeProfile, profiles, loading: profilesLoading } = useProfile();
  const { isMoneyPlan, previewFamilyMode } = usePlanMode();
  const [activeTab, setActiveTab] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const tab = urlParams.get('tab');
    return HOUSEHOLD_TABS.includes(tab) ? tab : initialTab;
  });

  useEffect(() => {
    const handlePopState = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const tab = urlParams.get('tab');
      setActiveTab(HOUSEHOLD_TABS.includes(tab) ? tab : 'today');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const selectTab = (tab) => {
    setActiveTab(tab);
    const newUrl = `${location.pathname}?tab=${tab}`;
    window.history.replaceState({}, '', newUrl);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const profileId = activeProfile?.id;

  const { data: children = [] } = useQuery({
    queryKey: ['household-children', profileId],
    queryFn: () => childProfilesAPI.getChildProfiles(profileId),
    enabled: !!profileId,
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['household-tasks', profileId],
    queryFn: () => tasksAPI.getAllTasks(profileId),
    enabled: !!profileId,
  });

  const { data: events = [] } = useQuery({
    queryKey: ['household-events', profileId],
    queryFn: () => {
      const start = format(startOfDay(new Date()), 'yyyy-MM-dd');
      const end = format(startOfDay(new Date(Date.now() + 60 * 24 * 60 * 60 * 1000)), 'yyyy-MM-dd');
      return calendarEventsAPI.getEventsForRange(profileId, start, end);
    },
    enabled: !!profileId,
  });

  const { data: meals = [] } = useQuery({
    queryKey: ['household-meals', profileId],
    queryFn: () => {
      const start = format(startOfDay(new Date()), 'yyyy-MM-dd');
      const end = format(startOfDay(new Date(Date.now() + 60 * 24 * 60 * 60 * 1000)), 'yyyy-MM-dd');
      return mealPlanEntriesAPI.getEntriesForRange(profileId, start, end);
    },
    enabled: !!profileId,
  });

  const { data: pendingRedemptions = [] } = useQuery({
    queryKey: ['household-pending-redemptions', profileId],
    queryFn: () => rewardsAPI.getPendingRedemptions(profileId),
    enabled: !!profileId,
  });

  const { data: pendingCompletions = [] } = useQuery({
    queryKey: ['household-pending-completions', profileId],
    queryFn: async () => {
      const { data, error } = await firstsavvy
        .from('task_completions')
        .select(`
          *,
          tasks (id, title, icon, color, star_reward),
          child_profiles (id, child_name, display_name, avatar_url)
        `)
        .eq('status', 'pending')
        .in('child_profile_id', (children || []).map(c => c.id).length > 0
          ? (children || []).map(c => c.id)
          : ['none']);
      if (error) throw error;
      return data || [];
    },
    enabled: !!profileId && (children || []).length > 0,
  });

  const today = new Date();

  const todayEvents = useMemo(
    () => (events || []).filter(e => e.event_date === format(today, 'yyyy-MM-dd')),
    [events]
  );

  const todayMeals = useMemo(
    () => (meals || []).filter(m => (m.scheduled_date || '').startsWith(format(today, 'yyyy-MM-dd'))),
    [meals]
  );

  const todayTasks = useMemo(
    () => (tasks || []).filter(t => taskAppearsOnDay(t, today)),
    [tasks]
  );

  const pendingCount = (pendingCompletions || []).length + (pendingRedemptions || []).length;

  if (profilesLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-slate-800" />
      </div>
    );
  }

  const childTabBadges = { tasks: pendingCount, rewards: (pendingRedemptions || []).length };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
      {/* Household header — this IS the screen for free users; paid preview shows money exit */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 md:px-6 pt-4 pb-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {activeProfile?.household_name || activeProfile?.display_name || 'Our Family'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {format(today, 'EEEE, MMMM d')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/profiles')}
                className="text-slate-600"
              >
                <Users className="w-4 h-4 mr-1.5" />
                Profiles
              </Button>
              {isMoneyPlan && previewFamilyMode && (
                <Button
                  size="sm"
                  onClick={() => navigate('/Dashboard')}
                  className="bg-[#2b8179] hover:bg-[#236e67] text-white"
                >
                  Back to Money Mode
                </Button>
              )}
            </div>
          </div>

          {/* Top tabs — the internal navigation replacing side nav */}
          <div className="mt-3 -mb-px flex items-center gap-1 overflow-x-auto">
            {[
              { key: 'today', label: 'Today', icon: LayoutDashboard },
              { key: 'calendar', label: 'Calendar', icon: CalendarIcon },
              { key: 'tasks', label: 'Tasks', icon: ListTodo },
              { key: 'rewards', label: 'Rewards', icon: Gift },
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => selectTab(key)}
                className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === key
                    ? 'border-[#2b8179] text-[#2b8179] bg-[#2b8179]/5'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
                {childTabBadges[key] > 0 && (
                  <span className="ml-0.5 min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                    {childTabBadges[key] > 9 ? '9+' : childTabBadges[key]}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tab content */}
      <div className="max-w-5xl mx-auto px-4 md:px-6 py-5">
        {activeTab === 'today' && (
          <HouseholdTodayPanel
            kids={children}
            tasks={todayTasks}
            events={todayEvents}
            meals={todayMeals}
            pendingCompletions={pendingCompletions}
            pendingRedemptions={pendingRedemptions}
          />
        )}
        {activeTab === 'calendar' && <CalendarPage embedded />}
        {activeTab === 'tasks' && <TasksPage embedded />}
        {activeTab === 'rewards' && (
          <HouseholdRewardsTab kids={children} pendingRedemptions={pendingRedemptions} />
        )}
      </div>

      {/* Quiet upgrade line for free users */}
      {!isMoneyPlan && (
        <div className="pb-8 pt-2 text-center">
          <button
            onClick={() => navigate('/upgrade')}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-[#2b8179] transition-colors"
          >
            <Sparkles className="w-3 h-3" />
            Powered by First Savvy — budgeting, net worth &amp; more with Money
            <ChevronRight className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}
