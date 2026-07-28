import { useState, useEffect, useRef } from 'react';
import { childProfilesAPI } from '@/api/childProfiles';
import { calendarPreferencesAPI } from '@/api/calendarPreferences';
import { supabase } from '@/api/supabaseClient';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Lock, LockOpen, Shield, Trash2, Check, User, Calendar, KeyRound, AlertTriangle, Save, X, Pencil, Upload, Camera } from 'lucide-react';
import { BirthdatePicker } from '@/components/common/BirthdatePicker';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { PROFILE_COLORS, AvatarPreview } from './AvatarSelector';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';

function buildInitialForm(child) {
  return {
    first_name: child.first_name || '',
    last_name: child.last_name || '',
    display_name: child.display_name || '',
    date_of_birth: child.date_of_birth || '',
    gender: child.gender || '',
    notes: child.notes || '',
    username: child.username || '',
    email: child.email || '',
  };
}

function SectionCard({ icon: Icon, title, description, children }) {
  return (
    <Card className="overflow-hidden">
      <div className="px-5 py-4 border-b bg-slate-50/60 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
          <Icon className="h-4 w-4 text-slate-500" />
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
        </div>
      </div>
      <CardContent className="p-5">{children}</CardContent>
    </Card>
  );
}

function AvatarWithEdit({ imageUrl, iconName, color, firstName, lastName, hasPhoto, onUpload, onRemovePhoto, colors, selectedColor, onColorChange }) {
  const fileRef = useRef(null);
  const [open, setOpen] = useState(false);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      onUpload(file, ev.target.result);
      setOpen(false);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="relative shrink-0">
      <div
        className="p-1 rounded-full"
        style={{ background: `linear-gradient(135deg, ${selectedColor}, ${selectedColor}99)` }}
      >
        <div className="p-0.5 bg-white rounded-full">
          <AvatarPreview
            imageUrl={imageUrl}
            iconName={iconName}
            color={selectedColor}
            firstName={firstName}
            lastName={lastName}
            size="lg"
          />
        </div>
      </div>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-white border-2 border-slate-200 shadow-md flex items-center justify-center hover:bg-slate-50 hover:border-slate-300 transition-colors"
            title="Edit avatar"
          >
            <Camera className="h-3.5 w-3.5 text-slate-600" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-64" align="start">
          <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Photo</p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5 mr-1.5" />
                  {hasPhoto ? 'Replace' : 'Upload'}
                </Button>
                {hasPhoto && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-red-500 hover:text-red-600"
                    onClick={() => { onRemovePhoto(); setOpen(false); }}
                  >
                    Remove
                  </Button>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
            </div>

            <div className="border-t pt-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Profile Color</p>
              <div className="grid grid-cols-6 gap-2">
                {colors.map(({ hex, label }) => (
                  <button
                    key={hex}
                    type="button"
                    title={label}
                    onClick={() => onColorChange(hex)}
                    className="w-8 h-8 rounded-full border-2 transition-all hover:scale-110 flex items-center justify-center"
                    style={{
                      backgroundColor: hex,
                      borderColor: selectedColor === hex ? 'white' : 'transparent',
                      boxShadow: selectedColor === hex ? `0 0 0 2px ${hex}` : 'none',
                    }}
                  >
                    {selectedColor === hex && <Check className="h-3 w-3 text-white stroke-[3]" />}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-400 mt-2">Used as avatar background and calendar color</p>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

export function SettingsTab({ child, currentProfileId, onUpdate, onDelete }) {
  const [formData, setFormData] = useState(() => buildInitialForm(child));
  const [savedForm, setSavedForm] = useState(() => buildInitialForm(child));
  const [pinValue, setPinValue] = useState('');
  const [pendingAvatar, setPendingAvatar] = useState(null);
  const [calendarColor, setCalendarColor] = useState('#3b82f6');
  const [savedCalendarColor, setSavedCalendarColor] = useState('#3b82f6');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const form = buildInitialForm(child);
    setFormData(form);
    setSavedForm(form);
    setPinValue('');
    setPendingAvatar(null);
    loadCalendarColor();
  }, [child?.id]);

  const loadCalendarColor = async () => {
    if (!currentProfileId || !child?.id) return;
    try {
      const prefs = await calendarPreferencesAPI.getPreferences(currentProfileId);
      const color = prefs?.child_colors?.[child.id] || '#3b82f6';
      setCalendarColor(color);
      setSavedCalendarColor(color);
    } catch {}
  };

  const hasChanges =
    JSON.stringify(formData) !== JSON.stringify(savedForm) ||
    (pinValue && pinValue.length === 4) ||
    pendingAvatar !== null ||
    calendarColor !== savedCalendarColor;

  const handleSave = async () => {
    try {
      setIsSaving(true);

      if (pinValue && pinValue.length === 4) {
        await childProfilesAPI.setChildPin(child.id, pinValue);
      }

      const profileUpdate = {
        ...formData,
        email: formData.email?.trim() || null,
        username: formData.username?.trim() || null,
      };
      await childProfilesAPI.updateChildProfile(child.id, profileUpdate);

      if (pendingAvatar) {
        if (pendingAvatar.type === 'remove-photo' || pendingAvatar.type === 'remove-icon') {
          await childProfilesAPI.updateChildProfile(child.id, { avatar_url: null });
        } else if (pendingAvatar.type === 'icon') {
          await childProfilesAPI.updateChildProfile(child.id, { avatar_url: `icon:${pendingAvatar.iconName}` });
        } else if (pendingAvatar.type === 'upload' && pendingAvatar.file) {
          const file = pendingAvatar.file;
          const ext = file.name.split('.').pop();
          const path = `children/${child.id}/avatar.${ext}`;
          const { error: uploadError } = await supabase.storage
            .from('avatars')
            .upload(path, file, { upsert: true, contentType: file.type });
          if (uploadError) throw uploadError;
          const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(path);
          await childProfilesAPI.updateChildProfile(child.id, {
            avatar_url: `${urlData.publicUrl}?t=${Date.now()}`,
          });
        }
      }

      if (calendarColor !== savedCalendarColor && currentProfileId) {
        const prefs = await calendarPreferencesAPI.getPreferences(currentProfileId);
        const existing = prefs?.child_colors || {};
        await calendarPreferencesAPI.upsertPreferences(currentProfileId, {
          child_colors: { ...existing, [child.id]: calendarColor },
        });
      }

      toast.success('Changes saved');
      setSavedForm(formData);
      setSavedCalendarColor(calendarColor);
      setPendingAvatar(null);
      setPinValue('');
      onUpdate();
    } catch (err) {
      console.error('Save error:', err);
      toast.error('Failed to save changes');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setFormData(savedForm);
    setPinValue('');
    setPendingAvatar(null);
    setCalendarColor(savedCalendarColor);
  };

  const handleUnlockAccount = async () => {
    try {
      await childProfilesAPI.unlockChildAccount(child.id);
      toast.success('Account unlocked');
      onUpdate();
    } catch {
      toast.error('Failed to unlock account');
    }
  };

  // Resolve the current avatar display values
  const resolvedImageUrl = pendingAvatar?.type === 'upload'
    ? pendingAvatar.previewUrl
    : child.avatar_url && !child.avatar_url.startsWith('icon:')
      ? child.avatar_url
      : null;

  const resolvedIconName = pendingAvatar?.type === 'icon'
    ? pendingAvatar.iconName
    : child.avatar_url?.startsWith('icon:')
      ? child.avatar_url.replace('icon:', '')
      : null;

  const displayName = child.display_name ||
    `${child.first_name || ''} ${child.last_name || ''}`.trim() ||
    'Unnamed Profile';

  return (
    <div className="max-w-2xl pb-28">
      {/* Locked account banner */}
      {child.account_locked && (
        <div className="mb-4 flex items-center justify-between bg-red-50 border border-red-200 rounded-xl px-4 py-3">
          <div className="flex items-center gap-2 text-sm text-red-700">
            <Lock className="h-4 w-4 shrink-0" />
            <span>Account locked due to failed login attempts</span>
          </div>
          <Button variant="outline" size="sm" onClick={handleUnlockAccount} className="shrink-0 ml-3">
            <LockOpen className="h-3.5 w-3.5 mr-1.5" />
            Unlock
          </Button>
        </div>
      )}

      {/* ── Profile Identity Card ────────────────────────────────────────── */}
      <SectionCard
        icon={User}
        title="Profile Identity"
        description="Avatar, name, and how this profile is displayed"
      >
        <div className="space-y-6">
          {/* Avatar with edit button + identity */}
          <div className="flex items-center gap-5">
            <AvatarWithEdit
              imageUrl={resolvedImageUrl}
              iconName={resolvedIconName}
              color={calendarColor}
              firstName={formData.first_name}
              lastName={formData.last_name}
              hasPhoto={!!(resolvedImageUrl || pendingAvatar?.type === 'upload')}
              onUpload={(file, previewUrl) => setPendingAvatar({ type: 'upload', file, previewUrl })}
              onRemovePhoto={() => setPendingAvatar({ type: 'remove-photo' })}
              colors={PROFILE_COLORS}
              selectedColor={calendarColor}
              onColorChange={setCalendarColor}
            />
            <div className="min-w-0">
              <p className="text-base font-semibold text-slate-900 truncate">{displayName}</p>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {child.user_id ? (
                  <Badge variant="default" className="text-xs">Connected</Badge>
                ) : (
                  <Badge variant="outline" className="text-xs text-slate-500">Not Connected</Badge>
                )}
                {child.last_login_at && (
                  <span className="text-xs text-slate-400">
                    Last login {formatDistanceToNow(new Date(child.last_login_at), { addSuffix: true })}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Name fields */}
          <div className="border-t pt-5 grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">First Name</Label>
              <Input
                value={formData.first_name}
                onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                placeholder="First name"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">Last Name</Label>
              <Input
                value={formData.last_name}
                onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                placeholder="Last name"
              />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">Display Name</Label>
              <Input
                value={formData.display_name}
                onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
                placeholder={`${formData.first_name} ${formData.last_name}`.trim() || 'Display name'}
              />
              <p className="text-xs text-slate-400">Leave blank to use first and last name</p>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* ── Personal Details Card ────────────────────────────────────────── */}
      <div className="mt-4">
        <SectionCard
          icon={Calendar}
          title="Personal Details"
          description="Date of birth, gender, and private notes"
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">Date of Birth</Label>
              <BirthdatePicker
                value={formData.date_of_birth}
                onChange={(val) => setFormData({ ...formData, date_of_birth: val })}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">Gender</Label>
              <Select
                value={formData.gender}
                onValueChange={(value) => setFormData({ ...formData, gender: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select gender" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">Notes</Label>
              <Textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={3}
                placeholder="Add private notes about this profile..."
                className="resize-none"
              />
            </div>
          </div>
        </SectionCard>
      </div>

      {/* ── Account & Login Card ─────────────────────────────────────────── */}
      <div className="mt-4">
        <SectionCard
          icon={Shield}
          title="Account & Login"
          description="Credentials used by the child to sign in"
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">Username</Label>
              <Input
                value={formData.username}
                onChange={(e) =>
                  setFormData({ ...formData, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })
                }
                placeholder="username"
                className="font-mono"
                maxLength={20}
              />
              <p className="text-xs text-slate-400">Lowercase letters, numbers, underscores only</p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                <KeyRound className="h-3 w-3" />
                PIN
              </Label>
              <Input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={pinValue}
                onChange={(e) => {
                  const v = e.target.value;
                  if (/^\d*$/.test(v)) setPinValue(v);
                }}
                placeholder={child.pin_plaintext ? '••••' : 'Set 4-digit PIN'}
                className="font-mono tracking-widest"
              />
              <p className="text-xs text-slate-400">4 digits, used to switch profiles</p>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">Email Address</Label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="email@example.com"
              />
              <p className="text-xs text-slate-400">Optional — used if the child has their own login</p>
            </div>
          </div>
        </SectionCard>
      </div>

      {/* ── Danger Zone Card ─────────────────────────────────────────────── */}
      {onDelete && (
        <div className="mt-4">
          <Card className="overflow-hidden border-red-100">
            <div className="px-5 py-4 border-b bg-red-50/60 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-white border border-red-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-4 w-4 text-red-500" />
              </div>
              <div>
                <p className="text-sm font-semibold text-red-700">Danger Zone</p>
                <p className="text-xs text-red-500 mt-0.5">Irreversible actions — proceed with care</p>
              </div>
            </div>
            <CardContent className="p-5">
              <p className="text-sm text-slate-600 mb-4">
                Deleting this profile is permanent. All tasks, rewards, and activity history will be lost.
              </p>
              <Button variant="destructive" size="sm" onClick={onDelete}>
                <Trash2 className="h-3.5 w-3.5 mr-2" />
                Delete Profile
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Sticky Save Bar ──────────────────────────────────────────────── */}
      <AnimatePresence>
        {hasChanges && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 35 }}
            className="fixed bottom-0 left-0 right-0 z-50 flex justify-center px-4 pb-4 pointer-events-none"
          >
            <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-2xl shadow-xl px-4 py-3 pointer-events-auto">
              <p className="text-sm text-slate-600 font-medium">You have unsaved changes</p>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCancel}
                  disabled={isSaving}
                  className="text-slate-500"
                >
                  <X className="h-3.5 w-3.5 mr-1.5" />
                  Discard
                </Button>
                <Button size="sm" onClick={handleSave} disabled={isSaving}>
                  <Save className="h-3.5 w-3.5 mr-1.5" />
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
