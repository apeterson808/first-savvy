import { useState } from 'react';
import {
  UtensilsCrossed, ListTodo, Check, X, Star, ClipboardCheck, Gift,
  CalendarDays, Clock, Plus, ArrowRight,
} from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { taskCompletionsAPI } from '@/api/taskCompletions';
import { rewardsAPI } from '@/api/rewards';
import { toast } from 'sonner';
import ChildAvatar from '@/components/children/ChildAvatar';
import { PICKER_ICON_MAP } from '@/components/common/AppearancePicker';
import { AwardStarsDialog } from '@/components/children/AwardStarsDialog';
import HouseholdActivityFeed from '@/components/dashboard/HouseholdActivityFeed';

function TaskIconBubble({ task, className = 'w-9 h-9' }) {
  const IconComp = PICKER_ICON_MAP[task.icon] || ListTodo;
  return (
    <div
      className={`${className} rounded-lg flex items-center justify-center flex-shrink-0`}
      style={{ backgroundColor: task.color || '#52A5CE' }}
    >
      <IconComp className="w-4 h-4 text-white" />
    </div>
  );
}

function SectionHeader({ icon: Icon, title, action, onAction }) {
  return (
    <div className="flex items-center justify-between mb-2">
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4 text-slate-500" />
        <span className="font-semibold text-sm text-slate-800">{title}</span>
      </div>
      {action && (
        <Button variant="link" size="sm" className="text-xs p-0 h-auto text-[#2b8179]" onClick={onAction}>
          {action}
        </Button>
      )}
    </div>
  );
}

const MEAL_TYPE_ORDER = ['breakfast', 'lunch', 'dinner', 'snack'];
const MEAL_LABELS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };

export default function HouseholdTodayPanel({
  children: kids = [],
  tasks = [],
  events = [],
  meals = [],
  pendingCompletions = [],
  pendingRedemptions = [],
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [awardTarget, setAwardTarget] = useState(null);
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

  const handleAward = async (stars, note) => {
    if (!awardTarget) return;
    try {
      await taskCompletionsAPI.awardStarsDirectly(awardTarget.id, stars, note);
      toast.success(`Awarded ${stars} star${stars !== 1 ? 's' : ''} to ${awardTarget.display_name || awardTarget.child_name}`);
      invalidate();
    } catch (err) {
      toast.error(err.message || 'Failed to award stars');
    }
  };

  const hasApprovals = pendingCompletions.length > 0 || pendingRedemptions.length > 0;
  const isEmptyDay = !hasApprovals && events.length === 0 && meals.length === 0 && tasks.length === 0;

  return (
    <div className="space-y-5">
      {/* Approvals — the action center */}
      {hasApprovals && (
        <Card className="border border-slate-200 shadow-sm">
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
                <TaskIconBubble task={c.tasks || {}} className="w-8 h-8" />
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
      )}

      {/* Star standings */}
      {kids.length > 0 && (
        <div>
          <SectionHeader icon={Star} title="Star standings" />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {kids.map((kid) => (
              <Card key={kid.id} className="border border-slate-200 shadow-sm">
                <CardContent className="px-4 py-3 flex items-center gap-3">
                  <ChildAvatar child={kid} size="sm" className="!w-9 !h-9 text-[10px] shadow-none" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {kid.display_name || kid.child_name}
                    </p>
                    <p className="text-xs text-amber-600 font-semibold flex items-center gap-1">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      {kid.stars_balance || 0}
                      {(kid.stars_pending || 0) > 0 && (
                        <span className="text-slate-400 font-normal">· {kid.stars_pending} pending</span>
                      )}
                    </p>
                  </div>
                  <Button
                    variant="ghost" size="icon"
                    className="ml-auto h-7 w-7 text-slate-400 hover:text-amber-600 flex-shrink-0"
                    title={`Award stars to ${kid.display_name || kid.child_name}`}
                    onClick={() => setAwardTarget(kid)}
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Today's schedule */}
      <Card className="border border-slate-200 shadow-sm">
        <CardHeader className="pb-2 pt-4 px-5">
          <SectionHeader
            icon={CalendarDays}
            title="Today's events"
            action={events.length === 0 ? 'Add event' : undefined}
            onAction={() => navigate('/Family?tab=calendar')}
          />
        </CardHeader>
        <CardContent className="px-5 pb-4">
          {events.length === 0 ? (
            <p className="text-sm text-slate-400 py-2">Nothing scheduled today</p>
          ) : (
            <div className="space-y-2">
              {events.map((e) => (
                <div key={e.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-50">
                  <div className="w-1 h-8 rounded-full flex-shrink-0" style={{ backgroundColor: e.color || '#3b82f6' }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{e.title}</p>
                    {e.assigned_to_child_id && e.child_profiles && (
                      <p className="text-xs text-slate-400">{e.child_profiles.child_name || e.child_profiles.display_name}</p>
                    )}
                  </div>
                  {e.start_time && (
                    <span className="text-xs text-slate-500 flex items-center gap-1 flex-shrink-0">
                      <Clock className="w-3 h-3" />
                      {e.start_time}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Today's meals */}
      <Card className="border border-slate-200 shadow-sm">
        <CardHeader className="pb-2 pt-4 px-5">
          <SectionHeader
            icon={UtensilsCrossed}
            title="Today's meals"
            action={meals.length === 0 ? 'Plan a meal' : undefined}
            onAction={() => navigate('/Family?tab=calendar')}
          />
        </CardHeader>
        <CardContent className="px-5 pb-4">
          {meals.length === 0 ? (
            <p className="text-sm text-slate-400 py-2">No meals planned today</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {meals
                .slice()
                .sort((a, b) => MEAL_TYPE_ORDER.indexOf(a.meal_type) - MEAL_TYPE_ORDER.indexOf(b.meal_type))
                .map((m) => (
                  <div key={m.id} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-100">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      {MEAL_LABELS[m.meal_type] || m.meal_type}
                    </span>
                    <span className="text-sm text-slate-800">
                      {m.custom_meal_name || m.meal_recipes?.name || 'Meal'}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Today's chores */}
      {tasks.length > 0 && (
        <Card className="border border-slate-200 shadow-sm">
          <CardHeader className="pb-2 pt-4 px-5">
            <SectionHeader
              icon={ListTodo}
              title="Today's chores"
              action="All tasks"
              onAction={() => navigate('/Family?tab=tasks')}
            />
          </CardHeader>
          <CardContent className="px-5 pb-4">
            <div className="space-y-2">
              {tasks.map((t) => (
                <div key={t.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-50">
                  <TaskIconBubble task={t} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{t.title}</p>
                    <div className="flex items-center gap-1 mt-0.5">
                      {(t.assignments || []).slice(0, 4).map((a) => {
                        const kid = kids.find(k => k.id === a.child_profile_id);
                        return kid ? (
                          <ChildAvatar key={a.child_profile_id} child={kid} size="sm" className="!w-5 !h-5 text-[8px] shadow-none" />
                        ) : null;
                      })}
                    </div>
                  </div>
                  <span className="flex items-center gap-0.5 text-xs font-semibold text-amber-600 flex-shrink-0">
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                    {t.star_reward || 1}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {isEmptyDay && (
        <Card className="border-dashed border-2 border-slate-200 bg-white/60">
          <CardContent className="py-10 text-center">
            <Star className="w-8 h-8 text-slate-200 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-500">A clear day</p>
            <p className="text-xs text-slate-400 mt-1">
              Events, meals, and chores show up here as your family adds them
            </p>
          </CardContent>
        </Card>
      )}

      {/* Household activity */}
      <HouseholdActivityFeed compact />

      <AwardStarsDialog
        open={!!awardTarget}
        onOpenChange={(open) => { if (!open) setAwardTarget(null); }}
        onAward={handleAward}
        childName={awardTarget?.display_name || awardTarget?.child_name || ''}
      />
    </div>
  );
}
