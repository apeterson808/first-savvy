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
import PrivacySafetyTab from '../components/settings/PrivacySafetyTab';

export default function UserSettings() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('tab') || 'account';
  });
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showDiscardDialog, setShowDiscardDialog] = useState(false);
  const saveHandlerRef = useRef(null);
  const referrerRef = useRef(localStorage.getItem('lastVisitedPage') || '/Dashboard');

  React.useEffect(() => {
    const handleUrlChange = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const tab = urlParams.get('tab') || 'account';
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

  const goBack = useCallback(() => {
    navigate(referrerRef.current, { replace: true });
  }, [navigate]);

  const handleClose = useCallback(() => {
    if (isDirty) {
      setShowDiscardDialog(true);
    } else {
      goBack();
    }
  }, [isDirty, goBack]);

  const handleDiscardAndClose = useCallback(() => {
    setShowDiscardDialog(false);
    goBack();
  }, [goBack]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <div className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-3 sm:px-6 py-3 sm:py-4 flex items-center gap-2 sm:gap-3">
          <div className="flex flex-col leading-none shrink-0">
            <span className="text-[9px] font-light text-slate-400 tracking-wider">FIRST</span>
            <span className="text-[20px] font-bold text-slate-900 tracking-tight leading-none">SAVVY</span>
          </div>
          <div className="w-px h-6 bg-slate-200 shrink-0" />
          <h1 className="text-base font-semibold text-slate-800">User Settings</h1>
        </div>
      </div>

      <div className="flex-1 max-w-4xl mx-auto w-full px-4 md:px-6 pt-6 pb-24">
        <PageTabs tabs={['account', 'security', 'preferences', 'notifications', 'privacy']} defaultTab="account" />

        <Tabs value={activeTab} className="w-full">
          <TabsContent value="account" className="mt-4">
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

          <TabsContent value="privacy" className="mt-4">
            <PrivacySafetyTab />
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
