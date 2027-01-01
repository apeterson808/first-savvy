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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Lock, LockOpen, Shield, Trash2, Check, User, KeyRound, AlertTriangle, Save, X, Pencil, Upload, Search, FileImage } from 'lucide-react';
import { BirthdatePicker } from '@/components/common/BirthdatePicker';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { PROFILE_COLORS, AvatarPreview, ICON_MAP, ICON_NAMES } from './AvatarSelector';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';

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

function AvatarWithEdit({ imageUrl, iconName, color, firstName, lastName, photoFileName, onUpload, onIconSelect, onRemoveIcon, colors, selectedColor, onColorChange }) {
  const fileRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [iconSearch, setIconSearch] = useState('');
  const [showIcons, setShowIcons] = useState(false);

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

  const filteredIcons = ICON_NAMES.filter(n => n.toLowerCase().includes(iconSearch.toLowerCase()));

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
            <Pencil className="h-3.5 w-3.5 text-slate-600" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-80" align="start">
          <div className="space-y-4">
            {/* Photo section */}
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Photo</p>
              {photoFileName ? (
                <div className="flex items-center gap-2 mb-2 px-2.5 py-1.5 bg-slate-50 rounded-lg border border-slate-200">
                  <FileImage className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="text-xs text-slate-600 truncate flex-1">{photoFileName}</span>
                </div>
              ) : (
                <p className="text-xs text-slate-400 mb-2">No photo uploaded</p>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => fileRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5 mr-1.5" />
                Upload image
              </Button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
            </div>

            {/* Icon section */}
            <div className="border-t pt-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Icon</p>
                {iconName && (
                  <button
                    type="button"
                    onClick={() => onRemoveIcon()}
                    className="text-xs text-slate-400 hover:text-red-500 transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>
              {!showIcons ? (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => setShowIcons(true)}
                  >
                    <Pencil className="h-3.5 w-3.5 mr-1.5" />
                    {iconName ? 'Change icon' : 'Choose icon'}
                  </Button>
                  {iconName && (
                    <div className="flex items-center gap-1.5 text-sm text-slate-500">
                      <span className="text-slate-400">Current:</span>
                      {(() => { const I = ICON_MAP[iconName]; return I ? <I className="h-4 w-4" /> : null; })()}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="relative mb-2">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <Input
                      placeholder="Search icons..."
                      value={iconSearch}
                      onChange={(e) => setIconSearch(e.target.value)}
                      className="h-8 pl-8 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-8 gap-1 max-h-32 overflow-y-auto pr-1">
                    {filteredIcons.map((name) => {
                      const Icon = ICON_MAP[name];
                      if (!Icon) return null;
                      const selected = iconName === name;
                      return (
                        <button
                          key={name}
                          type="button"
                          title={name}
                          onClick={() => { onIconSelect(name); setOpen(false); }}
                          className={`w-9 h-9 flex items-center justify-center rounded-lg transition-all border ${
                            selected
                              ? 'border-slate-900 bg-slate-100'
                              : 'border-transparent hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <Icon className="h-4 w-4 text-slate-600" />
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowIcons(false)}
                    className="text-xs text-slate-400 hover:text-slate-600 transition-colors mt-1.5"
                  >
                    Hide icons
                  </button>
                </>
              )}
              <p className="text-xs text-slate-400 mt-1.5">Shown over the profile color when no photo is set</p>
            </div>

            {/* Color section */}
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
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteOption, setDeleteOption] = useState('wipe');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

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
        await childProfilesAPI.ensureChildLogin(child.id);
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
      await childProfilesAPI.unlockChildLogin(child.id);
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
    <div className="max-w-5xl pb-28">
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

      {/* ── Two-column layout on desktop, stacked on mobile ──────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* ── Personal Details Card ────────────────────────────────────────── */}
        <SectionCard
          icon={User}
          title="Personal Details"
          description="Avatar, name, date of birth, gender, and notes"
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
              photoFileName={pendingAvatar?.type === 'upload' ? pendingAvatar.file.name : resolvedImageUrl ? (() => { try { return decodeURIComponent(new URL(resolvedImageUrl).pathname.split('/').pop()); } catch { return 'avatar'; } })() : null}
              onUpload={(file, previewUrl) => setPendingAvatar({ type: 'upload', file, previewUrl })}
              onIconSelect={(name) => setPendingAvatar({ type: 'icon', iconName: name })}
              onRemoveIcon={() => setPendingAvatar({ type: 'remove-icon' })}
              colors={PROFILE_COLORS}
              selectedColor={calendarColor}
              onColorChange={setCalendarColor}
            />
            <div className="min-w-0 flex-1">
              <Label className="text-xs font-medium text-slate-500 flex items-center gap-1.5 mb-1">
                <Pencil className="h-3 w-3" />
                Display Name
              </Label>
              <Input
                value={formData.display_name}
                onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
                placeholder={`${formData.first_name} ${formData.last_name}`.trim() || 'Display name'}
                className="text-base font-semibold h-9 max-w-[240px]"
              />
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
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
          </div>

          {/* Birth, gender, notes */}
          <div className="border-t pt-5 grid grid-cols-2 gap-4">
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
        </div>
      </SectionCard>

      {/* ── Right column: Account & Login + Danger Zone ─────────────────── */}
      <div className="flex flex-col gap-4">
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

        {/* ── Danger Zone Card ─────────────────────────────────────────────── */}
        {onDelete && (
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
              <Button variant="destructive" size="sm" onClick={() => setShowDeleteDialog(true)}>
                <Trash2 className="h-3.5 w-3.5 mr-2" />
                Delete Profile
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

        <Dialog open={showDeleteDialog} onOpenChange={(open) => {
          setShowDeleteDialog(open);
          if (!open) {
            setDeleteOption('wipe');
            setDeleteConfirmText('');
          }
        }}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-red-700">Delete {displayName}?</DialogTitle>
              <DialogDescription>
                Choose how you want to handle this child's data. This action cannot be undone.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <RadioGroup value={deleteOption} onValueChange={setDeleteOption} className="space-y-3">
                <label className={`flex items-start gap-3 rounded-lg border p-4 cursor-pointer transition-colors ${deleteOption === 'wipe' ? 'border-red-300 bg-red-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <RadioGroupItem value="wipe" className="mt-1" />
                  <div>
                    <p className="text-sm font-medium text-slate-800">Completely wipe all data (recommended)</p>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Permanently removes the profile and everything tied to it: name, birthdate, email, PIN, avatar,
                      tasks, stars, rewards, trips, login account, and audit records.
                    </p>
                  </div>
                </label>
                <label className={`flex items-start gap-3 rounded-lg border p-4 cursor-pointer transition-colors ${deleteOption === 'preserve' ? 'border-amber-300 bg-amber-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <RadioGroupItem value="preserve" className="mt-1" />
                  <div>
                    <p className="text-sm font-medium text-slate-800">Preserve profile but remove personal data</p>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Removes name, birthdate, email, PIN, and avatar, replacing them with a generic label.
                      Shared records like calendar events remain but no longer identify the child. The child can no
                      longer log in.
                    </p>
                  </div>
                </label>
              </RadioGroup>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-600">
                  Type <span className="font-semibold text-slate-800">{displayName}</span> to confirm
                </Label>
                <Input
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder={displayName}
                  className="max-w-xs"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="ghost"
                onClick={() => setShowDeleteDialog(false)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={isDeleting || deleteConfirmText !== displayName}
                onClick={async () => {
                  try {
                    setIsDeleting(true);
                    await childProfilesAPI.deleteChildProfile(child.id, {
                      preserveProfile: deleteOption === 'preserve',
                    });
                    toast.success(deleteOption === 'preserve' ? 'Personal data removed' : 'Profile deleted');
                    setShowDeleteDialog(false);
                    onDelete();
                  } catch (err) {
                    console.error('Delete error:', err);
                    toast.error('Failed to delete profile');
                  } finally {
                    setIsDeleting(false);
                  }
                }}
              >
                {isDeleting ? 'Deleting...' : deleteOption === 'preserve' ? 'Remove Personal Data' : 'Delete Permanently'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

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
