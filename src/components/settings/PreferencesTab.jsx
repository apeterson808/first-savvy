import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

export default function PreferencesTab({ onDirtyChange, onSavingChange, registerSaveHandler }) {
  const [darkMode, setDarkMode] = useState(false);
  const [compactView, setCompactView] = useState(false);

  const isDirty = darkMode || compactView;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const handleSave = useCallback(async () => {
    onSavingChange?.(true);
    try {
      // Display preferences are client-side only for now
      onSavingChange?.(false);
    } catch {
      onSavingChange?.(false);
    }
  }, [onSavingChange]);

  useEffect(() => {
    registerSaveHandler?.(handleSave);
  }, [handleSave, registerSaveHandler]);

  return (
    <div className="space-y-6">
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
