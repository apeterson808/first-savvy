import React, { useMemo, useEffect, useRef } from 'react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import AccountDetail from '@/pages/AccountDetail';

function NavigationWatcher({ onClose }) {
  const location = useLocation();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const accountPattern = /^\/Banking\/account\//;
    const budgetCategoryPattern = /^\/Budgeting\/category\//;
    if (!accountPattern.test(location.pathname) && !budgetCategoryPattern.test(location.pathname)) {
      onCloseRef.current();
    }
  }, [location.pathname]);

  return null;
}

export default function AccountDetailOverlay({ open, onOpenChange, accountId }) {
  const initialEntries = useMemo(
    () => accountId ? [`/Banking/account/${accountId}?returnTo=budgeting`] : ['/Budgeting'],
    [accountId]
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] w-[95vw] h-[95vh] p-0 overflow-hidden gap-0 [&>button[data-radix-collection-item]]:hidden">
        <div className="h-full overflow-y-auto">
          {accountId ? (
            <MemoryRouter key={accountId} initialEntries={initialEntries} initialIndex={0}>
              <NavigationWatcher onClose={() => onOpenChange(false)} />
              <Routes>
                <Route path="/Banking/account/:id" element={<AccountDetail />} />
                <Route path="/Budgeting/category/:id" element={<AccountDetail />} />
              </Routes>
            </MemoryRouter>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              Account details are unavailable for this category.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}


export default AccountDetailOverlay