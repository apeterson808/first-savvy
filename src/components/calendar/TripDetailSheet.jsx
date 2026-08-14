import React, { useState, useEffect } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import {
  Plane, Star, Plus, Minus, Check, MapPin, CalendarDays,
  Pencil, Trash2,
} from 'lucide-react';
import { endOfDay, format, parseISO, differenceInDays } from 'date-fns';
import { tripsAPI } from '@/api/trips';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/contexts/ProfileContext';
import { useQueryClient } from '@tanstack/react-query';

const TRIP_COLORS = [
  { value: '#f59e0b', label: 'Amber' },
  { value: '#3b82f6', label: 'Blue' },
  { value: '#10b981', label: 'Green' },
  { value: '#ef4444', label: 'Red' },
  { value: '#ec4899', label: 'Pink' },
  { value: '#06b6d4', label: 'Cyan' },
  { value: '#84cc16', label: 'Lime' },
  { value: '#64748b', label: 'Slate' },
];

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
            onFocus={(e) => e.target.select()}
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

function EditTripForm({ trip, childProfiles, onSave, onCancel, saving }) {
  const [name, setName] = useState(trip.name || '');
  const [destination, setDestination] = useState(trip.destination || '');
  const [startDate, setStartDate] = useState(trip.start_date || '');
  const [endDate, setEndDate] = useState(trip.end_date || '');
  const [color, setColor] = useState(trip.color || '#f59e0b');
  const [notes, setNotes] = useState(trip.notes || '');
  const [starsEnabled, setStarsEnabled] = useState(trip.stars_enabled !== false);
  const [selectedParticipants, setSelectedParticipants] = useState(
    (trip.trip_participants || []).map(p => p.child_profile_id)
  );

  const toggleParticipant = (childId) => {
    setSelectedParticipants(prev =>
      prev.includes(childId) ? prev.filter(id => id !== childId) : [...prev, childId]
    );
  };

  const handleSave = () => {
    onSave({
      name: name.trim(),
      destination: destination.trim() || null,
      start_date: startDate,
      end_date: endDate,
      color,
      notes: notes.trim() || null,
      stars_enabled: starsEnabled,
      participant_child_ids: selectedParticipants,
    });
  };

  const isSaveDisabled = saving || !name.trim() || !startDate || !endDate;

  return (
    <div className="p-5 space-y-4">
      <div className="space-y-1.5">
        <Label>Trip Name</Label>
        <Input
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="e.g. Beach Vacation..."
        />
      </div>

      <div className="space-y-1.5">
        <Label>Destination (optional)</Label>
        <Input
          value={destination}
          onChange={e => setDestination(e.target.value)}
          placeholder="e.g. Florida, Grandma's house..."
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Start Date</Label>
          <Input
            type="date"
            value={startDate}
            onChange={e => {
              setStartDate(e.target.value);
              if (endDate && e.target.value > endDate) setEndDate(e.target.value);
            }}
          />
        </div>
        <div className="space-y-1.5">
          <Label>End Date</Label>
          <Input
            type="date"
            value={endDate}
            min={startDate}
            onChange={e => setEndDate(e.target.value)}
          />
        </div>
      </div>

      {childProfiles.length > 0 && (
        <div className="space-y-1.5">
          <Label>Who's going</Label>
          <div className="flex flex-wrap gap-2">
            {childProfiles.map(child => {
              const selected = selectedParticipants.includes(child.id);
              return (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => toggleParticipant(child.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-all ${
                    selected
                      ? 'bg-amber-500 border-amber-500 text-white'
                      : 'bg-white border-slate-300 text-slate-600 hover:border-amber-400'
                  }`}
                >
                  {child.display_name || child.child_name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between p-3 rounded-lg border">
        <div className="flex items-center gap-2">
          <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
          <div>
            <p className="text-sm font-medium">Star Earning</p>
            <p className="text-xs text-muted-foreground">Award stars for good behavior on the trip</p>
          </div>
        </div>
        <Switch checked={starsEnabled} onCheckedChange={setStarsEnabled} className="data-[state=checked]:bg-amber-500" />
      </div>

      <div className="space-y-1.5">
        <Label>Color</Label>
        <div className="flex gap-2 flex-wrap">
          {TRIP_COLORS.map(c => (
            <button
              key={c.value}
              type="button"
              onClick={() => setColor(c.value)}
              className="w-7 h-7 rounded-full transition-transform hover:scale-110 focus:outline-none"
              style={{ backgroundColor: c.value, outline: color === c.value ? `3px solid ${c.value}` : 'none', outlineOffset: 2 }}
              title={c.label}
            />
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Notes (optional)</Label>
        <Textarea
          value={notes}
          onChange={e => setNotes(e.target.value)}
          placeholder="Any additional details..."
          rows={2}
          className="resize-none text-sm"
        />
      </div>

      <div className="flex gap-2 pt-2">
        <Button variant="outline" className="flex-1" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button
          className="flex-1 bg-amber-500 hover:bg-amber-600 text-white"
          onClick={handleSave}
          disabled={isSaveDisabled}
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </div>
  );
}

export default function TripDetailSheet({ open, onOpenChange, trip, onTripUpdated }) {
  const { user } = useAuth();
  const { activeProfile } = useProfile();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const [awards, setAwards] = useState([]);
  const [starTotals, setStarTotals] = useState({});
  const [completing, setCompleting] = useState(false);
  const [loadingAwards, setLoadingAwards] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (open && trip) {
      loadAwards();
      setIsEditing(false);
    }
  }, [open, trip?.id]);

  const loadAwards = async () => {
    if (!trip) return;
    setLoadingAwards(true);
    try {
      const [awardsData, totalsData] = await Promise.all([
        tripsAPI.getAwardsForTrip(trip.id),
        tripsAPI.getTripStarTotals(trip.id),
      ]);
      setAwards(awardsData);
      setStarTotals(totalsData);
    } finally {
      setLoadingAwards(false);
    }
  };

  const handleCompleteTrip = async () => {
    setCompleting(true);
    try {
      await tripsAPI.completeTrip(trip.id);
      toast.success(`"${trip.name}" marked as complete`);
      onTripUpdated();
      onOpenChange(false);
    } catch {
      toast.error('Failed to complete trip');
    } finally {
      setCompleting(false);
    }
  };

  const handleSaveEdit = async (tripData) => {
    setSavingEdit(true);
    try {
      await tripsAPI.updateTrip(trip.id, activeProfile.id, tripData);
      toast.success('Trip updated');
      await queryClient.invalidateQueries({ queryKey: ['trips'] });
      await queryClient.invalidateQueries({ queryKey: ['calendarEvents'] });
      setIsEditing(false);
      onTripUpdated();
    } catch (err) {
      toast.error('Failed to update trip');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteTrip = async () => {
    setDeleting(true);
    try {
      await tripsAPI.deleteTrip(trip.id);
      toast.success('Trip deleted');
      await queryClient.invalidateQueries({ queryKey: ['trips'] });
      await queryClient.invalidateQueries({ queryKey: ['calendarEvents'] });
      setDeleteDialogOpen(false);
      onOpenChange(false);
      onTripUpdated();
    } catch (err) {
      toast.error('Failed to delete trip');
    } finally {
      setDeleting(false);
    }
  };

  if (!trip) return null;

  const participants = trip.trip_participants || [];
  const tripDays = differenceInDays(parseISO(trip.end_date), parseISO(trip.start_date)) + 1;
  const isActive = trip.status === 'active';
  const isPastEndDate = new Date() > endOfDay(parseISO(trip.end_date));
  const recentAwards = awards.slice(0, 10);

  if (isEditing) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side={isMobile ? 'bottom' : 'right'}
          container={typeof document !== 'undefined' ? document.body : undefined}
          className={isMobile
            ? 'h-[90vh] rounded-t-xl flex flex-col p-0 z-[60]'
            : 'w-full sm:max-w-md flex flex-col p-0 z-[60]'}
        >
          <SheetHeader className="p-5 pr-12 border-b">
            <SheetTitle className="flex items-center gap-2">
              <Pencil className="w-4 h-4" />
              Edit Trip
            </SheetTitle>
          </SheetHeader>
          <ScrollArea className="flex-1">
            <EditTripForm
              trip={trip}
              childProfiles={participants.map(p => p.child_profiles).filter(Boolean)}
              onSave={handleSaveEdit}
              onCancel={() => setIsEditing(false)}
              saving={savingEdit}
            />
          </ScrollArea>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? 'bottom' : 'right'}
        container={typeof document !== 'undefined' ? document.body : undefined}
        className={isMobile
          ? 'h-[90vh] rounded-t-xl flex flex-col p-0 z-[60]'
          : 'w-full sm:max-w-md flex flex-col p-0 z-[60]'}
      >
        {/* Header */}
        <div className="p-5 pr-12 border-b" style={{ borderBottom: `3px solid ${trip.color || '#f59e0b'}` }}>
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

          {/* Edit / Delete buttons */}
          <div className="mt-3 flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5"
              onClick={() => setIsEditing(true)}
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Trip
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5 border-red-200 text-red-600 hover:bg-red-50 hover:border-red-300"
              onClick={() => setDeleteDialogOpen(true)}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </Button>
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
        {isActive && isPastEndDate && (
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

      {/* Delete confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this trip?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{trip.name}" and all its calendar events and star awards. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteTrip}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {deleting ? 'Deleting...' : 'Delete Trip'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Sheet>
  );
}
