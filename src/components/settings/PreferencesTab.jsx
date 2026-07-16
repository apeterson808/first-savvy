import React, { useState, useEffect, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/api/supabaseClient';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { US_STATES, isCommunityPropertyState } from '@/utils/communityPropertyRules';
import { toast } from 'sonner';

export default function PreferencesTab({ onDirtyChange, onSavingChange, registerSaveHandler }) {
  const queryClient = useQueryClient();
  const [stateOfResidence, setStateOfResidence] = useState('');
  const [marriageDate, setMarriageDate] = useState('');
  const [initialState, setInitialState] = useState({ stateOfResidence: '', marriageDate: '' });
  const [darkMode, setDarkMode] = useState(false);
  const [compactView, setCompactView] = useState(false);

  const { data: profile } = useQuery({
    queryKey: ['user-settings-self'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase
        .from('user_settings')
        .select('state_of_residence, marriage_date')
        .eq('id', user.id)
        .maybeSingle();
      return data;
    },
  });

  const { data: spouseContact } = useQuery({
    queryKey: ['spouse-contact'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data: settings } = await supabase
        .from('user_settings')
        .select('active_profile_id')
        .eq('id', user.id)
        .maybeSingle();
      if (!settings?.active_profile_id) return null;
      const { data } = await supabase
        .from('contacts')
        .select('id, name')
        .eq('profile_id', settings.active_profile_id)
        .eq('family_role', 'spouse_partner')
        .limit(1)
        .maybeSingle();
      return data;
    },
  });

  const hasSpouse = !!spouseContact;

  useEffect(() => {
    if (profile) {
      const loaded = {
        stateOfResidence: profile.state_of_residence || '',
        marriageDate: profile.marriage_date || '',
      };
      setStateOfResidence(loaded.stateOfResidence);
      setMarriageDate(loaded.marriageDate);
      setInitialState(loaded);
    }
  }, [profile]);

  const isDirty =
    stateOfResidence !== initialState.stateOfResidence ||
    marriageDate !== initialState.marriageDate ||
    darkMode !== false ||
    compactView !== false;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const handleSave = useCallback(async () => {
    onSavingChange?.(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      const { error } = await supabase
        .from('user_settings')
        .update({
          state_of_residence: stateOfResidence || null,
          marriage_date: marriageDate || null,
        })
        .eq('id', user.id);
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['user-settings-self'] });
      queryClient.invalidateQueries({ queryKey: ['user-settings'] });
      setInitialState({ stateOfResidence, marriageDate });
      toast.success('Preferences saved');
    } catch (error) {
      toast.error('Failed to save preferences');
    } finally {
      onSavingChange?.(false);
    }
  }, [stateOfResidence, marriageDate, queryClient, onSavingChange]);

  useEffect(() => {
    registerSaveHandler?.(handleSave);
  }, [handleSave, registerSaveHandler]);

  const isCP = isCommunityPropertyState(stateOfResidence);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Location & Marriage</CardTitle>
          <CardDescription>
            Used to calculate community property splits and ownership reports
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="state-of-residence">State of Residence</Label>
            <Select
              value={stateOfResidence || 'none'}
              onValueChange={(val) => setStateOfResidence(val === 'none' ? '' : val)}
            >
              <SelectTrigger id="state-of-residence" className="w-64">
                <SelectValue placeholder="Select state" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Not specified —</SelectItem>
                {US_STATES.map(s => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isCP && (
              <p className="text-xs text-amber-600 font-medium pt-0.5">
                {stateOfResidence} is a community property state — assets acquired during marriage are automatically split 50/50
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="marriage-date">Marriage Date</Label>
            <Input
              id="marriage-date"
              type="date"
              value={marriageDate}
              onChange={(e) => setMarriageDate(e.target.value)}
              className="w-48"
              disabled={hasSpouse}
            />
            {hasSpouse && (
              <p className="text-xs text-slate-400 italic">Set when you added your spouse — edit from Household Settings</p>
            )}
            {!hasSpouse && (
              <p className="text-xs text-slate-500">Used to identify pre-marital separate property assets</p>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Display Preferences</CardTitle>
          <CardDescription>
            Customize how information is displayed in the app
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="dark-mode">Dark Mode</Label>
            <Switch id="dark-mode" checked={darkMode} onCheckedChange={setDarkMode} />
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="compact-view">Compact View</Label>
            <Switch id="compact-view" checked={compactView} onCheckedChange={setCompactView} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
