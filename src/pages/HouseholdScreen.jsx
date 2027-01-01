import React, { useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { UtensilsCrossed, ListChecks } from 'lucide-react';
import { useProfile, usePlanMode } from '@/contexts/ProfileContext';
import { firstsavvy } from '@/api/firstsavvyClient';
import { tasksAPI } from '@/api/tasks';
import { childProfilesAPI } from '@/api/childProfiles';
import { rewardsAPI } from '@/api/rewards';
import HouseholdApprovalsCard from '@/components/household/HouseholdApprovalsCard';
import HouseholdRewardsTab from '@/components/household/HouseholdRewardsTab';
import CommandCenter from '@/components/household/CommandCenter';
import FamilySidebar from '@/components/household/FamilySidebar';
import CalendarPage from './Calendar';
import TasksPage from './Tasks';

export const HOUSEHOLD_TABS = ['command', 'calendar', 'tasks', 'rewards', 'meals', 'lists'];

function TabPlaceholder({ title, description, icon: Icon }) {
  return (
    <div className="bg-white border border-slate-200 border-dashed rounded-2xl py-16 px-6 text-center">
      <Icon className="w-10 h-10 text-slate-300 mx-auto mb-3" />
      <p className="font-medium text-slate-600">{title}</p>
      <p className="text-sm text-slate-400 mt-1">{description}</p>
    </div>
  );
}

export default function HouseholdScreen({ initialTab = 'command' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { activeProfile, profiles, loading: profilesLoading } = useProfile();
  const { isMoneyPlan, previewFamilyMode, isFamilyMode } = usePlanMode();

  const urlTab = new URLSearchParams(location.search).get('tab');
  const activeTab = HOUSEHOLD_TABS.includes(urlTab) ? urlTab : initialTab;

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

  const pendingCount = useMemo(
    () => (pendingCompletions || []).length + (pendingRedemptions || []).length,
    [pendingCompletions, pendingRedemptions]
  );

  if (profilesLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-slate-800" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: '#f4f6f5' }}>
      {/* Side menu — family mode gets its own navigation; money users already
          have the money side menu, so the household screen is content-only there. */}
      {isFamilyMode && <FamilySidebar pendingCount={pendingCount} />}

      {/* Main content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {isMoneyPlan && previewFamilyMode && (
          <div className="bg-white border-b border-slate-200 px-4 md:px-6 py-2 flex justify-end">
            <Button
              size="sm"
              onClick={() => navigate('/Dashboard')}
              className="bg-[#2b8179] hover:bg-[#236e67] text-white"
            >
              Back to Money Mode
            </Button>
          </div>
        )}

        <div className="flex-1 px-4 md:px-8 py-6">
          {activeTab === 'command' && <CommandCenter />}
          {activeTab === 'calendar' && <CalendarPage embedded />}
          {activeTab === 'tasks' && (
            <>
              <HouseholdApprovalsCard
                pendingCompletions={pendingCompletions}
                pendingRedemptions={pendingRedemptions}
              />
              <TasksPage embedded />
            </>
          )}
          {activeTab === 'rewards' && (
            <HouseholdRewardsTab kids={children} pendingRedemptions={pendingRedemptions} />
          )}
          {activeTab === 'meals' && (
            <TabPlaceholder
              title="Meals"
              description="Meal planning is coming to this page — for now you can plan meals from the Calendar."
              icon={UtensilsCrossed}
            />
          )}
          {activeTab === 'lists' && (
            <TabPlaceholder
              title="Lists"
              description="Grocery, packing and custom lists are coming to this page."
              icon={ListChecks}
            />
          )}
        </div>

        {/* Quiet upgrade line for free users */}
        {!isMoneyPlan && (
          <div className="pb-8 pt-2 text-center">
            <button
              onClick={() => navigate('/upgrade')}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-[#2b8179] transition-colors"
            >
              Powered by First Savvy — budgeting, net worth &amp; more with Money
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
