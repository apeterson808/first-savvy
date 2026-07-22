import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/contexts/AuthContext';
import { getUserProfile, upsertUserProfile, uploadAvatar, deleteAvatar } from '@/api/userSettings';
import { supabase } from '@/api/supabaseClient';
import { toast } from 'sonner';
import { ArrowLeft, Camera, Loader2, Mail, Phone, MapPin, FileText, Cake, Edit2, Check, X } from 'lucide-react';

const US_STATES = [
  ['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'],
  ['CA', 'California'], ['CO', 'Colorado'], ['CT', 'Connecticut'], ['DE', 'Delaware'],
  ['DC', 'District of Columbia'], ['FL', 'Florida'], ['GA', 'Georgia'], ['HI', 'Hawaii'],
  ['ID', 'Idaho'], ['IL', 'Illinois'], ['IN', 'Indiana'], ['IA', 'Iowa'],
  ['KS', 'Kansas'], ['KY', 'Kentucky'], ['LA', 'Louisiana'], ['ME', 'Maine'],
  ['MD', 'Maryland'], ['MA', 'Massachusetts'], ['MI', 'Michigan'], ['MN', 'Minnesota'],
  ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'],
  ['NV', 'Nevada'], ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'],
  ['NY', 'New York'], ['NC', 'North Carolina'], ['ND', 'North Dakota'], ['OH', 'Ohio'],
  ['OK', 'Oklahoma'], ['OR', 'Oregon'], ['PA', 'Pennsylvania'], ['RI', 'Rhode Island'],
  ['SC', 'South Carolina'], ['SD', 'South Dakota'], ['TN', 'Tennessee'], ['TX', 'Texas'],
  ['UT', 'Utah'], ['VT', 'Vermont'], ['VA', 'Virginia'], ['WA', 'Washington'],
  ['WV', 'West Virginia'], ['WI', 'Wisconsin'], ['WY', 'Wyoming']
];

const EMPTY_FORM = {
  first_name: '', last_name: '', display_name: '', phone: '',
  date_of_birth: '', bio: '', avatar_url: '', state_of_residence: ''
};

function getInitials(firstName, lastName, email) {
  if (!firstName) return email?.charAt(0).toUpperCase() || '?';
  const first = firstName.charAt(0).toUpperCase();
  const last = lastName ? lastName.charAt(0).toUpperCase() : '';
  return last ? `${first}${last}` : first;
}

function formatPhoneNumber(value) {
  if (!value) return value;
  const digits = value.replace(/[^\d]/g, '');
  if (digits.length < 4) return digits;
  if (digits.length < 7) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
}

export default function MyCard() {
  const navigate = useNavigate();
  const { user, refreshUserProfile } = useAuth();
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [initialData, setInitialData] = useState(EMPTY_FORM);
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const loadProfile = async () => {
      if (!user?.id) return;
      setIsLoading(true);
      try {
        let profile = await getUserProfile(user.id);
        if (!profile) {
          const meta = user.user_metadata || {};
          let fullName = meta.full_name || meta.name || '';
          let firstName = meta.first_name || '';
          let lastName = meta.last_name || '';
          let phone = meta.phone || '';

          if (!fullName && !firstName) {
            const { data: linkedContact } = await supabase
              .from('contacts')
              .select('name, phone')
              .or(`linked_user_id.eq.${user.id},email.ilike.${user.email}`)
              .limit(1)
              .maybeSingle();
            if (linkedContact?.name) {
              fullName = linkedContact.name;
              const parts = fullName.trim().split(/\s+/);
              firstName = parts[0] || '';
              lastName = parts.length > 1 ? parts.slice(1).join(' ') : '';
            }
            if (linkedContact?.phone) phone = linkedContact.phone;
          } else {
            const parts = fullName.trim().split(/\s+/);
            if (!firstName) firstName = parts[0] || '';
            if (!lastName) lastName = parts.length > 1 ? parts.slice(1).join(' ') : '';
          }

          const seedData = {
            first_name: firstName, last_name: lastName, display_name: fullName,
            full_name: fullName, email: user.email, phone,
            bio: '', avatar_url: meta.avatar_url || '',
          };
          profile = await upsertUserProfile(user.id, seedData);
        }
        if (profile) {
          const loaded = {
            first_name: profile.first_name || '', last_name: profile.last_name || '',
            display_name: profile.display_name || '', phone: profile.phone || '',
            date_of_birth: profile.date_of_birth || '', bio: profile.bio || '',
            avatar_url: profile.avatar_url || '', state_of_residence: profile.state_of_residence || ''
          };
          setFormData(loaded);
          setInitialData(loaded);
        }
      } catch {
        toast.error('Failed to load profile');
      } finally {
        setIsLoading(false);
      }
    };
    loadProfile();
  }, [user?.id]);

  const isDirty = JSON.stringify(formData) !== JSON.stringify(initialData);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handlePhoneChange = (value) => {
    setFormData(prev => ({ ...prev, phone: formatPhoneNumber(value) }));
  };

  const handleAvatarClick = () => fileInputRef.current?.click();

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;
    if (file.size > 5 * 1024 * 1024) { toast.error('Image size must be less than 5MB'); return; }
    if (!file.type.startsWith('image/')) { toast.error('Please upload an image file'); return; }
    setIsUploadingAvatar(true);
    try {
      if (formData.avatar_url) await deleteAvatar(formData.avatar_url);
      const avatarUrl = await uploadAvatar(user.id, file);
      setFormData(prev => ({ ...prev, avatar_url: avatarUrl }));
      setInitialData(prev => ({ ...prev, avatar_url: avatarUrl }));
      toast.success('Profile photo updated');
      refreshUserProfile(user.id);
    } catch {
      toast.error('Failed to upload profile photo');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSave = useCallback(async () => {
    if (!user?.id) return;
    if (!formData.first_name.trim()) { toast.error('First name cannot be empty'); return; }
    setIsSaving(true);
    try {
      const fullName = `${formData.first_name.trim()} ${formData.last_name.trim()}`.trim();
      const displayName = formData.display_name.trim() || fullName;
      const payload = {
        ...formData,
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        display_name: displayName,
        full_name: fullName,
        email: user.email
      };
      await upsertUserProfile(user.id, payload);
      setInitialData(formData);
      setIsEditing(false);
      toast.success('My Card updated successfully');
      refreshUserProfile(user.id);
    } catch {
      toast.error('Failed to save profile');
    } finally {
      setIsSaving(false);
    }
  }, [user?.id, formData, refreshUserProfile]);

  const handleCancel = () => {
    setFormData(initialData);
    setIsEditing(false);
  };

  const fullName = `${formData.first_name} ${formData.last_name}`.trim();
  const displayName = formData.display_name || fullName;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-slate-400 mx-auto" />
          <p className="text-sm text-slate-500">Loading your card...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-6">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/contacts')}
            className="gap-2 hover:bg-slate-100"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
          <div className="flex items-center gap-2">
            {isEditing ? (
              <>
                <Button variant="outline" size="sm" onClick={handleCancel} disabled={isSaving}>
                  <X className="w-4 h-4 mr-1" />
                  Cancel
                </Button>
                <Button size="sm" onClick={handleSave} disabled={isSaving || !isDirty} className="bg-primary hover:bg-primary/90">
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-1" />
                      Save
                    </>
                  )}
                </Button>
              </>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setIsEditing(true)} className="gap-2">
                <Edit2 className="w-4 h-4" />
                Edit
              </Button>
            )}
          </div>
        </div>

        {/* My Card */}
        <Card className="shadow-sm overflow-hidden">
          {/* Banner / avatar area */}
          <div className="relative bg-gradient-to-b from-blue-50 to-white pt-10 pb-6 px-6 flex flex-col items-center">
            <div className="relative">
              <Avatar className="w-28 h-28 ring-4 ring-white shadow-lg">
                {formData.avatar_url ? (
                  <AvatarImage src={formData.avatar_url} alt={displayName} className="object-cover" />
                ) : null}
                <AvatarFallback className="text-3xl font-semibold bg-blue-100 text-blue-700">
                  {getInitials(formData.first_name, formData.last_name, user?.email)}
                </AvatarFallback>
              </Avatar>
              {isEditing && (
                <button
                  onClick={handleAvatarClick}
                  disabled={isUploadingAvatar}
                  className="absolute bottom-0 right-0 p-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg transition-colors"
                >
                  {isUploadingAvatar ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                </button>
              )}
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
            </div>
            <h1 className="mt-4 text-2xl font-bold text-slate-900">{displayName || 'Your Name'}</h1>
            {formData.display_name && fullName && formData.display_name !== fullName && (
              <p className="text-sm text-slate-500">{fullName}</p>
            )}
            <p className="text-xs text-slate-400 mt-1">{user?.email}</p>
          </div>

          <CardContent className="p-6 space-y-6">
            {isEditing ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="firstName">First Name <span className="text-red-500">*</span></Label>
                    <Input id="firstName" placeholder="John" value={formData.first_name} onChange={(e) => handleInputChange('first_name', e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="lastName">Last Name</Label>
                    <Input id="lastName" placeholder="Doe" value={formData.last_name} onChange={(e) => handleInputChange('last_name', e.target.value)} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="displayName">Display Name</Label>
                  <Input id="displayName" placeholder={fullName || 'How you want to appear'} value={formData.display_name} onChange={(e) => handleInputChange('display_name', e.target.value)} />
                  <p className="text-xs text-slate-500">How your name appears throughout the app. Leave blank to use your full name.</p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" value={user?.email || ''} disabled className="bg-slate-50" />
                  <p className="text-xs text-slate-500">Email cannot be changed here.</p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="phone">Phone</Label>
                  <Input id="phone" type="tel" placeholder="(555) 123-4567" value={formData.phone} onChange={(e) => handlePhoneChange(e.target.value)} maxLength={14} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="dateOfBirth">Date of Birth</Label>
                    <Input id="dateOfBirth" type="date" value={formData.date_of_birth} onChange={(e) => handleInputChange('date_of_birth', e.target.value)} max={new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().split('T')[0]} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="stateOfResidence">State of Residence</Label>
                    <select id="stateOfResidence" value={formData.state_of_residence} onChange={(e) => handleInputChange('state_of_residence', e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                      <option value="">Select a state</option>
                      {US_STATES.map(([abbr, name]) => (<option key={abbr} value={abbr}>{name}</option>))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bio">Bio</Label>
                  <Textarea id="bio" placeholder="Tell us a little about yourself..." value={formData.bio} onChange={(e) => handleInputChange('bio', e.target.value)} rows={4} maxLength={500} />
                  <p className="text-xs text-slate-500 text-right">{formData.bio.length}/500 characters</p>
                </div>
              </>
            ) : (
              <div className="space-y-1">
                <InfoRow icon={Mail} label="Email" value={user?.email} />
                <InfoRow icon={Phone} label="Phone" value={formData.phone} />
                <InfoRow icon={Cake} label="Date of Birth" value={formData.date_of_birth ? new Date(formData.date_of_birth + 'T00:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : null} />
                <InfoRow icon={MapPin} label="State of Residence" value={formData.state_of_residence ? US_STATES.find(([abbr]) => abbr === formData.state_of_residence)?.[1] : null} />
                <InfoRow icon={FileText} label="Bio" value={formData.bio} multiline />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value, multiline }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3 py-3 border-b border-slate-100 last:border-0">
      <div className="flex items-center justify-center w-9 h-9 rounded-full bg-blue-50 shrink-0">
        <Icon className="w-4 h-4 text-blue-500" />
      </div>
      <div className="flex-1 min-w-0 pt-1">
        <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wide">{label}</p>
        <p className={`text-sm text-slate-800 ${multiline ? 'whitespace-pre-wrap' : ''}`}>{value}</p>
      </div>
    </div>
  );
}
