import React, { useState, useEffect } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Plane, Star, Plus, Minus, Check, MapPin, CalendarDays,
  ChevronRight, Coins
} from 'lucide-react';
import { format, parseISO, differenceInDays } from 'date-fns';
import { tripsAPI } from '@/api/trips';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/contexts/ProfileContext';

function AwardStarsInline({ child, tripId, awardedBy, onAwarded }) {
  const [open, setOpen] = useState(false);
  const [stars, setStars] = useState(1);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAward = async () => {
    setSaving(true);
    try {
      await tripsAPI.awardStars(tripId, child.id, stars, reason || null, awardedBy);
      toast.success(`Awarded ${stars} star${stars !== 1 ? 's' : ''} to ${child.display_name || child.child_name}`);
      setOpen(false);
      setStars(1);
      setReason('');
      onAwarded();
    } catch (err) {
      toast.error('Failed to award stars');
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="h-7 px-2 text-xs gap-1 border-amber-300 text-amber-700 hover:bg-amber-50"
        onClick={() => setOpen(true)}
      >
        <Star className="w-3 h-3 fill-amber-500" />
        Award
      </Button>
    );
  }

  return (
    <div className="mt-2 p-3 rounded-lg bg-amber-50 border border-amber-200 space-y-2">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-7 w-7"
          onClick={() => setStars(Math.max(1, stars - 1))}
          disabled={stars <= 1}
        >
          <Minus className="w-3 h-3" />
        </Button>
        <div className="flex items-center gap-1.5">
          <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
          <Input
            type="number"
            min={1}
            max={50}
            value={stars}
            onChange={e => {
              const v = parseInt(e.target.value, 10);
              if (!isNaN(v)) setStars(Math.min(50, Math.max(1, v)));
            }}
            className="w-14 text-center font-bold h-7 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-7 w-7"
          onClick={() => setStars(Math.min(50, stars + 1))}
          disabled={stars >= 50}
        >
          <Plus className="w-3 h-3" />
        </Button>
      </div>
      <Textarea
        placeholder="What did they do? (optional)"
        value={reason}
        onChange={e => setReason(e.target.value)}
        rows={2}
        className="resize-none text-sm"
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          className="flex-1 h-8 bg-amber-500 hover:bg-amber-600 text-white text-xs"
          onClick={handleAward}
          disabled={saving}
        >
          <Star className="w-3 h-3 mr-1 fill-white" />
          {saving ? 'Awarding...' : `Award ${stars} Star${stars !== 1 ? 's' : ''}`}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 text-xs"
          onClick={() => { setOpen(false); setReason(''); setStars(1); }}
          disabled={saving}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}

export default function TripDetailSheet({ open, onOpenChange, trip, onTripUpdated }) {
  const { user } = useAuth();
  const { activeProfile } = useProfile();
  const [awards, setAwards] = useState([]);
  const [starTotals, setStarTotals] = useState({});
  const [unbankedTotals, setUnbankedTotals] = useState({});
  const [bankingChildId, setBankingChildId] = useState(null);
  const [completing, setCompleting] = useState(false);
  const [loadingAwards, setLoadingAwards] = useState(false);

  useEffect(() => {
    if (open && trip) {
      loadAwards();
    }
  }, [open, trip?.id]);

  const loadAwards = async () => {
    if (!trip) return;
    setLoadingAwards(true);
    try {
      const [awardsData, totalsData, unbankedData] = await Promise.all([
        tripsAPI.getAwardsForTrip(trip.id),
        tripsAPI.getTripStarTotals(trip.id),
        tripsAPI.getUnbankedStarTotals(trip.id),
      ]);
      setAwards(awardsData);
      setStarTotals(totalsData);
      setUnbankedTotals(unbankedData);
    } finally {
      setLoadingAwards(false);
    }
  };

  const handleBankStars = async (childId) => {
    setBankingChildId(childId);
    try {
      const { banked } = await tripsAPI.bankStarsForChild(trip.id, childId, {
        profileId: activeProfile?.id,
        actorUserId: user?.id,
        actorName: user?.user_metadata?.full_name || user?.email || 'Parent',
      });
      const childName = trip.trip_participants?.find(p => p.child_profile_id === childId)
        ?.child_profiles?.display_name || 'Child';
      toast.success(`Banked ${banked} star${banked !== 1 ? 's' : ''} for ${childName}`);
      onTripUpdated();
      loadAwards();
    } catch {
      toast.error('Failed to bank stars');
    } finally {
      setBankingChildId(null);
    }
  };

  const handleCompleteTrip = async () => {
    setCompleting(true);
    try {
      await tripsAPI.completeTrip(trip.id, {
        profileId: activeProfile?.id,
        actorUserId: user?.id,
        actorName: user?.user_metadata?.full_name || user?.email || 'Parent',
      });
      toast.success(`"${trip.name}" marked as complete`);
      onTripUpdated();
      onOpenChange(false);
    } catch {
      toast.error('Failed to complete trip');
    } finally {
      setCompleting(false);
    }
  };

  if (!trip) return null;

  const participants = trip.trip_participants || [];
  const tripDays = differenceInDays(parseISO(trip.end_date), parseISO(trip.start_date)) + 1;
  const isActive = trip.status === 'active';

  const recentAwards = awards.slice(0, 10);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md flex flex-col p-0">
        {/* Header */}
        <div className="p-5 pr-12 border-b" style={{ borderTop: `4px solid ${trip.color || '#f59e0b'}` }}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${trip.color || '#f59e0b'}20` }}
              >
                <Plane className="w-5 h-5" style={{ color: trip.color || '#f59e0b' }} />
              </div>
              <div>
                <h2 className="font-bold text-lg leading-tight">{trip.name}</h2>
                {trip.destination && (
                  <p className="text-sm text-muted-foreground flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {trip.destination}
                  </p>
                )}
              </div>
            </div>
            <Badge variant={isActive ? 'default' : 'secondary'} className={isActive ? 'bg-green-500' : ''}>
              {isActive ? 'Active' : 'Completed'}
            </Badge>
          </div>

          <div className="mt-3 flex items-center gap-3 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <CalendarDays className="w-3.5 h-3.5" />
              {format(parseISO(trip.start_date), 'MMM d')} – {format(parseISO(trip.end_date), 'MMM d, yyyy')}
            </span>
            <span className="text-xs">·</span>
            <span>{tripDays} day{tripDays !== 1 ? 's' : ''}</span>
          </div>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-5 space-y-6">

            {/* Participants & Stars */}
            {participants.length > 0 && trip.stars_enabled && (
              <section>
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                  Stars Earned
                </h3>
                <div className="space-y-2">
                  {participants.map(p => {
                    const child = p.child_profiles;
                    if (!child) return null;
                    const total = starTotals[p.child_profile_id] || 0;
                    const unbanked = unbankedTotals[p.child_profile_id] || 0;
                    const childName = child.display_name || child.child_name;

                    return (
                      <div key={p.id} className="rounded-lg border p-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-sm font-bold text-slate-600 shrink-0">
                            {child.avatar_url
                              ? <img src={child.avatar_url} alt={childName} className="w-8 h-8 rounded-full object-cover" />
                              : childName.charAt(0).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium">{childName}</p>
                            <p className="text-xs text-muted-foreground flex items-center gap-0.5">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                              {total} star{total !== 1 ? 's' : ''} earned
                              {unbanked > 0 && total !== unbanked && (
                                <span className="ml-1 text-amber-600">({unbanked} unbanked)</span>
                              )}
                            </p>
                          </div>
                          {isActive && (
                            <AwardStarsInline
                              child={child}
                              tripId={trip.id}
                              awardedBy={user?.id}
                              onAwarded={loadAwards}
                            />
                          )}
                          {unbanked > 0 && (
                            <Button
                              size="sm"
                              className="h-7 px-2 text-xs gap-1 bg-amber-500 hover:bg-amber-600 text-white"
                              onClick={() => handleBankStars(p.child_profile_id)}
                              disabled={bankingChildId === p.child_profile_id}
                            >
                              <Coins className="w-3 h-3" />
                              {bankingChildId === p.child_profile_id ? 'Banking...' : `Bank ${unbanked}`}
                            </Button>
                          )}
                          {unbanked === 0 && total > 0 && (
                            <Badge variant="outline" className="text-xs border-green-300 text-green-600 bg-green-50 gap-1">
                              <Check className="w-2.5 h-2.5" />
                              Banked
                            </Badge>
                          )}
                        </div>

                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Participants without stars */}
            {participants.length > 0 && !trip.stars_enabled && (
              <section>
                <h3 className="text-sm font-semibold mb-3">Who's Going</h3>
                <div className="flex flex-wrap gap-2">
                  {participants.map(p => {
                    const child = p.child_profiles;
                    if (!child) return null;
                    const childName = child.display_name || child.child_name;
                    return (
                      <Badge key={p.id} variant="secondary" className="gap-1.5 py-1 px-2.5">
                        <span className="font-medium">{childName}</span>
                      </Badge>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Award Log */}
            {recentAwards.length > 0 && (
              <section>
                <h3 className="text-sm font-semibold mb-3">Award Log</h3>
                <div className="space-y-2">
                  {recentAwards.map(award => {
                    const child = award.child_profiles;
                    const childName = child?.display_name || child?.child_name || 'Child';
                    return (
                      <div key={award.id} className="flex items-start gap-2.5 py-2 border-b last:border-0">
                        <div className="w-5 h-5 rounded-full bg-amber-100 flex items-center justify-center shrink-0 mt-0.5">
                          <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm">
                            <span className="font-medium">{childName}</span>
                            {award.reason && (
                              <span className="text-muted-foreground"> — {award.reason}</span>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(award.awarded_at), 'MMM d, h:mm a')}
                          </p>
                        </div>
                        <span className="text-sm font-semibold text-amber-600 shrink-0">
                          +{award.stars}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Notes */}
            {trip.notes && (
              <section>
                <h3 className="text-sm font-semibold mb-2">Notes</h3>
                <p className="text-sm text-muted-foreground">{trip.notes}</p>
              </section>
            )}

          </div>
        </ScrollArea>

        {/* Footer actions */}
        {isActive && (
          <div className="border-t p-4">
            <Button
              variant="outline"
              className="w-full border-green-300 text-green-700 hover:bg-green-50"
              onClick={handleCompleteTrip}
              disabled={completing}
            >
              <Check className="w-4 h-4 mr-2" />
              {completing ? 'Completing...' : 'Mark Trip as Complete'}
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
