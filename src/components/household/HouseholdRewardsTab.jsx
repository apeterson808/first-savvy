import { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import {
  Star, Gift, Plus, Check, X, ClipboardCheck, History, Edit, Trash2, MoreVertical,
} from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useNavigate } from 'react-router-dom';
import { useProfile } from '@/contexts/ProfileContext';
import { supabase } from '@/api/supabaseClient';
import { taskCompletionsAPI } from '@/api/taskCompletions';
import { rewardsAPI } from '@/api/rewards';
import { toast } from 'sonner';
import ChildAvatar from '@/components/children/ChildAvatar';
import { RewardDialog } from '@/components/children/RewardDialog';
import { AwardStarsDialog } from '@/components/children/AwardStarsDialog';
import { PICKER_ICON_MAP } from '@/components/common/AppearancePicker';

const STATUS_STYLES = {
  pending: 'bg-amber-100 text-amber-700',
  approved: 'bg-blue-100 text-blue-700',
  fulfilled: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-600',
};

export default function HouseholdRewardsTab({ children: kids = [], pendingRedemptions = [] }) {
  const navigate = useNavigate();
  const { activeProfile } = useProfile();
  const queryClient = useQueryClient();
  const profileId = activeProfile?.id;

  const [rewards, setRewards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rewardDialogOpen, setRewardDialogOpen] = useState(false);
  const [editingReward, setEditingReward] = useState(null);
  const [awardTarget, setAwardTarget] = useState(null);
  const [processingId, setProcessingId] = useState(null);

  const loadData = async () => {
    if (!profileId) return;
    try {
      setLoading(true);
      const data = await rewardsAPI.getRewards(profileId);
      setRewards(data || []);
    } catch {
      toast.error('Failed to load goals');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [profileId]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['household-pending-redemptions'] });
    queryClient.invalidateQueries({ queryKey: ['household-children'] });
  };

  const handleApproveRedemption = async (redemption) => {
    setProcessingId(redemption.id);
    try {
      await rewardsAPI.approveCashIn(redemption.id);
      toast.success('Cash-in approved');
      invalidate();
    } catch (err) {
      toast.error(err.message || 'Failed to approve');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectRedemption = async (redemption) => {
    setProcessingId(redemption.id);
    try {
      await rewardsAPI.rejectCashIn(redemption.id);
      toast.success('Cash-in declined');
      invalidate();
    } catch (err) {
      toast.error(err.message || 'Failed to decline');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteReward = async (reward) => {
    try {
      await rewardsAPI.deleteReward(reward.id);
      toast.success('Goal removed');
      loadData();
    } catch {
      toast.error('Failed to remove goal');
    }
  };

  const handleAward = async (stars, note) => {
    if (!awardTarget) return;
    try {
      await taskCompletionsAPI.awardStarsDirectly(awardTarget.id, stars, note);
      toast.success(`Awarded ${stars} star${stars !== 1 ? 's' : ''}`);
      invalidate();
    } catch (err) {
      toast.error(err.message || 'Failed to award stars');
    }
  };

  const getChildName = (childId) => {
    const kid = kids.find(k => k.id === childId);
    return kid ? (kid.display_name || kid.child_name) : null;
  };

  return (
    <div className="space-y-5">
      {/* Pending cash-ins */}
      {pendingRedemptions.length > 0 && (
        <Card className="border border-slate-200 shadow-sm">
          <CardHeader className="pb-2 pt-4 px-5">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-[#2b8179]" />
              <span className="font-semibold text-sm text-slate-800">
                Cash-in requests
                <span className="ml-2 text-xs font-normal text-slate-400">{pendingRedemptions.length} pending</span>
              </span>
            </div>
          </CardHeader>
          <CardContent className="px-5 pb-4 space-y-2">
            {pendingRedemptions.map((r) => (
              <div key={r.id} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 bg-slate-50/50">
                <ChildAvatar child={r.child_profiles || {}} size="sm" className="!w-8 !h-8 text-[10px] shadow-none" />
                <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
                  <Gift className="w-4 h-4 text-amber-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {r.child_profiles?.display_name || r.child_profiles?.child_name || 'Kid'}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {r.notes || r.item_name || 'Reward'}
                    {r.metadata?.stars_spent ? ` · ${r.metadata.stars_spent} stars` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <Button
                    size="icon" variant="outline"
                    className="h-8 w-8 border-green-200 text-green-600 hover:bg-green-50 hover:text-green-700"
                    disabled={processingId === r.id}
                    onClick={() => handleApproveRedemption(r)}
                  >
                    <Check className="w-4 h-4" />
                  </Button>
                  <Button
                    size="icon" variant="outline"
                    className="h-8 w-8 border-red-200 text-red-500 hover:bg-red-50 hover:text-red-600"
                    disabled={processingId === r.id}
                    onClick={() => handleRejectRedemption(r)}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Star standings with award shortcut */}
      {kids.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 text-slate-500" />
              <span className="font-semibold text-sm text-slate-800">Star balances</span>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {kids.map((kid) => (
              <Card key={kid.id} className="border border-slate-200 shadow-sm">
                <CardContent className="px-4 py-3 flex items-center gap-3">
                  <ChildAvatar child={kid} size="sm" className="!w-9 !h-9 text-[10px] shadow-none" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {kid.display_name || kid.child_name}
                    </p>
                    <p className="text-xs text-amber-600 font-semibold flex items-center gap-1">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      {kid.stars_balance || 0}
                      {(kid.stars_pending || 0) > 0 && (
                        <span className="text-slate-400 font-normal">· {kid.stars_pending} pending</span>
                      )}
                    </p>
                  </div>
                  <Button
                    variant="ghost" size="icon"
                    className="ml-auto h-7 w-7 text-slate-400 hover:text-amber-600 flex-shrink-0"
                    title={`Award stars to ${kid.display_name || kid.child_name}`}
                    onClick={() => setAwardTarget(kid)}
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Goals/rewards catalog */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Gift className="w-4 h-4 text-slate-500" />
            <span className="font-semibold text-sm text-slate-800">Reward goals</span>
          </div>
          <Button
            size="sm"
            className="bg-[#2b8179] hover:bg-[#236e67] text-white"
            onClick={() => { setEditingReward(null); setRewardDialogOpen(true); }}
          >
            <Plus className="w-4 h-4 mr-1" />
            New Goal
          </Button>
        </div>

        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map(i => <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />)}
          </div>
        ) : rewards.length === 0 ? (
          <Card className="border-dashed border-2 border-slate-200 bg-white">
            <CardContent className="py-10 text-center">
              <Gift className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-500">No reward goals yet</p>
              <p className="text-xs text-slate-400 mt-1">
                Goals kids can save stars toward — a movie night, a special outing
              </p>
              <Button
                className="mt-4"
                onClick={() => { setEditingReward(null); setRewardDialogOpen(true); }}
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Create first goal
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {rewards.map((reward) => {
              const IconComp = PICKER_ICON_MAP[reward.icon] || Gift;
              const childName = getChildName(reward.assigned_to_child_id);
              return (
                <Card key={reward.id} className="border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                  <CardContent className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: reward.color || '#EFCE7B' }}
                      >
                        <IconComp className="w-5 h-5 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm text-slate-900 truncate">{reward.title}</p>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <span className="text-xs font-semibold text-amber-600 flex items-center gap-0.5">
                            <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                            {reward.star_cost}
                          </span>
                          {childName && (
                            <span className="text-xs text-slate-400">for {childName}</span>
                          )}
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0 text-slate-300 hover:text-slate-600">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => { setEditingReward(reward); setRewardDialogOpen(true); }}
                          >
                            <Edit className="h-4 w-4 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-red-600 focus:text-red-600"
                            onClick={() => handleDeleteReward(reward)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Remove
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    {reward.description && (
                      <p className="text-xs text-slate-400 truncate mt-2">{reward.description}</p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent redemptions history */}
      <RecentRedemptions profileId={profileId} />

      <RewardDialog
        isOpen={rewardDialogOpen}
        onClose={() => { setRewardDialogOpen(false); setEditingReward(null); }}
        profileId={profileId}
        childId={editingReward?.assigned_to_child_id || null}
        reward={editingReward}
        onSuccess={() => loadData()}
      />

      <AwardStarsDialog
        open={!!awardTarget}
        onOpenChange={(open) => { if (!open) setAwardTarget(null); }}
        onAward={handleAward}
        childName={awardTarget?.display_name || awardTarget?.child_name || ''}
      />
    </div>
  );
}

function RecentRedemptions({ profileId }) {
  const { activeProfile } = useProfile();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profileId) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const { data: myKids } = await supabase
          .from('child_profiles')
          .select('id')
          .eq('parent_profile_id', profileId)
          .eq('is_active', true);
        const ids = (myKids || []).map(k => k.id);
        if (ids.length === 0) { setItems([]); return; }
        const { data, error } = await supabase
          .from('reward_redemptions')
          .select(`
            *,
            child_profiles (id, child_name, display_name, avatar_url)
          `)
          .in('child_profile_id', ids)
          .neq('status', 'pending')
          .order('requested_at', { ascending: false })
          .limit(12);
        if (!cancelled) setItems(error ? [] : (data || []));
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [profileId]);

  if (loading) {
    return <div className="h-16 bg-slate-100 rounded-xl animate-pulse" />;
  }

  if (items.length === 0) return null;

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <History className="w-4 h-4 text-slate-500" />
        <span className="font-semibold text-sm text-slate-800">Recent redemptions</span>
      </div>
      <div className="space-y-1.5">
        {items.map((r) => (
          <div key={r.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-white border border-slate-100">
            <ChildAvatar child={r.child_profiles || {}} size="sm" className="!w-7 !h-7 text-[9px] shadow-none" />
            <div className="flex-1 min-w-0">
              <p className="text-sm text-slate-800 truncate">
                {r.child_profiles?.display_name || r.child_profiles?.child_name || 'Kid'}
                <span className="text-slate-400"> · {r.notes || r.item_name || 'Redemption'}</span>
              </p>
            </div>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${STATUS_STYLES[r.status] || 'bg-slate-100 text-slate-500'}`}>
              {r.status}
            </span>
            <span className="text-[11px] text-slate-400 flex-shrink-0 hidden sm:block">
              {formatDistanceToNow(new Date(r.requested_at), { addSuffix: true })}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
