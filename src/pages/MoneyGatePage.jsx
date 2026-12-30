import { useNavigate } from 'react-router-dom';
import { Lock, ArrowRight, Sparkles, BarChart3, Wallet, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePlanMode } from '@/contexts/ProfileContext';

const FEATURES = [
  { icon: Wallet, title: 'Accounts', description: 'Track every bank, card, and wallet in one place' },
  { icon: BarChart3, title: 'Budgeting', description: 'Plan spending and see where your money goes' },
  { icon: TrendingUp, title: 'Net Worth & Investments', description: 'Watch your whole financial picture grow' },
];

export default function MoneyGatePage({ pageName }) {
  const navigate = useNavigate();
  const { isMoneyPlan, previewFamilyMode, setPreviewFamilyMode } = usePlanMode();
  const isPreview = isMoneyPlan && previewFamilyMode;

  return (
    <div className="px-4 md:px-6 pt-2 pb-4 md:pb-6">
      <div className="max-w-xl mx-auto py-10 text-center">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-5">
          <Lock className="w-7 h-7 text-slate-600" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">
          {pageName ? `${pageName} is part of First Savvy Money` : 'Part of First Savvy Money'}
        </h1>
        <p className="text-sm text-slate-500 mt-2 leading-relaxed max-w-md mx-auto">
          {isPreview
            ? "You're previewing the free Family plan. Switch back to Money Mode to use this feature — nothing is lost, it's just hidden while previewing."
            : "First Savvy Money adds the full financial toolkit for your household — budgeting, accounts, net worth, and more, all in one place."}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-8 text-left">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div key={title} className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center mb-3">
                <Icon className="w-5 h-5 text-slate-600" />
              </div>
              <p className="font-semibold text-sm text-slate-900">{title}</p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">{description}</p>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-center gap-3 mt-8 flex-wrap">
          {isPreview ? (
            <>
              <Button
                onClick={() => setPreviewFamilyMode(false)}
                className="bg-[#2b8179] hover:bg-[#236e67] text-white"
              >
                Back to Money Mode
              </Button>
              <Button variant="outline" onClick={() => navigate('/dashboard')}>
                Continue previewing
              </Button>
            </>
          ) : (
            <>
              <Button
                onClick={() => navigate('/upgrade')}
                className="bg-[#2b8179] hover:bg-[#236e67] text-white"
              >
                <Sparkles className="w-4 h-4 mr-2" />
                Upgrade to Money
              </Button>
              <Button variant="outline" onClick={() => navigate('/dashboard')}>
                <ArrowRight className="w-4 h-4 mr-2" />
                Back to Dashboard
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
