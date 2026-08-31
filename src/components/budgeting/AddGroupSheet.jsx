import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useProfile } from '@/contexts/ProfileContext';
import { toast } from 'sonner';
import { logError } from '@/components/utils/errorHandler';
import { useIsMobile } from '@/hooks/use-mobile';

export default function AddGroupSheet({
  open,
  onOpenChange,
  classType,
  onGroupCreated,
  editGroup,
}) {
  const { activeProfile } = useProfile();
  const isMobile = useIsMobile();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(editGroup?.name || '');
    }
  }, [open, editGroup]);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Please enter a group name');
      return;
    }
    if (!activeProfile?.id) return;

    setSaving(true);
    try {
      if (editGroup) {
        await firstsavvy.supabase
          .from('budget_groups')
          .update({ name: name.trim() })
          .eq('id', editGroup.id);
        toast.success('Group updated');
      } else {
        const { data: existing } = await firstsavvy.supabase
          .from('budget_groups')
          .select('sort_order')
          .eq('profile_id', activeProfile.id)
          .eq('class', classType)
          .order('sort_order', { ascending: false })
          .limit(1);

        const nextOrder = (existing?.[0]?.sort_order ?? -1) + 1;

        await firstsavvy.supabase.from('budget_groups').insert({
          profile_id: activeProfile.id,
          name: name.trim(),
          class: classType,
          sort_order: nextOrder,
        });
        toast.success('Group created');
      }

      onGroupCreated?.();
      onOpenChange(false);
    } catch (err) {
      toast.error(editGroup ? 'Failed to update group' : 'Failed to create group');
      logError(err, { action: 'saveBudgetGroup' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editGroup) return;
    setSaving(true);
    try {
      await firstsavvy.supabase
        .from('budget_groups')
        .delete()
        .eq('id', editGroup.id);
      toast.success('Group deleted');
      onGroupCreated?.();
      onOpenChange(false);
    } catch (err) {
      toast.error('Failed to delete group');
      logError(err, { action: 'deleteBudgetGroup' });
    } finally {
      setSaving(false);
    }
  };

  const bodyContent = (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="group-name">Group Name</Label>
        <Input
          id="group-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={classType === 'income' ? 'e.g. Active Income' : 'e.g. Fixed Expenses'}
          onKeyDown={(e) => e.key === 'Enter' && handleSave()}
          autoFocus
        />
      </div>
      <p className="text-xs text-slate-500">
        Categories in this group will appear under a collapsible header within your{' '}
        {classType === 'income' ? 'Income' : 'Expense'} card.
      </p>
    </div>
  );

  const footerContent = (
    <>
      {editGroup && (
        <Button
          variant="destructive"
          onClick={handleDelete}
          disabled={saving}
          className="mr-auto"
        >
          Delete
        </Button>
      )}
      <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
        Cancel
      </Button>
      <Button onClick={handleSave} disabled={saving || !name.trim()}>
        {saving ? 'Saving...' : editGroup ? 'Save' : 'Create'}
      </Button>
    </>
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="sm:max-w-md sm:mx-auto rounded-t-2xl">
          <SheetHeader>
            <SheetTitle>{editGroup ? 'Edit Group' : 'New Group'}</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-2">
            {bodyContent}
          </div>
          <SheetFooter className="flex-row gap-2">
            {footerContent}
          </SheetFooter>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editGroup ? 'Edit Group' : 'New Group'}</DialogTitle>
        </DialogHeader>
        {bodyContent}
        <DialogFooter className="flex-row gap-2">
          {footerContent}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


export default AddGroupSheet