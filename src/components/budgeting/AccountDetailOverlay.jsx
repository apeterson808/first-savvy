import React from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import AccountDetail from '@/pages/AccountDetail';

export default function AccountDetailOverlay({ open, onOpenChange, accountId }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] w-[95vw] h-[95vh] p-0 overflow-hidden gap-0 [&>button[data-radix-collection-item]]:hidden">
        <div className="h-full overflow-y-auto">
          <AccountDetail
            accountId={accountId}
            onNavigate={() => onOpenChange(false)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
