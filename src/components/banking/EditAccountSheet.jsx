import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { supabase } from '@/api/supabaseClient';
import { childProfilesAPI } from '@/api/childProfiles';
import { useHouseholdPeople } from '@/hooks/useHouseholdPeople';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from '@/components/ui/sheet';
import TypeDetailSelector from '@/components/common/TypeDetailSelector';
import { showErrorToast } from '../utils/errorHandler';
import { toast } from 'sonner';
import { getAccountDisplayName } from '../utils/constants';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useProfile } from '@/contexts/ProfileContext';
import IconPicker from '@/components/common/IconPicker';
import ColorPicker from '@/components/common/ColorPicker';
import ChildAvatar from '@/components/children/ChildAvatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getAccountTemplatesLibrary } from '@/api/chartOfAccounts';
import { SEPARATE_PROPERTY_REASONS } from '@/utils/communityPropertyRules';

function getInitials(firstName, lastName) {
  const f = firstName?.charAt(0) || '';
  const l = lastName?.charAt(0) || '';
  return (f + l).toUpperCase() || '?';
}

const BANK_DETAILS = ['checking_account', 'savings_account', 'Checking', 'Savings', 'money_market', 'certificate_of_deposit'];

export default function EditAccountSheet({ open, onOpenChange, account, onSuccess }) {
  const [formData, setFormData] = useState({});
  const queryClient = useQueryClient();
  const { activeProfile } = useProfile();

  const { data: householdPeople } = useHouseholdPeople(activeProfile?.id);

  const entityType = activeProfile?.profile_type === 'household' ? 'personal' : (activeProfile?.profile_type || 'personal');
  const { data: coaLibrary = [] } = useQuery({
    queryKey: ['account-templates-library', entityType],
    queryFn: () => getAccountTemplatesLibrary(entityType, activeProfile?.id),
    enabled: !!open,
    staleTime: 5 * 60 * 1000,
  });

  const { data: children = [] } = useQuery({
    queryKey: ['child-profiles', activeProfile?.id],
    queryFn: () => childProfilesAPI.getChildProfiles(activeProfile.id),
    enabled: !!activeProfile?.id
  });

  const owner = householdPeople?.owner;
  const member = householdPeople?.member;

  const getChildName = (child) => child?.display_name || child?.first_name || child?.child_name || 'Child';

  const ownerName = owner?.name || null;
  const memberName = member?.name || null;

  const currentTag = formData.owner_tag || 'household';
  const ownerSelected = currentTag === 'household' || currentTag === ownerName;
  const memberSelected = currentTag === 'household' || currentTag === memberName;

  const handleOwnerClick = () => {
    if (ownerSelected && memberSelected) {
      setFormData(f => ({ ...f, owner_tag: memberName || 'household' }));
    } else if (ownerSelected && !memberSelected) {
      setFormData(f => ({ ...f, owner_tag: 'household' }));
    } else {
      setFormData(f => ({ ...f, owner_tag: 'household' }));
    }
  };

  const handleMemberClick = () => {
    if (ownerSelected && memberSelected) {
      setFormData(f => ({ ...f, owner_tag: ownerName || 'household' }));
    } else if (memberSelected && !ownerSelected) {
      setFormData(f => ({ ...f, owner_tag: 'household' }));
    } else {
      setFormData(f => ({ ...f, owner_tag: 'household' }));
    }
  };

  const handleCustodialChange = (checked) => {
    if (checked) {
      const firstChild = children[0];
      setFormData(f => ({
        ...f,
        is_custodial: true,
        owner_tag: firstChild ? getChildName(firstChild) : 'household',
      }));
    } else {
      setFormData(f => ({ ...f, is_custodial: false, owner_tag: 'household' }));
    }
  };

  const handleChildSelect = (child) => {
    setFormData(f => ({ ...f, owner_tag: getChildName(child) }));
  };

  useEffect(() => {
    if (account) {
      setFormData({
        name: getAccountDisplayName(account),
        institution: account.institution_name || account.institution || '',
        current_balance: account.current_balance || 0,
        notes: account.notes || '',
        account_type: account.account_type || null,
        account_detail: account.account_detail || null,
        owner_tag: account.owner_tag || 'household',
        acquired_before_marriage: account.acquired_before_marriage || false,
        is_custodial: account.is_custodial || false,
        is_active: account.is_active !== false,
        icon: account.icon || null,
        color: account.color || null,
        separate_property_reason: account.separate_property_reason || null,
        separate_property_notes: account.separate_property_notes || '',
        community_property_override_pct: account.community_property_override_pct != null ? String(account.community_property_override_pct) : '',
      });
    }
  }, [account]);

  const updateMutation = useMutation({
    mutationFn: async (data) => {
      if (!account) return;
      return await firstsavvy.entities.ChartAccount.update(account.id, {
        display_name: data.name,
        institution_name: data.institution || null,
        current_balance: parseFloat(data.current_balance) || 0,
        notes: data.notes || null,
        account_type: data.account_type || null,
        account_detail: data.account_detail || null,
        owner_tag: data.owner_tag || 'household',
        acquired_before_marriage: data.acquired_before_marriage || false,
        is_custodial: data.is_custodial || false,
        is_active: data.is_active,
        icon: data.icon || null,
        color: data.color || null,
        separate_property_reason: data.separate_property_reason || null,
        separate_property_notes: data.separate_property_notes || null,
        community_property_override_pct: data.community_property_override_pct !== '' && data.community_property_override_pct != null
          ? parseFloat(data.community_property_override_pct)
          : null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['account'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['liabilities'] });
      queryClient.invalidateQueries({ queryKey: ['equity'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-of-accounts'] });
      toast.success('Account updated successfully');
      onSuccess?.();
      onOpenChange(false);
    },
    onError: (error) => {
      showErrorToast('Failed to update account', error);
    }
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name?.trim()) {
      toast.error('Name is required');
      return;
    }
    updateMutation.mutate(formData);
  };

  const isCustodialEligible = (() => {
    if (!account) return false;
    if (formData.is_custodial) return true;
    const subType = formData.account_detail || account.account_detail || account.account_type;
    const template = coaLibrary.find(t => t.sub_type === subType);
    return !!(template && template.is_custodial_eligible);
  })();

  useEffect(() => {
    if (formData.is_custodial && !isCustodialEligible) {
      setFormData(f => ({ ...f, is_custodial: false, owner_tag: 'household' }));
    }
  }, [isCustodialEligible]);

  const isCategory = account?.entityType === 'Income' || account?.entityType === 'Expense';
  const isBankAccount = !isCategory && (account?.entityType === 'Asset' || account?.entityType === 'Liability') &&
    BANK_DETAILS.includes(account?.account_detail);
  const showInstitution = !isCategory && account?.entityType !== 'Equity';
  const showBalance = !isCategory;
  const showIconColor = !isCategory && !isBankAccount;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="sm:max-w-[500px] overflow-y-auto" onOpenAutoFocus={(e) => e.preventDefault()}>
        <SheetHeader>
          <SheetTitle>Edit {getAccountDisplayName(account)}</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div>
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={formData.name || ''}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Enter name"
            />
          </div>

          {!isCategory && (
            <TypeDetailSelector
              key={`${account?.id}-${formData.account_type}`}
              classFilter={account?.entityType === 'Asset' ? 'asset' : account?.entityType === 'Liability' ? 'liability' : 'equity'}
              accountType={formData.account_type}
              accountDetail={formData.account_detail}
              onTypeChange={(type) => setFormData(f => ({ ...f, account_type: type, account_detail: null, is_custodial: false, owner_tag: 'household' }))}
              onDetailChange={(detail) => setFormData(f => ({ ...f, account_detail: detail, is_custodial: false, owner_tag: 'household' }))}
              typeLabel="Account Type"
              detailLabel="Account Detail"
            />
          )}

          {showInstitution && (
            <div>
              <Label htmlFor="institution">Institution (optional)</Label>
              <Input
                id="institution"
                value={formData.institution || ''}
                onChange={(e) => setFormData({ ...formData, institution: e.target.value })}
                placeholder="Enter institution"
              />
            </div>
          )}

          <div>
            <Label htmlFor="notes">Notes (optional)</Label>
            <Input
              id="notes"
              value={formData.notes || ''}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Enter notes"
            />
          </div>

          {showIconColor && (
            <div className="flex items-center gap-4">
              <div>
                <Label className="text-sm">Icon</Label>
                <IconPicker
                  value={formData.icon}
                  onValueChange={(val) => setFormData({ ...formData, icon: val })}
                />
              </div>
              <div>
                <Label className="text-sm">Color</Label>
                <ColorPicker
                  value={formData.color}
                  onChange={(val) => setFormData({ ...formData, color: val })}
                />
              </div>
            </div>
          )}

          <div className="space-y-3 pt-2 border-t">
            {!account?.is_system_account && (
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="is-active" className="text-sm font-medium">Active</Label>
                  <p className="text-xs text-slate-500">Show this account in lists and reports</p>
                </div>
                <Switch
                  id="is-active"
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
              </div>
            )}

            {showBalance && (
              <>
                {!formData.is_custodial && (
                  <div className="space-y-1.5 pt-1">
                    <Label className="text-sm font-medium">Ownership</Label>
                    <p className="text-xs text-slate-500">Who owns this account?</p>
                    <div className="flex items-center gap-3 pt-1">
                      {owner && (
                        <button type="button" onClick={handleOwnerClick} className="group flex flex-col items-center gap-1">
                          <Avatar className={`h-10 w-10 transition-all ${ownerSelected ? 'ring-2 ring-blue-500 ring-offset-0' : 'ring-2 ring-transparent opacity-40'}`}>
                            <AvatarImage src={owner.avatarUrl} alt={owner.name} />
                            <AvatarFallback className="text-xs bg-blue-100 text-blue-700 font-medium">{getInitials(owner.firstName, owner.lastName)}</AvatarFallback>
                          </Avatar>
                          <span className="text-xs text-slate-600">{owner.firstName || owner.name}</span>
                        </button>
                      )}
                      {member && (
                        <button type="button" onClick={handleMemberClick} className="group flex flex-col items-center gap-1">
                          <Avatar className={`h-10 w-10 transition-all ${memberSelected ? 'ring-2 ring-blue-500 ring-offset-0' : 'ring-2 ring-transparent opacity-40'}`}>
                            <AvatarImage src={member.avatarUrl} alt={member.name} />
                            <AvatarFallback className="text-xs bg-blue-100 text-blue-700 font-medium">{getInitials(member.firstName, member.lastName)}</AvatarFallback>
                          </Avatar>
                          <span className="text-xs text-slate-600">{member.firstName || member.name}</span>
                        </button>
                      )}
                      {!member && owner && (
                        <p className="text-xs text-slate-400 italic">Add a household member to enable ownership splitting</p>
                      )}
                    </div>
                  </div>
                )}

                {formData.is_custodial && (
                  <div className="space-y-1.5 pt-1">
                    <Label className="text-sm font-medium">Owned by</Label>
                    <p className="text-xs text-slate-500">Which child owns this account?</p>
                    {children.length === 0 ? (
                      <p className="text-xs text-slate-400 italic pt-1">No children added yet — add a child profile to assign ownership</p>
                    ) : (
                      <div className="flex items-center gap-3 pt-1 flex-wrap">
                        {children.map((child) => {
                          const childName = getChildName(child);
                          const isSelected = formData.owner_tag === childName;
                          return (
                            <button
                              key={child.id}
                              type="button"
                              onClick={() => handleChildSelect(child)}
                              className="group flex flex-col items-center gap-1"
                            >
                              <ChildAvatar
                                child={child}
                                className={`w-10 h-10 text-xs shadow-none transition-all ${isSelected ? 'ring-2 ring-blue-500 ring-offset-0' : 'ring-2 ring-transparent opacity-40'}`}
                              />
                              <span className="text-xs text-slate-600">{childName}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {!formData.is_custodial && <div className="flex items-start gap-3 pt-1">
                  <Checkbox
                    id="acquired-before-marriage"
                    checked={formData.acquired_before_marriage}
                    onCheckedChange={(checked) => setFormData({ ...formData, acquired_before_marriage: !!checked })}
                    className="mt-0.5"
                  />
                  <div className="space-y-0.5">
                    <Label htmlFor="acquired-before-marriage" className="text-sm font-medium cursor-pointer">
                      Acquired before marriage
                    </Label>
                    <p className="text-xs text-slate-500">Marks this as separate property for future tax and legal reports</p>
                  </div>
                </div>}

                {!formData.is_custodial && (
                  <div className="space-y-2 pt-1">
                    <Label className="text-sm font-medium">Separate Property Reason</Label>
                    <p className="text-xs text-slate-500">Override community property rules — e.g. gift, inheritance</p>
                    <Select
                      value={formData.separate_property_reason || 'none'}
                      onValueChange={(val) => setFormData({ ...formData, separate_property_reason: val === 'none' ? null : val })}
                    >
                      <SelectTrigger className="w-full text-sm">
                        <SelectValue placeholder="None (use default rules)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None (use default rules)</SelectItem>
                        {SEPARATE_PROPERTY_REASONS.map(r => (
                          <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {formData.separate_property_reason && (
                      <Input
                        value={formData.separate_property_notes || ''}
                        onChange={(e) => setFormData({ ...formData, separate_property_notes: e.target.value })}
                        placeholder="Optional notes (e.g. inherited from grandparent 2018)"
                        className="text-sm"
                      />
                    )}
                  </div>
                )}

                {!formData.is_custodial && !formData.separate_property_reason && (
                  <div className="space-y-1.5 pt-1">
                    <Label className="text-sm font-medium">Custom Ownership Split (%)</Label>
                    <p className="text-xs text-slate-500">Override the default split — enter your share (0–100)</p>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={formData.community_property_override_pct}
                      onChange={(e) => setFormData({ ...formData, community_property_override_pct: e.target.value })}
                      placeholder="e.g. 75"
                      className="w-32 text-sm"
                    />
                  </div>
                )}

                {isCustodialEligible && (
                <div className="flex items-start gap-3 pt-1">
                  <Checkbox
                    id="is-custodial"
                    checked={formData.is_custodial}
                    onCheckedChange={handleCustodialChange}
                    className="mt-0.5"
                  />
                  <div className="space-y-0.5">
                    <Label htmlFor="is-custodial" className="text-sm font-medium cursor-pointer">
                      Custodial account
                    </Label>
                    <p className="text-xs text-slate-500">Belongs to a child — excluded from all net worth calculations</p>
                  </div>
                </div>
                )}
              </>
            )}
          </div>

          <SheetFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
