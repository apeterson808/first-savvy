import React, { useState, useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { firstsavvy } from '@/api/firstsavvyClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import AppearancePicker from '@/components/common/AppearancePicker';
import ParentAccountDropdown from '@/components/common/ParentAccountDropdown';
import { suggestIconForName } from '@/components/utils/iconMapper';
import { showErrorToast, logError } from '@/components/utils/errorHandler';
import { toast } from 'sonner';
import { resolveLibraryCategoryId } from '@/api/chartOfAccounts';
import { useProfile } from '@/contexts/ProfileContext';

export default function InlineCategoryEditPanel({ category, onClose }) {
  const { activeProfile } = useProfile();
  const queryClient = useQueryClient();
  const nameInputRef = useRef(null);

  const [name, setName] = useState(category.display_name || '');
  const [icon, setIcon] = useState(category.icon || 'Circle');
  const [color, setColor] = useState(category.color || '#52A5CE');
  const [iconManuallySet, setIconManuallySet] = useState(false);
  const [showParentSelector, setShowParentSelector] = useState(!!category.parent_account_id);
  const [parentAccountId, setParentAccountId] = useState(category.parent_account_id || null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (nameInputRef.current) {
      nameInputRef.current.focus();
      nameInputRef.current.select();
    }
  }, []);

  const handleNameChange = (newName) => {
    setName(newName);
    if (!iconManuallySet) {
      setIcon(suggestIconForName(newName) || 'Circle');
    }
  };

  const handleSave = async () => {
    if (!name || !name.trim()) {
      toast.error('Please enter a category name');
      return;
    }

    setIsSaving(true);

    let resolvedParentId = parentAccountId || null;
    if (resolvedParentId && typeof resolvedParentId === 'string' && resolvedParentId.startsWith('library-')) {
      try {
        resolvedParentId = await resolveLibraryCategoryId(resolvedParentId, activeProfile.id);
      } catch (error) {
        logError(error, { action: 'inlineEditResolveParent' });
        showErrorToast(error);
        setIsSaving(false);
        return;
      }
    }

    try {
      const { error } = await firstsavvy
        .from('user_chart_of_accounts')
        .update({
          display_name: name.trim(),
          parent_account_id: resolvedParentId || null,
          icon: icon || 'Circle',
          color: color || '#52A5CE',
        })
        .eq('id', category.id)
        .eq('profile_id', activeProfile.id);

      if (error) throw error;

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['categories'] }),
        queryClient.invalidateQueries({ queryKey: ['user-chart-accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['chart-accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['user-chart-accounts-income-expense'] }),
        queryClient.invalidateQueries({ queryKey: ['budgets'] }),
        queryClient.invalidateQueries({ queryKey: ['chartAccounts'] }),
      ]);

      toast.success('Category updated');
      onClose();
    } catch (error) {
      logError(error, { action: 'inlineEditSave' });
      showErrorToast(error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <tr className="border-b border-slate-200 bg-slate-50/60">
      <td colSpan={6} className="px-4 py-3">
        <div className="flex flex-wrap items-end gap-4">
          {/* Name */}
          <div className="flex-1 min-w-[160px]">
            <Label className="text-xs mb-1 block">Name</Label>
            <Input
              ref={nameInputRef}
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Category name"
              className="h-8 text-sm"
            />
          </div>

          {/* Appearance */}
          <div>
            <Label className="text-xs mb-1 block">Appearance</Label>
            <AppearancePicker
              color={color}
              icon={icon}
              onColorChange={setColor}
              onIconChange={(newIcon) => {
                setIcon(newIcon);
                setIconManuallySet(true);
              }}
            />
          </div>

          {/* Subaccount toggle */}
          <div className="flex flex-col">
            <Label className="text-xs mb-1 block">Subaccount</Label>
            <div className="flex items-center gap-2 h-8">
              <Checkbox
                id={`inline-sub-${category.id}`}
                checked={showParentSelector}
                onCheckedChange={(checked) => {
                  setShowParentSelector(!!checked);
                  if (!checked) setParentAccountId(null);
                }}
              />
              <Label htmlFor={`inline-sub-${category.id}`} className="text-xs cursor-pointer">
                Make subaccount
              </Label>
            </div>
          </div>

          {/* Parent selector */}
          {showParentSelector && (
            <div className="w-full sm:w-64">
              <Label className="text-xs mb-1 block">Parent Account</Label>
              <ParentAccountDropdown
                accountClass={category.class}
                value={parentAccountId}
                onChange={setParentAccountId}
                excludeId={category.id}
                triggerClassName="h-8 text-sm"
              />
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-2 ml-auto">
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              onClick={onClose}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              className="h-8"
              onClick={handleSave}
              disabled={isSaving || !name || !name.trim()}
            >
              {isSaving ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </div>
      </td>
    </tr>
  );
}
