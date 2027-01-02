import React, { useState, useEffect } from 'react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { format } from 'date-fns';
import { Plane, Star, Timer } from 'lucide-react';

const EVENT_COLORS = [
  { value: '#3b82f6', label: 'Blue' },
  { value: '#10b981', label: 'Green' },
  { value: '#f59e0b', label: 'Amber' },
  { value: '#ef4444', label: 'Red' },
  { value: '#ec4899', label: 'Pink' },
  { value: '#06b6d4', label: 'Cyan' },
  { value: '#84cc16', label: 'Lime' },
  { value: '#64748b', label: 'Slate' },
];

export default function EventDialog({ open, onOpenChange, event, defaultDate, childProfiles = [], adults = [], showCountdownField = false, onSave }) {
  const [isTrip, setIsTrip] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [allDay, setAllDay] = useState(true);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [assignedPerson, setAssignedPerson] = useState('none');
  const [color, setColor] = useState('#3b82f6');
  const [saving, setSaving] = useState(false);
  const [tripStartDate, setTripStartDate] = useState('');
  const [tripEndDate, setTripEndDate] = useState('');
  const [destination, setDestination] = useState('');
  const [starsEnabled, setStarsEnabled] = useState(true);
  const [selectedParticipants, setSelectedParticipants] = useState([]);
  const [showCountdown, setShowCountdown] = useState(false);
  const isMobile = useIsMobile();

  const isEditing = !!event;
  const editingTrip = isEditing && !!event?.trip_id;

  useEffect(() => {
    if (!open) return;
    if (event) {
      setIsTrip(!!event.trip_id);
      setTitle(event.title || '');
      setDescription(event.description || '');
      setEventDate(event.event_date || '');
      setAllDay(event.all_day !== false);
      setStartTime(event.start_time || '');
      setEndTime(event.end_time || '');
      setAssignedPerson(
        event.assigned_to_child_id
          ? `child:${event.assigned_to_child_id}`
          : event.assigned_to_user_id
            ? `adult:${event.assigned_to_user_id}`
            : 'none'
      );
      setColor(event.color || '#3b82f6');
      setShowCountdown(!!event.show_countdown);
    } else {
      const dateStr = defaultDate ? format(defaultDate, 'yyyy-MM-dd') : '';
      setIsTrip(false);
      setTitle('');
      setDescription('');
      setEventDate(dateStr);
      setAllDay(true);
      setStartTime('');
      setEndTime('');
      setAssignedPerson('none');
      setColor('#3b82f6');
      setTripStartDate(dateStr);
      setTripEndDate(dateStr);
      setDestination('');
      setStarsEnabled(true);
      setSelectedParticipants(childProfiles.map(c => c.id));
      setShowCountdown(false);
    }
  }, [open, event, defaultDate]);

  const handleTripToggle = (checked) => {
    setIsTrip(checked);
    setColor(checked ? '#f59e0b' : '#3b82f6');
    if (checked && selectedParticipants.length === 0) {
      setSelectedParticipants(childProfiles.map(c => c.id));
    }
  };

  const toggleParticipant = (childId) => {
    setSelectedParticipants(prev =>
      prev.includes(childId) ? prev.filter(id => id !== childId) : [...prev, childId]
    );
  };

  const handleSave = async () => {
    if (!title.trim()) return;
    if (isTrip && (!tripStartDate || !tripEndDate)) return;
    if (!isTrip && !eventDate) return;
    setSaving(true);
    try {
      if (isTrip) {
        await onSave({
          _isTrip: true,
          name: title.trim(),
          destination: destination.trim() || null,
          start_date: tripStartDate,
          end_date: tripEndDate,
          color,
          notes: description.trim() || null,
          stars_enabled: starsEnabled,
          participant_child_ids: selectedParticipants,
        });
      } else {
        await onSave({
          title: title.trim(),
          description: description.trim(),
          event_date: eventDate,
          all_day: allDay,
          start_time: !allDay && startTime ? startTime : null,
          end_time: !allDay && endTime ? endTime : null,
          assigned_to_child_id: assignedPerson.startsWith('child:') ? assignedPerson.slice(6) : null,
          assigned_to_user_id: assignedPerson.startsWith('adult:') ? assignedPerson.slice(6) : null,
          color,
          show_countdown: showCountdown,
        });
      }
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  const isSaveDisabled = saving || !title.trim() ||
    (isTrip ? (!tripStartDate || !tripEndDate) : !eventDate);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? 'bottom' : 'right'}
        container={typeof document !== 'undefined' ? document.body : undefined}
        className={isMobile
          ? 'h-[90vh] rounded-t-xl p-0 flex flex-col z-[60]'
          : 'w-full sm:max-w-md p-0 flex flex-col z-[60]'}
      >

        {/* Header */}
        <div className="flex items-center gap-2 px-4 pt-5 pb-4 border-b shrink-0">
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-semibold leading-tight">
              {isEditing ? (editingTrip ? 'Edit Trip' : 'Edit Event') : 'Add Event'}
            </h2>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">

          {!isEditing && childProfiles.length > 0 && (
            <div className="flex items-center justify-between p-3 rounded-lg bg-amber-50 border border-amber-200">
              <div className="flex items-center gap-2">
                <Plane className="w-4 h-4 text-amber-600" />
                <div>
                  <p className="text-sm font-medium text-amber-900">This is a Trip</p>
                  <p className="text-xs text-amber-600">Multi-day · Star earning for kids</p>
                </div>
              </div>
              <Switch
                checked={isTrip}
                onCheckedChange={handleTripToggle}
                className="data-[state=checked]:bg-amber-500"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label>{isTrip ? 'Trip Name' : 'Event Title'}</Label>
            <Input
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder={isTrip ? 'e.g. Beach Vacation...' : 'e.g. Doctor appointment...'}
            />
          </div>

          {isTrip && (
            <div className="space-y-1.5">
              <Label>Destination (optional)</Label>
              <Input
                value={destination}
                onChange={e => setDestination(e.target.value)}
                placeholder="e.g. Florida, Grandma's house..."
              />
            </div>
          )}

          {isTrip ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={tripStartDate}
                  onChange={e => {
                    setTripStartDate(e.target.value);
                    if (tripEndDate && e.target.value > tripEndDate) setTripEndDate(e.target.value);
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label>End Date</Label>
                <Input type="date" value={tripEndDate} min={tripStartDate} onChange={e => setTripEndDate(e.target.value)} />
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label>Date</Label>
              <Input type="date" value={eventDate} onChange={e => setEventDate(e.target.value)} />
            </div>
          )}

          {!isTrip && (
            <>
              <div className="flex items-center justify-between">
                <Label htmlFor="all-day-toggle">All Day</Label>
                <Switch id="all-day-toggle" checked={allDay} onCheckedChange={setAllDay} />
              </div>
              {!allDay && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Start Time</Label>
                    <Input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>End Time</Label>
                    <Input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} />
                  </div>
                </div>
              )}
            </>
          )}

          {!isTrip && (childProfiles.length > 0 || adults.length > 0) && (
            <div className="space-y-1.5">
              <Label>For</Label>
              <Select value={assignedPerson} onValueChange={setAssignedPerson}>
                <SelectTrigger>
                  <SelectValue placeholder="Whole family" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Whole family</SelectItem>
                  {adults.map(adult => (
                    <SelectItem key={adult.userId} value={`adult:${adult.userId}`}>
                      {adult.name}
                    </SelectItem>
                  ))}
                  {childProfiles.map(child => (
                    <SelectItem key={child.id} value={`child:${child.id}`}>
                      {child.display_name || child.child_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {isTrip && childProfiles.length > 0 && (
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

          {isTrip && (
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
          )}

          {!isTrip && showCountdownField && (
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-2">
                <Timer className="w-4 h-4 text-[#14507f]" />
                <div>
                  <p className="text-sm font-medium">Show countdown</p>
                  <p className="text-xs text-muted-foreground">Feature this event in "Coming up" with a days-left countdown</p>
                </div>
              </div>
              <Switch checked={showCountdown} onCheckedChange={setShowCountdown} className="data-[state=checked]:bg-[#2b8179]" />
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Color</Label>
            <div className="flex gap-2 flex-wrap">
              {EVENT_COLORS.map(c => (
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
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Any additional details..."
              rows={2}
              className="resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-4 py-4 border-t shrink-0">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            className={`flex-1 ${isTrip ? 'bg-amber-500 hover:bg-amber-600 text-white' : ''}`}
            onClick={handleSave}
            disabled={isSaveDisabled}
          >
            {saving ? 'Saving...' : isTrip ? (isEditing ? 'Save Trip' : 'Create Trip') : (isEditing ? 'Save Changes' : 'Add Event')}
          </Button>
        </div>

      </SheetContent>
    </Sheet>
  );
}
