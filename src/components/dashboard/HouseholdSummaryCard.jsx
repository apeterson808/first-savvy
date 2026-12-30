import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Users, ChevronRight } from 'lucide-react';
import { useProfile, usePlanMode } from '@/contexts/ProfileContext';

export default function HouseholdSummaryCard() {
  const navigate = useNavigate();
  const { activeProfile } = useProfile();
  const { householdEnabled, isMoneyPlan } = usePlanMode();

  if (!isMoneyPlan || householdEnabled === false) return null;

  return (
    <Card
      className="shadow-sm border-slate-200 hover:shadow-md hover:border-[#2b8179]/40 transition-all cursor-pointer"
      onClick={() => navigate('/Family')}
    >
      <CardContent className="pt-5 pb-5 px-5 flex items-center gap-4">
        <div className="w-11 h-11 rounded-xl bg-[#2b8179]/10 flex items-center justify-center shrink-0">
          <Users className="w-6 h-6 text-[#2b8179]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900">
            {activeProfile?.household_name || 'Family'}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Today's events, meals, chores and star standings
          </p>
        </div>
        <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
      </CardContent>
    </Card>
  );
}
