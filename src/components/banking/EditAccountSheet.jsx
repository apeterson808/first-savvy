import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { supabase } from '@/api/supabaseClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from '@/components/ui/sheet';
import TypeDetailSelector from '@/components/common/TypeDetailSelector';
import { showErrorToast } from '../utils/errorHandler';
import { toast } from 'sonner';
import { getAccountDisplayName } from '../utils/constants';
import CalculatorAmountInput from '@/components/common/CalculatorAmountInput';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useProfile } from '@/contexts/ProfileContext';
import IconPicker from '@/components/common/IconPicker';
import ColorPicker from '@/components/common/ColorPicker';

function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
}

const BANK_DETAILS = ['checking_account', 'savings_account', 'money_market', 'certificate_of_deposit'];

export default function EditAccountSheet({ open, onOpenChange, account, onSuccess }) {
  const [formData, setFormData] = useState({});
  const queryClient = useQueryClient();
  const { activeProfile } = useProfile();

  const { data: householdPeople } = useQuery({
    queryKey: ['household-people', activeProfile?.id],
    queryFn: async () => {
      const { data: memberships } = await supabase
        .from('profile_memberships')
        .select('user_id, role')
        .eq('profile_id', activeProfile.id)
        .in('role', ['owner', 'member']);

      if (!memberships) return { owner: null, member: null };

      const fetchPerson = async (userId) => {
        if (!userId) return null;
        const { data } = await supabase
          .from('user_settings')
          .select('display_name, first_name, avatar_url')
          .eq('id', userId)
          .maybeSingle();
        if (!data) return null;
        return { name: data.display_name || data.first_name || null, avatarUrl: data.avatar_url || null };
      };

      const ownerEntry = memberships.find(m => m.role === 'owner');
      const memberEntry = memberships.find(m => m.role === 'member');
      const [owner, member] = await Promise.all([
        fetchPerson(ownerEntry?.user_id),
        fetchPerson(memberEntry?.user_id)
      ]);
      return { owner, member };
    },
    enabled: !!activeProfile?.id
  });

  const owner = householdPeople?.owner;
  const member = householdPeople?.member;

  const ownershipType = formData.ownership_type || 'joint';
  const ownerSelected = ownershipType === 'joint' || ownershipType === 'owner';
  const memberSelected = ownershipType === 'joint' || ownershipType === 'member';

  const handleOwnerClick = () => {
    if (ownerSelected && memberSelected) {
      setFormData(f => ({ ...f, ownership_type: 'member' }));
    } else if (ownerSelected && !memberSelected) {
      setFormData(f => ({ ...f, ownership_type: 'joint' }));
    } else {
      setFormData(f => ({ ...f, ownership_type: 'joint' }));
    }
  };

  const handleMemberClick = () => {
    if (ownerSelected && memberSelected) {
      setFormData(f => ({ ...f, ownership_type: 'owner' }));
    } else if (memberSelected && !ownerSelected) {
      setFormData(f => ({ ...f, ownership_type: 'joint' }));
    } else {
      setFormData(f => ({ ...f, ownership_type: 'joint' }));
    }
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
        include_in_net_worth: account.include_in_net_worth !== false,
        include_in_cash_balance: account.include_in_cash_balance || false,
        ownership_type: account.ownership_type || 'joint',
        acquired_before_marriage: account.acquired_before_marriage || false,
        is_active: account.is_active !== false,
        icon: account.icon || null,
        color: account.color || null,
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
        include_in_net_worth: data.include_in_net_worth,
        include_in_cash_balance: data.include_in_cash_balance,
        ownership_type: data.ownership_type || 'joint',
        acquired_before_marriage: data.acquired_before_marriage || false,
        is_active: data.is_active,
        icon: data.icon || null,
        color: data.color || null,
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
              classFilter={account?.entityType === 'Asset' ? 'asset' : account?.entityType === 'Liability' ? 'liability' : 'equity'}
              accountType={formData.account_type}
              accountDetail={formData.account_detail}
              onTypeChange={(type) => setFormData({ ...formData, account_type: type })}
              onDetailChange={(detail) => setFormData({ ...formData, account_detail: detail })}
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

          {showBalance && (
            <div>
              <Label htmlFor="balance">Current Balance</Label>
              <CalculatorAmountInput
                value={parseFloat(formData.current_balance) || 0}
                onChange={(value) => setFormData({ ...formData, current_balance: value })}
                placeholder="0.00"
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

            {showBalance && (
              <>
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="include-net-worth" className="text-sm font-medium">Include in Net Worth</Label>
                    <p className="text-xs text-slate-500">Include this account in net worth calculations</p>
                  </div>
                  <Switch
                    id="include-net-worth"
                    checked={formData.include_in_net_worth}
                    onCheckedChange={(checked) => setFormData({ ...formData, include_in_net_worth: checked })}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="include-cash-balance" className="text-sm font-medium">Include in Cash Balance</Label>
                    <p className="text-xs text-slate-500">Include this account in cash balance chart</p>
                  </div>
                  <Switch
                    id="include-cash-balance"
                    checked={formData.include_in_cash_balance}
                    onCheckedChange={(checked) => setFormData({ ...formData, include_in_cash_balance: checked })}
                  />
                </div>

                <div className="space-y-1.5 pt-1">
                  <Label className="text-sm font-medium">Ownership</Label>
                  <p className="text-xs text-slate-500">Who owns this account?</p>
                  <div className="flex items-center gap-3 pt-1">
                    {owner && (
                      <button type="button" onClick={handleOwnerClick} className="flex flex-col items-center gap-1 group">
                        <div className={`rounded-full p-0.5 transition-all ${ownerSelected ? 'ring-2 ring-blue-500 ring-offset-1' : 'ring-2 ring-transparent opacity-40'}`}>
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={owner.avatarUrl} alt={owner.name} />
                            <AvatarFallback className="text-xs bg-slate-200 text-slate-600">{getInitials(owner.name)}</AvatarFallback>
                          </Avatar>
                        </div>
                        <span className={`text-xs font-medium transition-colors ${ownerSelected ? 'text-blue-600' : 'text-slate-400'}`}>{owner.name}</span>
                      </button>
                    )}
                    {member && (
                      <button type="button" onClick={handleMemberClick} className="flex flex-col items-center gap-1 group">
                        <div className={`rounded-full p-0.5 transition-all ${memberSelected ? 'ring-2 ring-blue-500 ring-offset-1' : 'ring-2 ring-transparent opacity-40'}`}>
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={member.avatarUrl} alt={member.name} />
                            <AvatarFallback className="text-xs bg-slate-200 text-slate-600">{getInitials(member.name)}</AvatarFallback>
                          </Avatar>
                        </div>
                        <span className={`text-xs font-medium transition-colors ${memberSelected ? 'text-blue-600' : 'text-slate-400'}`}>{member.name}</span>
                      </button>
                    )}
                    {!member && owner && (
                      <p className="text-xs text-slate-400 italic">Add a household member to enable ownership splitting</p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3 pt-1">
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
                </div>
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
