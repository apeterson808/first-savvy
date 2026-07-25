import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useProfile } from '@/contexts/ProfileContext';
import { useAuth } from '@/contexts/AuthContext';
import { childProfilesAPI } from '@/api/childProfiles';
import { tasksAPI } from '@/api/tasks';
import { rewardsAPI } from '@/api/rewards';
import { tripsAPI } from '@/api/trips';
import { supabase } from '@/api/supabaseClient';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { PageTabs } from '@/components/common/PageTabs';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { ArrowLeft, TrendingUp, Award, CheckCircle, Clock, Plane, MapPin, CalendarDays, Star, Sparkles } from 'lucide-react';
import { SimpleProfileHeader } from '@/components/children/SimpleProfileHeader';
import { CashInStarsDialog } from '@/components/children/CashInStarsDialog';
import { AdultFamilyMemberView } from '@/components/children/AdultFamilyMemberView';
import { TasksTab } from '@/components/children/TasksTab';
import { RewardsTab } from '@/components/children/RewardsTab';
import { ActivityTab } from '@/components/children/ActivityTab';
import { SettingsTab } from '@/components/children/SettingsTab';
import TripDetailSheet from '@/components/calendar/TripDetailSheet';
import TaskManagerSheet from '@/components/calendar/TaskManagerSheet';
import { BeginnerProfileView } from '@/components/children/BeginnerProfileView';
import { toast } from 'sonner';
import { format, parseISO } from 'date-fns';

const ADULT_FAMILY_ROLES = ['spouse_partner', 'parent', 'sibling', 'grandparent', 'other'];

const TIER_COLORS = {
  1: 'bg-slate-100 text-slate-800',
  2: 'bg-blue-100 text-blue-800',
  3: 'bg-green-100 text-green-800',
};

const TIER_NAMES = {
  1: 'Basic Access',
  2: 'Goals',
  3: 'Money',
};

export default function ConnectionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { activeProfile, refreshProfiles } = useProfile();
  const { user } = useAuth();
  const [child, setChild] = useState(null);
  const [siblings, setSiblings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [contentLoading, setContentLoading] = useState(false);
  const [siblingPendingCounts, setSiblingPendingCounts] = useState({});
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('tab') || 'tasks';
  });
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0);
  const [stats, setStats] = useState({
    completedTasks: 0,
    pendingTasks: 0,
    totalRedemptions: 0,
    achievementsEarned: 0,
  });
  const [activeTrip, setActiveTrip] = useState(null);
  const [tripStars, setTripStars] = useState(0);
  const [tripSheetOpen, setTripSheetOpen] = useState(false);
  const [taskSheetOpen, setTaskSheetOpen] = useState(false);
  const [cashInOpen, setCashInOpen] = useState(false);
  const [viewMode, setViewMode] = useState('parent');
  const isFirstLoad = useRef(true);

  useEffect(() => {
    if (id) {
      if (isFirstLoad.current) {
        isFirstLoad.current = false;
        loadChildData(false);
      } else {
        // We already have the sibling's profile data — switch instantly, load tab data in background
        const cached = siblings.find(s => s.id === id);
        if (cached) {
          setChild(cached);
          loadTabData(id, cached.parent_profile_id || cached.owned_by_profile_id);
        } else {
          loadChildData(false);
        }
      }
    }
  }, [id]);

  useEffect(() => {
    const handlePopState = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const newTab = urlParams.get('tab') || 'tasks';
      setActiveTab(newTab);
    };

    window.addEventListener('popstate', handlePopState);

    const interval = setInterval(() => {
      const urlParams = new URLSearchParams(window.location.search);
      const currentTab = urlParams.get('tab') || 'tasks';
      if (currentTab !== activeTab) {
        setActiveTab(currentTab);
      }
    }, 100);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      clearInterval(interval);
    };
  }, [activeTab]);

  const loadTabData = async (childId, profileId) => {
    try {
      const [tasks, redemptions, achievements, pendingResult] = await Promise.all([
        tasksAPI.getTasksByChild(childId),
        rewardsAPI.getRedemptions(childId),
        childProfilesAPI.getChildAchievements(childId),
        supabase.from('task_completions').select('*', { count: 'exact', head: true }).eq('child_profile_id', childId).eq('status', 'pending'),
      ]);
      setPendingApprovalCount(pendingResult.count || 0);
      setStats({
        completedTasks: tasks.filter(c => c.status === 'approved').length,
        pendingTasks: tasks.filter(c => c.status === 'completed').length,
        totalRedemptions: redemptions.length,
        achievementsEarned: achievements.length,
      });
      if (profileId) {
        try {
          const activeTrips = await tripsAPI.getActiveTrips(profileId);
          const childTrip = activeTrips.find(t =>
            t.stars_enabled &&
            (t.trip_participants || []).some(p => p.child_profile_id === childId)
          );
          if (childTrip) {
            setActiveTrip(childTrip);
            const totals = await tripsAPI.getTripStarTotals(childTrip.id);
            setTripStars(totals[childId] || 0);
          } else {
            setActiveTrip(null);
            setTripStars(0);
          }
        } catch { /* non-critical */ }
      }
    } catch (error) {
      console.error('Error loading tab data:', error);
    }
  };

  const loadChildData = async (isSwitch = false) => {
    try {
      if (isSwitch) {
        setContentLoading(true);
      } else {
        setLoading(true);
      }
      const childData = await childProfilesAPI.getChildProfileById(id);
      setChild(childData);

      const profileId = childData.parent_profile_id || childData.owned_by_profile_id;

      // Fetch all family children for the switcher strip
      let siblingList = [childData];
      if (profileId) {
        try {
          const allChildren = await childProfilesAPI.getChildProfiles(profileId);
          const ADULT_ROLES = ['spouse_partner', 'parent', 'sibling', 'grandparent', 'other'];
          siblingList = allChildren.filter(c => !ADULT_ROLES.includes(c.family_role));
          setSiblings(siblingList);
        } catch {
          setSiblings([childData]);
        }
      } else {
        setSiblings([childData]);
      }

      const [tasks, redemptions, achievements, pendingResult] = await Promise.all([
        tasksAPI.getTasksByChild(id),
        rewardsAPI.getRedemptions(id),
        childProfilesAPI.getChildAchievements(id),
        supabase.from('task_completions').select('*', { count: 'exact', head: true }).eq('child_profile_id', id).eq('status', 'pending'),
      ]);

      setPendingApprovalCount(pendingResult.count || 0);

      // Fetch pending counts for all siblings for the avatar dots
      if (siblingList.length > 1) {
        const counts = {};
        await Promise.all(
          siblingList.map(async (s) => {
            const { count } = await supabase
              .from('task_completions')
              .select('*', { count: 'exact', head: true })
              .eq('child_profile_id', s.id)
              .eq('status', 'pending');
            counts[s.id] = count || 0;
          })
        );
        setSiblingPendingCounts(counts);
      } else {
        setSiblingPendingCounts({ [id]: pendingResult.count || 0 });
      }

      setStats({
        completedTasks: tasks.filter(c => c.status === 'approved').length,
        pendingTasks: tasks.filter(c => c.status === 'completed').length,
        totalRedemptions: redemptions.length,
        achievementsEarned: achievements.length,
      });

      // Load active trip for this child
      if (profileId) {
        try {
          const activeTrips = await tripsAPI.getActiveTrips(profileId);
          const childTrip = activeTrips.find(t =>
            t.stars_enabled &&
            (t.trip_participants || []).some(p => p.child_profile_id === id)
          );
          if (childTrip) {
            setActiveTrip(childTrip);
            const totals = await tripsAPI.getTripStarTotals(childTrip.id);
            setTripStars(totals[id] || 0);
          } else {
            setActiveTrip(null);
            setTripStars(0);
          }
        } catch {
          // Non-critical
        }
      }
    } catch (error) {
      console.error('Error loading child data:', error);
      toast.error('Failed to load child data');
    } finally {
      setLoading(false);
      setContentLoading(false);
    }
  };

  const handleSwitch = (childId) => {
    // Optimistically switch the active child in the header immediately
    const target = siblings.find(s => s.id === childId);
    if (target) setChild(target);
    navigate(`/Contacts/family/${childId}?tab=${activeTab}`);
  };

  const handleDelete = async () => {
    try {
      setDeleting(true);
      await childProfilesAPI.deleteChildProfile(child.id);
      await refreshProfiles();
      toast.success('Profile deleted successfully');
      navigate('/Contacts');
    } catch (error) {
      console.error('Error deleting profile:', error);
      toast.error('Failed to delete profile');
      setDeleting(false);
    }
  };


  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-slate-900 mx-auto"></div>
          <p className="mt-4 text-slate-600">Loading child data...</p>
        </div>
      </div>
    );
  }

  if (!child) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-600">Child not found</p>
        <Button onClick={() => navigate('/Contacts')} className="mt-4">
          Back to Contacts
        </Button>
      </div>
    );
  }

  if (ADULT_FAMILY_ROLES.includes(child.family_role)) {
    return (
      <AdultFamilyMemberView
        child={child}
        onUpdate={loadChildData}
        onDelete={() => {}}
      />
    );
  }

  if (viewMode === 'child') {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center justify-between p-3 md:p-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setViewMode('parent')}
            className="gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Parent View
          </Button>
          <Badge variant="secondary" className="gap-1.5 text-xs">
            <Sparkles className="w-3 h-3 text-amber-500" />
            Viewing as {child.display_name || child.child_name}
          </Badge>
        </div>
        <BeginnerProfileView childProfile={child} isParentView={true} />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col pb-6 p-4 md:p-6">
      <div className="flex justify-end mb-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setViewMode('child')}
          className="gap-2"
        >
          <Sparkles className="w-4 h-4 text-amber-500" />
          View as Child
        </Button>
      </div>
      <SimpleProfileHeader
        child={child}
        starsBalance={child.stars_balance || 0}
        starsPending={child.stars_pending || 0}
        onCashIn={() => setCashInOpen(true)}
        siblings={siblings}
        onSwitch={handleSwitch}
        siblingPendingCounts={siblingPendingCounts}
      />

      {contentLoading && (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900"></div>
        </div>
      )}

      {/* Content below header — hidden while switching children */}
      {/* Active trip banner */}
      {!contentLoading && activeTrip && (
        <div
          onClick={() => setTripSheetOpen(true)}
          className="mb-4 rounded-xl border-2 bg-amber-50 cursor-pointer hover:shadow-md transition-shadow"
          style={{ borderColor: activeTrip.color || '#f59e0b' }}
        >
          <div className="px-4 py-3 flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: activeTrip.color || '#f59e0b' }}
            >
              <Plane className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-base leading-tight" style={{ color: activeTrip.color || '#d97706' }}>
                {activeTrip.name}
              </p>
              <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                {activeTrip.destination && (
                  <span className="text-xs text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {activeTrip.destination}
                  </span>
                )}
                <span className="text-xs text-slate-500 flex items-center gap-1">
                  <CalendarDays className="w-3 h-3" />
                  {format(parseISO(activeTrip.start_date), 'MMM d')} – {format(parseISO(activeTrip.end_date), 'MMM d')}
                </span>
              </div>
            </div>
            <div className="text-center shrink-0">
              <div className="flex items-center gap-1.5 bg-white rounded-xl px-3 py-2 shadow-sm border">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                <span className="text-xl font-black text-amber-600">{tripStars}</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">trip stars</p>
            </div>
          </div>
        </div>
      )}

      <PageTabs tabs={['tasks', 'goals', 'activity', 'settings']} defaultTab="tasks" tabBadges={{ activity: pendingApprovalCount }} />

      {!contentLoading && <Tabs value={activeTab} className="flex-1 flex flex-col">
        <TabsContent value="tasks" className="flex-1 mt-0 pb-6">
          <TasksTab
            childId={child.id}
            profileId={child.parent_profile_id}
            childName={child.display_name || child.child_name}
            onUpdate={loadChildData}
            activeTrip={activeTrip}
            awardedById={user?.id}
            onManageTasks={() => setTaskSheetOpen(true)}
            onTripStarsAwarded={() => {
              tripsAPI.getTripStarTotals(activeTrip?.id).then(totals => {
                setTripStars(totals[child.id] || 0);
              }).catch(() => {});
            }}
          />
        </TabsContent>

        <TabsContent value="goals" className="flex-1 mt-0 pb-6">
          <RewardsTab childId={child.id} child={child} profileId={child.parent_profile_id} onUpdate={loadChildData} />
        </TabsContent>

        <TabsContent value="activity" className="flex-1 mt-0 pb-6">
          <ActivityTab childId={child.id} child={child} onUpdate={loadChildData} />
        </TabsContent>

        <TabsContent value="settings" className="flex-1 mt-0 pb-6">
          <SettingsTab
            child={child}
            currentProfileId={activeProfile?.id}
            onUpdate={loadChildData}
            onDelete={() => setShowDeleteDialog(true)}
          />
        </TabsContent>
      </Tabs>}

      <TripDetailSheet
        open={tripSheetOpen}
        onOpenChange={setTripSheetOpen}
        trip={activeTrip}
        onTripUpdated={loadChildData}
      />

      <TaskManagerSheet
        open={taskSheetOpen}
        onOpenChange={setTaskSheetOpen}
        profileId={child?.parent_profile_id}
      />

      <CashInStarsDialog
        open={cashInOpen}
        onOpenChange={setCashInOpen}
        childProfile={child}
        activeTrip={activeTrip}
        tripStars={tripStars}
        isParentView={true}
        onSuccess={loadChildData}
      />

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{child.display_name || child.child_name}'s</strong> profile and all associated data.
              This action cannot be undone and all data will be lost forever.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleting ? 'Deleting...' : 'Delete Profile'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
