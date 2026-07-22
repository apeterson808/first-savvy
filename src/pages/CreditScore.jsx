import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { CreditCard, Sparkles, Lock, TrendingUp, Bell } from 'lucide-react';

export default function CreditScore() {
  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Credit Score</h1>
        <p className="text-sm text-slate-500 mt-1">Credit score monitoring is coming soon</p>
      </div>

      {/* Coming Soon Hero */}
      <Card className="shadow-sm border-slate-200 overflow-hidden">
        <CardContent className="pt-10 pb-10 px-6 text-center">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center mx-auto mb-6">
            <CreditCard className="w-10 h-10 text-blue-500" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-3">Coming Soon</h2>
          <p className="text-slate-500 max-w-lg mx-auto mb-2">
            We're building a secure API integration that will automatically pull your credit score
            from major credit bureaus, so you can monitor your score over time without manual entry.
          </p>
          <p className="text-slate-500 max-w-lg mx-auto">
            Your credit score is personal to you — not shared across your household profile — so each
            user will see their own score and history.
          </p>
        </CardContent>
      </Card>

      {/* Feature Preview */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="shadow-sm border-slate-200">
          <CardContent className="pt-5 pb-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5 text-blue-500" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-800 text-sm">Score Tracking</h3>
                <p className="text-sm text-slate-500 mt-1">
                  Visualize your score trend over time with interactive charts and rating breakdowns.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200">
          <CardContent className="pt-5 pb-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5 text-amber-500" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-800 text-sm">Change Alerts</h3>
                <p className="text-sm text-slate-500 mt-1">
                  Get notified when your score changes, with context on what may have caused the shift.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200">
          <CardContent className="pt-5 pb-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-green-500" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-800 text-sm">Bank-Level Security</h3>
                <p className="text-sm text-slate-500 mt-1">
                  Scores are fetched securely via API and tied to your individual user account, never shared.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200">
          <CardContent className="pt-5 pb-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-purple-500" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-800 text-sm">Per-User Scoring</h3>
                <p className="text-sm text-slate-500 mt-1">
                  Each household member sees their own score independently — co-owners aren't merged.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
