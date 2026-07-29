import React, { useState } from 'react';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { PageTabs } from '@/components/common/PageTabs';
import { Button } from '@/components/ui/button';
import ProtectedConfigurationsTab from '../components/settings/ProtectedConfigurationsTab';
import PrivacySafetyTab from '../components/settings/PrivacySafetyTab';
import HouseholdActivityFeed from '../components/dashboard/HouseholdActivityFeed';
import AccountingPeriodsTab from '../components/settings/AccountingPeriodsTab';
import HouseholdSettingsSheet from '../components/common/HouseholdSettingsSheet';
import AddProfileSheet from '../components/profiles/AddProfileSheet';
import { Settings2 } from 'lucide-react';

export default function Settings() {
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

      <PageTabs tabs={['periods', 'household', 'protected', 'privacy']} defaultTab="periods" />

      <Tabs value={activeTab} className="w-full">
        <TabsContent value="periods" className="mt-4">
          <AccountingPeriodsTab />
        </TabsContent>

        <TabsContent value="household" className="mt-4">
          <div className="max-w-2xl">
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

        <TabsContent value="privacy" className="mt-4">
          <PrivacySafetyTab />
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
