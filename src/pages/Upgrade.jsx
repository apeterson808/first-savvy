import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { firstsavvy } from '@/api/firstsavvyClient';
import { useProfile, usePlanMode } from '@/contexts/ProfileContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Wallet, BarChart3, TrendingUp, Check, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

const FEATURES = [
  { icon: Wallet, title: 'Accounts', description: 'Connect banks, cards, and wallets — everything in one place.' },
  { icon: BarChart3, title: 'Budgeting', description: 'Plan spending, track categories, and stay on target.' },
  { icon: TrendingUp, title: 'Net Worth & Investments', description: 'See your whole financial picture grow over time.' },
  { icon: Sparkles, title: 'More coming', description: 'Credit score, estate planning, and more on the way.' },
];

export default function Upgrade() {
  const navigate = useNavigate();
  const { activeProfile, refreshProfiles } = useProfile();
  const { isMoneyPlan, previewFamilyMode } = usePlanMode();
  const [submitting, setSubmitting] = useState(false);

  const getMoneyBeta = async () => {
    if (!activeProfile?.id) return;
    setSubmitting(true);
    try {
      const { error } = await firstsavvy
        .from('profiles')
        .update({ plan: 'money' })
        .eq('id', activeProfile.id);

      if (error) throw error;

      toast.success('Welcome to First Savvy Money — free during beta!');
      await refreshProfiles();
      navigate('/dashboard');
    } catch (err) {
      toast.error('Could not activate Money. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-10">
      <div className="max-w-2xl w-full">
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-[#2b8179]/10 flex items-center justify-center mx-auto mb-5">
            <Sparkles className="w-7 h-7 text-[#2b8179]" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900">First Savvy Money</h1>
          <p className="text-sm text-slate-500 mt-2">
            The full financial toolkit for your household — on top of everything in Family.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <Card key={title} className="shadow-sm border-slate-200">
              <CardContent className="p-5 flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-slate-600" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                    {title}
                    {title === 'More coming' && (
                      <span className="text-[10px] uppercase tracking-wide font-medium text-slate-400">soon</span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{description}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="shadow-sm border-slate-200 mb-6">
          <CardContent className="p-6 text-center">
            <p className="text-sm font-medium text-slate-900">
              Pricing: <span className="text-[#2b8179] font-semibold">Free during beta</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Lock in beta access now — pricing will be announced later.
            </p>
            {isMoneyPlan ? (
              <div className="mt-5 flex flex-col items-center gap-2">
                <p className="text-sm font-medium text-[#2b8179] flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  {previewFamilyMode
                    ? "You're on Money — switch back from Family Mode to use it."
                    : 'Your household already has First Savvy Money.'}
                </p>
                <Button variant="outline" onClick={() => navigate('/dashboard')}>
                  Back to Dashboard
                </Button>
              </div>
            ) : (
              <Button
                onClick={getMoneyBeta}
                disabled={submitting}
                className="mt-5 bg-[#2b8179] hover:bg-[#236e67] text-white"
                size="lg"
              >
                {submitting ? 'Activating…' : 'Get Money Beta'}
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
