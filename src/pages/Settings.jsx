import React, { useState } from 'react';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { PageTabs } from '@/components/common/PageTabs';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import ProtectedConfigurationsTab from '../components/settings/ProtectedConfigurationsTab';
import HouseholdActivityFeed from '../components/dashboard/HouseholdActivityFeed';
import AccountingPeriodsTab from '../components/settings/AccountingPeriodsTab';
import DemoDataTab from '../components/settings/DemoDataTab';
import HouseholdSettingsSheet from '../components/common/HouseholdSettingsSheet';
import AddProfileSheet from '../components/profiles/AddProfileSheet';
import { useProfile, usePlanMode } from '@/contexts/ProfileContext';
import { toast } from 'sonner';
import { Settings2, Users } from 'lucide-react';

export default function Settings() {
  const { activeProfile, setHouseholdEnabled } = useProfile();
  const { isMoneyPlan, householdEnabled } = usePlanMode();
  const [householdToggleSaving, setHouseholdToggleSaving] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('tab') || 'periods';
  });
  const [householdSettingsOpen, setHouseholdSettingsOpen] = useState(false);
  const [addProfileOpen, setAddProfileOpen] = useState(false);
  const [addProfileInitialRelationship, setAddProfileInitialRelationship] = useState(null);

  React.useEffect(() => {
    const handleUrlChange = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const tab = urlParams.get('tab') || 'periods';
      setActiveTab(tab);
    };

    const interval = setInterval(handleUrlChange, 100);
    window.addEventListener('popstate', handleUrlChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener('popstate', handleUrlChange);
    };
  }, []);

  return (
    <div className="px-4 md:px-6 pt-2 pb-4 md:pb-6">
      <h1 className="text-3xl font-bold mb-6">Profile Settings</h1>

      <PageTabs tabs={['periods', 'household', 'protected', 'demo']} defaultTab="periods" />

      <Tabs value={activeTab} className="w-full">
        <TabsContent value="periods" className="mt-4">
          <AccountingPeriodsTab />
        </TabsContent>

        <TabsContent value="household" className="mt-4">
          <div className="max-w-2xl">
            {isMoneyPlan && (
              <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#2b8179]/10 flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5 text-[#2b8179]" />
                    </div>
                    <div>
                      <Label htmlFor="household-enabled" className="font-medium text-slate-900">
                        Household features
                      </Label>
                      <p className="text-sm text-slate-500 mt-0.5">
                        Show the Family section — Today, Calendar, Tasks and Rewards. When off, a standalone
                        Calendar stays in the menu for events.
                      </p>
                    </div>
                  </div>
                  <Switch
                    id="household-enabled"
                    checked={householdEnabled}
                    disabled={householdToggleSaving}
                    onCheckedChange={async (checked) => {
                      setHouseholdToggleSaving(true);
                      try {
                        await setHouseholdEnabled(checked);
                      } catch {
                        toast.error('Failed to update household setting');
                      } finally {
                        setHouseholdToggleSaving(false);
                      }
                    }}
                  />
                </div>
              </div>
            )}
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-800">Household Activity</h2>
                <p className="text-sm text-slate-500 mt-1">
                  A complete record of all actions taken by household members — who categorized transactions,
                  approved tasks, managed budgets, and more.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => setHouseholdSettingsOpen(true)}
              >
                <Settings2 className="w-4 h-4 mr-2" />
                Manage Household
              </Button>
            </div>
            <HouseholdActivityFeed compact={false} />
          </div>
        </TabsContent>

        <TabsContent value="protected" className="mt-4">
          <ProtectedConfigurationsTab />
        </TabsContent>

        <TabsContent value="demo" className="mt-4">
          <DemoDataTab />
        </TabsContent>
      </Tabs>

      <HouseholdSettingsSheet
        open={householdSettingsOpen}
        onOpenChange={setHouseholdSettingsOpen}
        onAddCoOwner={() => {
          setAddProfileInitialRelationship('spouse_partner');
          setAddProfileOpen(true);
        }}
      />

      <AddProfileSheet
        open={addProfileOpen}
        onOpenChange={(v) => {
          setAddProfileOpen(v);
          if (!v) setAddProfileInitialRelationship(null);
        }}
        initialRelationship={addProfileInitialRelationship}
      />
    </div>
  );
}
