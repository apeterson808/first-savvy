import React, { useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { PageTabs } from '@/components/common/PageTabs';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Loader2 } from 'lucide-react';
import ProfileTab from '../components/settings/ProfileTab';
import SecurityTab from '../components/settings/SecurityTab';
import PreferencesTab from '../components/settings/PreferencesTab';
import NotificationsTab from '../components/settings/NotificationsTab';

export default function UserSettings() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('tab') || 'profile';
  });
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showDiscardDialog, setShowDiscardDialog] = useState(false);
  const saveHandlerRef = useRef(null);

  React.useEffect(() => {
    const handleUrlChange = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const tab = urlParams.get('tab') || 'profile';
      setActiveTab(tab);
    };

    const interval = setInterval(handleUrlChange, 100);
    window.addEventListener('popstate', handleUrlChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener('popstate', handleUrlChange);
    };
  }, []);

  const registerSaveHandler = useCallback((fn) => {
    saveHandlerRef.current = fn;
  }, []);

  const handleSave = useCallback(async () => {
    if (saveHandlerRef.current) {
      await saveHandlerRef.current();
    }
  }, []);

  const handleClose = useCallback(() => {
    if (isDirty) {
      setShowDiscardDialog(true);
    } else {
      navigate('/Dashboard');
    }
  }, [isDirty, navigate]);

  const handleDiscardAndClose = useCallback(() => {
    setShowDiscardDialog(false);
    navigate('/Dashboard');
  }, [navigate]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-10 bg-white border-b border-slate-200 px-4 md:px-6 py-3">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-xl font-semibold text-slate-800">User Settings</h1>
        </div>
      </header>

      <div className="flex-1 max-w-4xl mx-auto w-full px-4 md:px-6 pt-6 pb-24">
        <PageTabs tabs={['profile', 'security', 'preferences', 'notifications']} defaultTab="profile" />

        <Tabs value={activeTab} className="w-full">
          <TabsContent value="profile" className="mt-4">
            <ProfileTab
              onDirtyChange={setIsDirty}
              onSavingChange={setIsSaving}
              registerSaveHandler={registerSaveHandler}
            />
          </TabsContent>

          <TabsContent value="security" className="mt-4">
            <SecurityTab
              onDirtyChange={setIsDirty}
              onSavingChange={setIsSaving}
              registerSaveHandler={registerSaveHandler}
            />
          </TabsContent>

          <TabsContent value="preferences" className="mt-4">
            <PreferencesTab
              onDirtyChange={setIsDirty}
              onSavingChange={setIsSaving}
              registerSaveHandler={registerSaveHandler}
            />
          </TabsContent>

          <TabsContent value="notifications" className="mt-4">
            <NotificationsTab
              onDirtyChange={setIsDirty}
              onSavingChange={setIsSaving}
              registerSaveHandler={registerSaveHandler}
            />
          </TabsContent>
        </Tabs>
      </div>

      <footer className="fixed bottom-0 left-0 right-0 z-20 bg-white border-t border-slate-200 px-4 md:px-6 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-end gap-3">
          <Button variant="outline" onClick={handleClose}>
            {isDirty ? 'Close without saving' : 'Close'}
          </Button>
          <Button
            onClick={handleSave}
            disabled={!isDirty || isSaving}
            className="min-w-28"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              'Save'
            )}
          </Button>
        </div>
      </footer>

      <AlertDialog open={showDiscardDialog} onOpenChange={setShowDiscardDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription>
              You have unsaved changes that will be lost if you close without saving.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction onClick={handleDiscardAndClose}>
              Discard changes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
