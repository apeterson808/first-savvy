import { useState, useEffect } from 'react';
import { rewardsAPI } from '@/api/rewards';
import { tripsAPI } from '@/api/trips';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Award, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { RewardDialog } from './RewardDialog';
import { RewardCard } from './RewardCard';
import { CashInStarsDialog } from './CashInStarsDialog';

export function RewardsTab({ childId, child, profileId, onUpdate }) {
  const [rewards, setRewards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRewardDialogOpen, setIsRewardDialogOpen] = useState(false);
  const [editingReward, setEditingReward] = useState(null);
  const [isCashInOpen, setIsCashInOpen] = useState(false);
  const [activeTrip, setActiveTrip] = useState(null);
  const [tripStars, setTripStars] = useState(0);

  useEffect(() => {
    loadRewardsData();
  }, [childId]);

  const loadRewardsData = async () => {
    if (!profileId || !childId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const rewardsData = await rewardsAPI.getRewardsByChild(childId);
      setRewards(rewardsData || []);

      // Load active trip for Cash In dialog
      try {
        const activeTrips = await tripsAPI.getActiveTripsForChild(childId);
        const trip = activeTrips.find(t => t.stars_enabled);
        if (trip) {
          setActiveTrip(trip);
          const totals = await tripsAPI.getTripStarTotals(trip.id);
          setTripStars(totals[childId] || 0);
        } else {
          setActiveTrip(null);
          setTripStars(0);
        }
      } catch {
        // Non-critical
      }
    } catch (error) {
      console.error('Error loading rewards:', error);
      toast.error('Failed to load rewards');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading rewards...</div>;
  }

  const handleRewardSuccess = () => {
    loadRewardsData();
    if (onUpdate) onUpdate();
  };

  const handleCashInSuccess = () => {
    if (onUpdate) onUpdate();
    loadRewardsData();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Rewards</h3>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            onClick={() => setIsCashInOpen(true)}
          >
            <ShoppingBag className="mr-2 h-4 w-4" />
            Cash In Stars
          </Button>
          <Button size="sm" onClick={() => { setEditingReward(null); setIsRewardDialogOpen(true); }}>
            <Plus className="mr-2 h-4 w-4" />
            Add Reward
          </Button>
        </div>
      </div>

      {rewards.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-8">
              <Award className="mx-auto h-12 w-12 text-slate-400" />
              <p className="mt-2 text-slate-600">No rewards yet</p>
              <Button className="mt-4" size="sm" onClick={() => setIsRewardDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Create First Reward
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {rewards.map((reward) => (
            <RewardCard
              key={reward.id}
              reward={reward}
              starBalance={child?.stars_balance ?? 0}
              isRedeemed={reward.status === 'redeemed'}
              onEdit={(r) => { setEditingReward(r); setIsRewardDialogOpen(true); }}
              onDelete={async (rewardId) => {
                try {
                  await rewardsAPI.deleteReward(rewardId);
                  toast.success('Reward deleted');
                  loadRewardsData();
                  if (onUpdate) onUpdate();
                } catch {
                  toast.error('Failed to delete reward');
                }
              }}
              onRedeem={async (rewardId) => {
                try {
                  await rewardsAPI.redeemReward(childId, rewardId);
                  toast.success('Reward redeemed!');
                  loadRewardsData();
                  if (onUpdate) onUpdate();
                } catch (error) {
                  toast.error(error.message || 'Failed to redeem reward');
                }
              }}
            />
          ))}
        </div>
      )}

      <RewardDialog
        isOpen={isRewardDialogOpen}
        onClose={() => { setIsRewardDialogOpen(false); setEditingReward(null); }}
        profileId={profileId}
        childId={childId}
        onSuccess={handleRewardSuccess}
        reward={editingReward}
      />

      <CashInStarsDialog
        open={isCashInOpen}
        onOpenChange={setIsCashInOpen}
        childProfile={child}
        activeTrip={activeTrip}
        tripStars={tripStars}
        onSuccess={handleCashInSuccess}
      />
    </div>
  );
}
