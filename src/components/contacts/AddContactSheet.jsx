import React, { useState, useEffect } from 'react';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import AccountDetectionField from './AccountDetectionField';
import { toast } from 'sonner';
import { X, Plus, Info } from 'lucide-react';
import { useProfile } from '@/contexts/ProfileContext';

function formatPhoneNumber(value) {
  if (!value) return value;
  const phoneNumber = value.replace(/[^\d]/g, '');
  const phoneNumberLength = phoneNumber.length;
  if (phoneNumberLength < 4) return phoneNumber;
  if (phoneNumberLength < 7) {
    return `(${phoneNumber.slice(0, 3)}) ${phoneNumber.slice(3)}`;
  }
  return `(${phoneNumber.slice(0, 3)}) ${phoneNumber.slice(3, 6)}-${phoneNumber.slice(6, 10)}`;
}

const SYSTEM_GROUPS = [
  { value: '__general__', label: 'General Contact' },
  { value: '__family__', label: 'My Family' },
  { value: '__business__', label: 'My Business' },
];

const BLANK_FORM = {
  name: '',
  status: 'active',
  email: '',
  phone: '',
  street: '',
  city: '',
  state: '',
  zip: '',
  group_name: '',
  tags: [],
  color: '#6B7280',
};

export default function AddContactSheet({
  open,
  onOpenChange,
  initialName = '',
  triggeringTransactionId = null,
  onContactCreated = null,
}) {
  const [groupValue, setGroupValue] = useState('__general__');
  const [form, setForm] = useState(BLANK_FORM);
  const [tagInput, setTagInput] = useState('');
  const [detectedUser, setDetectedUser] = useState(null);
  const [isCreatingNewGroup, setIsCreatingNewGroup] = useState(false);
  const queryClient = useQueryClient();
  const { activeProfile } = useProfile();

  const { data: allContacts = [] } = useQuery({
    queryKey: ['contacts', activeProfile?.id],
    queryFn: () => firstsavvy.entities.Contact.list('name'),
    enabled: !!activeProfile,
  });

  const existingGroups = React.useMemo(() => {
    const groups = new Set();
    allContacts.forEach(contact => {
      if (contact.group_name) groups.add(contact.group_name);
    });
    return Array.from(groups).sort();
  }, [allContacts]);

  useEffect(() => {
    if (open && initialName) {
      setForm(prev => ({ ...prev, name: initialName }));
    }
  }, [open, initialName]);

  const createMutation = useMutation({
    mutationFn: (data) => firstsavvy.entities.Contact.create(data),
    onSuccess: (newContact) => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      toast.success('Contact created successfully');
      if (onContactCreated) onContactCreated(newContact, triggeringTransactionId);
      resetForm();
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(`Failed to create contact: ${error.message}`);
    },
  });

  const resetForm = () => {
    setGroupValue('__general__');
    setForm(BLANK_FORM);
    setTagInput('');
    setIsCreatingNewGroup(false);
    setDetectedUser(null);
  };

  const update = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handlePhoneChange = (e) => {
    update('phone', formatPhoneNumber(e.target.value));
  };

  const handleConnectionRequest = async (user) => {
    try {
      const currentUser = await firstsavvy.auth.me();
      if (!currentUser) { toast.error('You must be logged in to connect with contacts'); return; }
      await firstsavvy.entities.UserRelationship.create({
        user_id: currentUser.id,
        related_user_id: user.id,
        relationship_type: 'friend',
        status: 'pending',
        created_by: currentUser.id,
        permissions: {},
      });
      setDetectedUser(user);
      toast.success('Connection request sent!');
    } catch {
      toast.error('Failed to send connection request');
    }
  };

  const handleSendInvitation = async (value, type) => {
    try {
      const currentUser = await firstsavvy.auth.me();
      if (!currentUser) { toast.error('You must be logged in to send invitations'); return; }
      const invitationData = {
        inviter_user_id: currentUser.id,
        invitation_type: 'user_connection',
        relationship_metadata: { relationship_type: 'friend' },
        status: 'pending',
      };
      if (type === 'email') invitationData.invitee_email = value;
      else if (type === 'phone') invitationData.invitee_phone = value.replace(/[^\d]/g, '');
      await firstsavvy.entities.Invitation.create(invitationData);
      toast.success(`Invitation sent to ${value}!`);
    } catch {
      toast.error('Failed to send invitation');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Name is required'); return; }
    const phoneDigits = form.phone ? form.phone.replace(/[^\d]/g, '') : '';
    if (form.phone && phoneDigits.length > 0 && phoneDigits.length < 10) {
      toast.error('Phone number must include area code (10 digits)');
      return;
    }
    const addressParts = [form.street.trim(), form.city.trim(), form.state, form.zip.trim()].filter(Boolean);
    const fullAddress = addressParts.length > 0 ? addressParts.join(', ') : undefined;
    createMutation.mutate({
      name: form.name.trim(),
      status: 'active',
      email: form.email.trim() || undefined,
      phone: form.phone || undefined,
      address: fullAddress,
      group_name: form.group_name.trim() || undefined,
      tags: form.tags.length > 0 ? form.tags : undefined,
      color: form.color || '#6B7280',
      linked_user_id: detectedUser?.id || undefined,
      connection_status: detectedUser ? 'platform_user' : 'not_checked',
    });
  };

  const handleOpenChange = (newOpen) => {
    if (!newOpen) resetForm();
    onOpenChange(newOpen);
  };

  const handleGroupChange = (value) => {
    if (value === '__new__') {
      setIsCreatingNewGroup(true);
      update('group_name', '');
      return;
    }
    setIsCreatingNewGroup(false);
    if (value === '__general__' || value === '__family__' || value === '__business__') {
      setGroupValue(value);
      update('group_name', '');
    } else {
      setGroupValue('__general__');
      update('group_name', value);
    }
  };

  const displayGroupLabel = isCreatingNewGroup
    ? (form.group_name || 'New group...')
    : groupValue === '__family__' ? 'My Family'
    : groupValue === '__business__' ? 'My Business'
    : form.group_name || 'General Contact';

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent className="sm:max-w-[540px] overflow-y-auto" onOpenAutoFocus={(e) => e.preventDefault()} onCloseAutoFocus={(e) => e.preventDefault()}>
        <SheetHeader>
          <SheetTitle>Add Contact</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4" onKeyDown={(e) => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') e.preventDefault(); }}>
          <div>
            <Label className="mb-1.5 block">Group</Label>
            {!isCreatingNewGroup ? (
              <Select value={groupValue} onValueChange={handleGroupChange}>
                <SelectTrigger>
                  <SelectValue>{displayGroupLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {SYSTEM_GROUPS.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>{label}</SelectItem>
                  ))}
                  {existingGroups.length > 0 && (
                    <>
                      <div className="mx-2 my-1 border-t border-slate-100" />
                      {existingGroups.map(group => (
                        <SelectItem key={group} value={group}>{group}</SelectItem>
                      ))}
                    </>
                  )}
                  <div className="mx-2 my-1 border-t border-slate-100" />
                  <SelectItem value="__new__">
                    <span className="flex items-center"><Plus className="w-3 h-3 mr-2" />Create new group</span>
                  </SelectItem>
                </SelectContent>
              </Select>
            ) : (
              <div className="flex gap-2">
                <Input
                  value={form.group_name}
                  onChange={(e) => update('group_name', e.target.value)}
                  placeholder="Enter new group name..."
                  autoFocus
                />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setIsCreatingNewGroup(false);
                    setGroupValue('__general__');
                    update('group_name', '');
                  }}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>

          <div>
            <Label htmlFor="name">Name *</Label>
            <Input
              id="name"
              value={form.name}
              onChange={(e) => update('name', e.target.value)}
              placeholder="e.g., Starbucks, Employer XYZ"
              required
            />
          </div>

          <div>
            <div className="flex items-center gap-1 mb-2">
              <Label htmlFor="email">Email</Label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info className="h-3.5 w-3.5 text-slate-400 cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent><p>Add email or phone to check if they have an account</p></TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <Input
              id="email"
              type="email"
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              placeholder="contact@example.com"
            />
            <AccountDetectionField
              type="email"
              value={form.email}
              onConnectionRequest={handleConnectionRequest}
              onInviteSend={handleSendInvitation}
            />
          </div>

          <div>
            <div className="flex items-center gap-1 mb-2">
              <Label htmlFor="phone">Phone</Label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info className="h-3.5 w-3.5 text-slate-400 cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent><p>Add email or phone to check if they have an account</p></TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <Input
              id="phone"
              type="tel"
              value={form.phone}
              onChange={handlePhoneChange}
              placeholder="(555) 123-4567"
            />
            <AccountDetectionField
              type="phone"
              value={form.phone}
              onConnectionRequest={handleConnectionRequest}
              onInviteSend={handleSendInvitation}
            />
          </div>

          <div>
            <Label htmlFor="street">Street Address</Label>
            <Input
              id="street"
              value={form.street}
              onChange={(e) => update('street', e.target.value)}
              placeholder="123 Main St"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <Label htmlFor="city">City</Label>
              <Input
                id="city"
                value={form.city}
                onChange={(e) => update('city', e.target.value)}
                placeholder="City"
              />
            </div>
            <div>
              <Label htmlFor="state">State</Label>
              <Select value={form.state} onValueChange={(v) => update('state', v)}>
                <SelectTrigger><SelectValue placeholder="State" /></SelectTrigger>
                <SelectContent>
                  {['AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'].map(s => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="zip">ZIP Code</Label>
            <Input
              id="zip"
              value={form.zip}
              onChange={(e) => update('zip', e.target.value)}
              placeholder="12345"
              maxLength={10}
            />
          </div>

          <div>
            <Label htmlFor="tags">Tags</Label>
            <div className="space-y-2">
              <div className="flex gap-2">
                <Input
                  id="tags"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (tagInput.trim() && !form.tags.includes(tagInput.trim())) {
                        setForm(prev => ({ ...prev, tags: [...prev.tags, tagInput.trim()] }));
                        setTagInput('');
                      }
                    }
                  }}
                  placeholder="Add tags (press Enter)"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (tagInput.trim() && !form.tags.includes(tagInput.trim())) {
                      setForm(prev => ({ ...prev, tags: [...prev.tags, tagInput.trim()] }));
                      setTagInput('');
                    }
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              {form.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {form.tags.map((tag, idx) => (
                    <Badge key={idx} variant="secondary" className="pl-2 pr-1">
                      {tag}
                      <button
                        type="button"
                        onClick={() => setForm(prev => ({ ...prev, tags: prev.tags.filter((_, i) => i !== idx) }))}
                        className="ml-1 hover:bg-slate-300 rounded-full p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>

          <SheetFooter className="pt-4">
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>Cancel</Button>
            <Button type="submit" className="bg-primary hover:bg-primary/90" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Creating...' : 'Create'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
