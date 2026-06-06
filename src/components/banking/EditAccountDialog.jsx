import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import TypeDetailSelector from '@/components/common/TypeDetailSelector';
import { validateAmount } from '../utils/validation';
import { withRetry, showErrorToast, logError } from '../utils/errorHandler';
import { toast } from 'sonner';
import { getAccountDisplayName } from '../utils/constants';
import CalculatorAmountInput from '@/components/common/CalculatorAmountInput';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { useProfile } from '@/contexts/ProfileContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/api/supabaseClient';

export default function EditAccountDialog({ open, onOpenChange, account, onSuccess }) {
  const [formData, setFormData] = useState({});
  const queryClient = useQueryClient();
  const { activeProfile } = useProfile();

  // Load household member display name for ownership selector labels
  const { data: householdMemberName } = useQuery({
    queryKey: ['household-member-name', activeProfile?.id],
    queryFn: async () => {
      const { data: memberships } = await supabase
        .from('profile_memberships')
        .select('user_id, role')
        .eq('profile_id', activeProfile.id)
        .eq('role', 'member');

      if (!memberships || memberships.length === 0) return null;

      const memberUserId = memberships[0].user_id;
      const { data: settings } = await supabase
        .from('user_settings')
        .select('display_name, first_name')
        .eq('id', memberUserId)
        .maybeSingle();

      return settings?.display_name || settings?.first_name || null;
    },
    enabled: !!activeProfile?.id
  });

  // Load owner display name
  const { data: ownerDisplayName } = useQuery({
    queryKey: ['owner-display-name', activeProfile?.id],
    queryFn: async () => {
      const { data: memberships } = await supabase
        .from('profile_memberships')
        .select('user_id, role')
        .eq('profile_id', activeProfile.id)
        .eq('role', 'owner');

      if (!memberships || memberships.length === 0) return null;

      const ownerUserId = memberships[0].user_id;
      const { data: settings } = await supabase
        .from('user_settings')
        .select('display_name, first_name')
        .eq('id', ownerUserId)
        .maybeSingle();

      return settings?.display_name || settings?.first_name || null;
    },
    enabled: !!activeProfile?.id
  });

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
        acquired_before_marriage: account.acquired_before_marriage || false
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
        acquired_before_marriage: data.acquired_before_marriage || false
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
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
  const showInstitution = !isCategory && account?.entityType !== 'Equity';
  const showBalance = !isCategory;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Edit {getAccountDisplayName(account)}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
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

          {showBalance && (
            <div className="space-y-3 pt-2 border-t">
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
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {[
                    { value: 'joint', label: 'Both of Us' },
                    { value: 'owner', label: ownerDisplayName, hidden: !ownerDisplayName },
                    { value: 'member', label: householdMemberName, disabled: !householdMemberName, hidden: !householdMemberName }
                  ].filter(opt => !opt.hidden).map(({ value, label, disabled }) => (
                    <button
                      key={value}
                      type="button"
                      disabled={disabled}
                      onClick={() => !disabled && setFormData({ ...formData, ownership_type: value })}
                      className={`px-3 py-2 rounded-md text-sm font-medium border transition-colors ${
                        formData.ownership_type === value
                          ? 'bg-blue-600 text-white border-blue-600'
                          : disabled
                          ? 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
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
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
