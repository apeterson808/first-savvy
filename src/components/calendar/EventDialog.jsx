import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { format } from 'date-fns';
import { Plane, Star, X } from 'lucide-react';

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

export default function EventDialog({ open, onOpenChange, event, defaultDate, childProfiles = [], onSave }) {
  const [isTrip, setIsTrip] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [allDay, setAllDay] = useState(true);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [assignedChild, setAssignedChild] = useState('none');
  const [color, setColor] = useState('#3b82f6');
  const [saving, setSaving] = useState(false);
  const [tripStartDate, setTripStartDate] = useState('');
  const [tripEndDate, setTripEndDate] = useState('');
  const [destination, setDestination] = useState('');
  const [starsEnabled, setStarsEnabled] = useState(true);
  const [selectedParticipants, setSelectedParticipants] = useState([]);
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  const isEditing = !!event;
  const editingTrip = isEditing && !!event?.trip_id;

  useEffect(() => {
    if (open) {
      setMounted(true);
      // one-frame delay so CSS transition fires from translateX(100%) → translateX(0)
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    } else {
      setVisible(false);
      const t = setTimeout(() => setMounted(false), 300);
      return () => clearTimeout(t);
    }
  }, [open]);

  useEffect(() => {
    if (event) {
      setIsTrip(!!event.trip_id);
      setTitle(event.title || '');
      setDescription(event.description || '');
      setEventDate(event.event_date || '');
      setAllDay(event.all_day !== false);
      setStartTime(event.start_time || '');
      setEndTime(event.end_time || '');
      setAssignedChild(event.assigned_to_child_id || 'none');
      setColor(event.color || '#3b82f6');
    } else {
      const dateStr = defaultDate ? format(defaultDate, 'yyyy-MM-dd') : '';
      setIsTrip(false);
      setTitle('');
      setDescription('');
      setEventDate(dateStr);
      setAllDay(true);
      setStartTime('');
      setEndTime('');
      setAssignedChild('none');
      setColor('#3b82f6');
      setTripStartDate(dateStr);
      setTripEndDate(dateStr);
      setDestination('');
      setStarsEnabled(true);
      setSelectedParticipants(childProfiles.map(c => c.id));
    }
  }, [event, defaultDate, open]);

  const handleTripToggle = (checked) => {
    setIsTrip(checked);
    if (checked) {
      setColor('#f59e0b');
      if (!tripStartDate) setTripStartDate(eventDate);
      if (!tripEndDate) setTripEndDate(eventDate);
      if (selectedParticipants.length === 0) {
        setSelectedParticipants(childProfiles.map(c => c.id));
      }
    } else {
      setColor('#3b82f6');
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
          assigned_to_child_id: assignedChild === 'none' ? null : assignedChild,
          color,
        });
      }
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  const isSaveDisabled = saving || !title.trim() ||
    (isTrip ? (!tripStartDate || !tripEndDate) : !eventDate);

  if (!mounted) return null;

  const root = document.getElementById('root') || document.body;

  return createPortal(
    <>
      {/* Backdrop */}
      <div
        onClick={() => onOpenChange(false)}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9998,
          background: 'rgba(0,0,0,0.5)',
          opacity: visible ? 1 : 0,
          transition: 'opacity 0.25s ease',
          pointerEvents: visible ? 'auto' : 'none',
        }}
      />
      {/* Drawer */}
      <div
        className="bg-white dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800"
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          zIndex: 9999,
          width: '100%',
          maxWidth: '28rem',
          boxShadow: '-4px 0 24px rgba(0,0,0,0.12)',
          display: 'flex',
          flexDirection: 'column',
          transform: visible ? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform 0.3s cubic-bezier(0.32,0.72,0,1)',
        }}
      >
        {/* Header */}
        <div className="border-b border-slate-200 dark:border-slate-800" style={{ padding: '1.25rem 1.25rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <h2 style={{ fontSize: '1.125rem', fontWeight: 600, margin: 0 }}>
            {isEditing
              ? (editingTrip ? 'Edit Trip' : 'Edit Event')
              : (isTrip ? 'Create Trip' : 'Add Event')}
          </h2>
          <button
            onClick={() => onOpenChange(false)}
            className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: 6, border: 'none', background: 'transparent', cursor: 'pointer' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1rem 1.25rem' }}>
          <div className="space-y-4">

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
                placeholder={isTrip ? 'e.g. Beach Vacation, Road Trip...' : 'e.g. Doctor appointment, Soccer practice...'}
                autoFocus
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
                  <Input
                    type="date"
                    value={tripEndDate}
                    min={tripStartDate}
                    onChange={e => setTripEndDate(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={eventDate}
                  onChange={e => setEventDate(e.target.value)}
                />
              </div>
            )}

            {!isTrip && (
              <>
                <div className="flex items-center justify-between">
                  <Label htmlFor="all-day">All Day</Label>
                  <Switch id="all-day" checked={allDay} onCheckedChange={setAllDay} />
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

            {!isTrip && childProfiles.length > 0 && (
              <div className="space-y-1.5">
                <Label>For</Label>
                <Select value={assignedChild} onValueChange={setAssignedChild}>
                  <SelectTrigger>
                    <SelectValue placeholder="Whole family" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Whole family</SelectItem>
                    {childProfiles.map(child => (
                      <SelectItem key={child.id} value={child.id}>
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
                <Switch
                  checked={starsEnabled}
                  onCheckedChange={setStarsEnabled}
                  className="data-[state=checked]:bg-amber-500"
                />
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
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 dark:border-slate-800" style={{ padding: '1rem 1.25rem', display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            className={`flex-1 ${isTrip ? 'bg-amber-500 hover:bg-amber-600 text-white' : ''}`}
            onClick={handleSave}
            disabled={isSaveDisabled}
          >
            {saving
              ? 'Saving...'
              : isTrip
                ? (isEditing ? 'Save Trip' : 'Create Trip')
                : (isEditing ? 'Save Changes' : 'Add Event')}
          </Button>
        </div>
      </div>
    </>,
    root
  );
}
