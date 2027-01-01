import { useState } from 'react';
import { Check, X, Star, ClipboardCheck, Gift } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useQueryClient } from '@tanstack/react-query';
import { taskCompletionsAPI } from '@/api/taskCompletions';
import { rewardsAPI } from '@/api/rewards';
import { toast } from 'sonner';
import ChildAvatar from '@/components/children/ChildAvatar';
import { PICKER_ICON_MAP } from '@/components/common/AppearancePicker';

function TaskIconBubble({ task, className = 'w-8 h-8' }) {
  const IconComp = PICKER_ICON_MAP[task.icon] || ClipboardCheck;
  return (
    <div
      className={`${className} rounded-lg flex items-center justify-center flex-shrink-0`}
      style={{ backgroundColor: task.color || '#2b8179' }}
    >
      <IconComp className="w-4 h-4 text-white" />
    </div>
  );
}

// Approvals inbox: pending chore completions + star cash-in requests.
// Lives above the household calendar so it's visible on every calendar view.
export default function HouseholdApprovalsCard({
  pendingCompletions = [],
  pendingRedemptions = [],
}) {
  const queryClient = useQueryClient();
  const [processingId, setProcessingId] = useState(null);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['household-pending-completions'] });
    queryClient.invalidateQueries({ queryKey: ['household-pending-redemptions'] });
    queryClient.invalidateQueries({ queryKey: ['household-children'] });
  };

  const handleApprove = async (completion) => {
    setProcessingId(completion.id);
    try {
      await taskCompletionsAPI.approveCompletion(completion.id);
      toast.success(`Approved "${completion.tasks?.title || 'task'}"`);
      invalidate();
    } catch (err) {
      toast.error(err.message || 'Failed to approve');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (completion) => {
    setProcessingId(completion.id);
    try {
      await taskCompletionsAPI.rejectCompletion(completion.id);
      toast.success('Declined');
      invalidate();
    } catch (err) {
      toast.error(err.message || 'Failed to decline');
    } finally {
      setProcessingId(null);
    }
  };

  const handleApproveRedemption = async (redemption) => {
    setProcessingId(redemption.id);
    try {
      await rewardsAPI.approveCashIn(redemption.id);
      toast.success('Cash-in approved');
      invalidate();
    } catch (err) {
      toast.error(err.message || 'Failed to approve');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectRedemption = async (redemption) => {
    setProcessingId(redemption.id);
    try {
      await rewardsAPI.rejectCashIn(redemption.id);
      toast.success('Cash-in declined');
      invalidate();
    } catch (err) {
      toast.error(err.message || 'Failed to decline');
    } finally {
      setProcessingId(null);
    }
  };

  if (pendingCompletions.length === 0 && pendingRedemptions.length === 0) return null;

  return (
    <Card className="border border-slate-200 shadow-sm mb-4">
      <CardHeader className="pb-2 pt-4 px-5">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-[#2b8179]" />
          <span className="font-semibold text-sm text-slate-800">
            Needs your review
            <span className="ml-2 text-xs font-normal text-slate-400">
              {pendingCompletions.length + pendingRedemptions.length} pending
            </span>
          </span>
        </div>
      </CardHeader>
      <CardContent className="px-5 pb-4 space-y-2">
        {pendingCompletions.map((c) => (
          <div key={`c-${c.id}`} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 bg-slate-50/50">
            <ChildAvatar child={c.child_profiles || {}} size="sm" className="!w-8 !h-8 text-[10px] shadow-none" />
            <TaskIconBubble task={c.tasks || {}} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">
                {c.child_profiles?.display_name || c.child_profiles?.child_name || 'Kid'} · {c.tasks?.title || 'Task'}
              </p>
              {(c.note || c.submission_notes) && (
                <p className="text-xs text-slate-500 truncate">{c.note || c.submission_notes}</p>
              )}
            </div>
            <span className="flex items-center gap-0.5 text-xs font-semibold text-amber-600 flex-shrink-0">
              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
              {c.stars_earned}
            </span>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <Button
                size="icon" variant="outline"
                className="h-8 w-8 border-green-200 text-green-600 hover:bg-green-50 hover:text-green-700"
                disabled={processingId === c.id}
                onClick={() => handleApprove(c)}
              >
                <Check className="w-4 h-4" />
              </Button>
              <Button
                size="icon" variant="outline"
                className="h-8 w-8 border-red-200 text-red-500 hover:bg-red-50 hover:text-red-600"
                disabled={processingId === c.id}
                onClick={() => handleReject(c)}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ))}
        {pendingRedemptions.map((r) => (
          <div key={`r-${r.id}`} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 bg-slate-50/50">
            <ChildAvatar child={r.child_profiles || {}} size="sm" className="!w-8 !h-8 text-[10px] shadow-none" />
            <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
              <Gift className="w-4 h-4 text-amber-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">
                {r.child_profiles?.display_name || r.child_profiles?.child_name || 'Kid'} · cash-in
              </p>
              <p className="text-xs text-slate-500 truncate">
                {r.notes || r.item_name || 'Reward'}
                {r.metadata?.stars_spent ? ` · ${r.metadata.stars_spent} stars` : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <Button
                size="icon" variant="outline"
                className="h-8 w-8 border-green-200 text-green-600 hover:bg-green-50 hover:text-green-700"
                disabled={processingId === r.id}
                onClick={() => handleApproveRedemption(r)}
              >
                <Check className="w-4 h-4" />
              </Button>
              <Button
                size="icon" variant="outline"
                className="h-8 w-8 border-red-200 text-red-500 hover:bg-red-50 hover:text-red-600"
                disabled={processingId === r.id}
                onClick={() => handleRejectRedemption(r)}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
