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
    () => [`/Banking/account/${accountId}?returnTo=budgeting`],
    [accountId]
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] w-[95vw] h-[95vh] p-0 overflow-hidden gap-0 [&>button[data-radix-collection-item]]:hidden">
        <div className="h-full overflow-y-auto">
          <MemoryRouter initialEntries={initialEntries} initialIndex={0}>
            <NavigationWatcher onClose={() => onOpenChange(false)} />
            <Routes>
              <Route path="/Banking/account/:id" element={<AccountDetail />} />
              <Route path="/Budgeting/category/:id" element={<AccountDetail />} />
            </Routes>
          </MemoryRouter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
