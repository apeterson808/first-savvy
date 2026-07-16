import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';

export default function NotificationsTab({ onDirtyChange, onSavingChange, registerSaveHandler }) {
  const [emailNotifications, setEmailNotifications] = useState(false);
  const [transactionAlerts, setTransactionAlerts] = useState(true);
  const [budgetAlerts, setBudgetAlerts] = useState(true);
  const [initial, setInitial] = useState({
    emailNotifications: false, transactionAlerts: true, budgetAlerts: true
  });

  const isDirty =
    emailNotifications !== initial.emailNotifications ||
    transactionAlerts !== initial.transactionAlerts ||
    budgetAlerts !== initial.budgetAlerts;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const handleSave = useCallback(async () => {
    onSavingChange?.(true);
    try {
      await new Promise(r => setTimeout(r, 300));
      setInitial({ emailNotifications, transactionAlerts, budgetAlerts });
      toast.success('Notification preferences saved');
    } catch {
      toast.error('Failed to save notification preferences');
    } finally {
      onSavingChange?.(false);
    }
  }, [emailNotifications, transactionAlerts, budgetAlerts, onSavingChange]);

  useEffect(() => {
    registerSaveHandler?.(handleSave);
  }, [handleSave, registerSaveHandler]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Notification Settings</CardTitle>
          <CardDescription>
            Control how and when you receive notifications
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="email-notifications">Email Notifications</Label>
              <p className="text-xs text-slate-500 mt-0.5">Receive emails about your account activity</p>
            </div>
            <Switch
              id="email-notifications"
              checked={emailNotifications}
              onCheckedChange={setEmailNotifications}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="transaction-alerts">Transaction Alerts</Label>
              <p className="text-xs text-slate-500 mt-0.5">Get notified when new transactions are imported</p>
            </div>
            <Switch
              id="transaction-alerts"
              checked={transactionAlerts}
              onCheckedChange={setTransactionAlerts}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="budget-alerts">Budget Alerts</Label>
              <p className="text-xs text-slate-500 mt-0.5">Get notified when you exceed budget limits</p>
            </div>
            <Switch
              id="budget-alerts"
              checked={budgetAlerts}
              onCheckedChange={setBudgetAlerts}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
