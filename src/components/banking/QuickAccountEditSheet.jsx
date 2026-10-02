import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { toast } from 'sonner';
import { getAccountDisplayName } from '../utils/constants';

export default function QuickAccountEditSheet({ account, open, onOpenChange, onSaved }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');

  useEffect(() => {
    if (account) {
      setName(getAccountDisplayName(account));
    }
  }, [account]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      const trimmedName = name.trim();
      if (!trimmedName) throw new Error('Name is required');
      return await firstsavvy.entities.ChartAccount.update(account.id, {
        display_name: trimmedName,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['activeAccounts'] });
      queryClient.invalidateQueries({ queryKey: ['user-chart-of-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['chart-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['account', account.id] });
      toast.success('Account name updated');
      onSaved?.();
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to update account name');
    },
  });

  const handleOpenDetails = () => {
    onOpenChange(false);
    navigate(`/Banking/account/${account.id}?from=${encodeURIComponent('?tab=transactions')}`);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="sm:max-w-[380px]">
        <SheetHeader>
          <SheetTitle>Edit account</SheetTitle>
          <SheetDescription>Update the name shown throughout your account cards and transaction views.</SheetDescription>
        </SheetHeader>

        <div className="space-y-2 py-6">
          <Label htmlFor="quick-account-name">Display name</Label>
          <Input
            id="quick-account-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Enter an account name"
            autoFocus
          />
        </div>

        <Button type="button" variant="outline" className="w-full" onClick={handleOpenDetails}>
          Open full account details
        </Button>

        <SheetFooter className="mt-6">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => updateMutation.mutate()}
            disabled={updateMutation.isPending || !name.trim()}
          >
            {updateMutation.isPending ? 'Saving...' : 'Save name'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
