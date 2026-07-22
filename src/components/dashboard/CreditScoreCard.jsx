import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '../../pages/utils';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { ArrowUp, ArrowDown, Minus, Percent, Bell, Plus } from 'lucide-react';

export default function CreditScoreCard({ creditScore }) {
  const score = creditScore?.score;
  const hasData = score != null;
  const minScore = 300;
  const maxScore = 850;
  const position = hasData ? ((score - minScore) / (maxScore - minScore)) * 100 : 0;

  const getRating = (s) => {
    if (s >= 800) return 'Excellent';
    if (s >= 740) return 'Very Good';
    if (s >= 670) return 'Good';
    if (s >= 580) return 'Fair';
    return 'Poor';
  };

  const getScoreColor = (s) => {
    if (s >= 740) return 'text-green-600';
    if (s >= 670) return 'text-blue-600';
    if (s >= 580) return 'text-amber-600';
    return 'text-red-600';
  };

  return (
    <Link to={createPageUrl('CreditScore')}>
      <Card className="shadow-sm border-slate-200 hover:shadow-md hover:border-blue-300 transition-all cursor-pointer group">
        <CardHeader className="pb-2 pt-4 px-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Credit Score</p>
            <span className="text-[10px] text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">View details →</span>
          </div>
        </CardHeader>
        <CardContent className="px-4 pb-3">
          {hasData ? (
            <>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <div className={`text-3xl font-bold ${getScoreColor(score)}`}>{score}</div>
                  <div className="text-sm text-slate-600 mt-0.5">{getRating(score)}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-400">
                    {creditScore?.report_date
                      ? new Date(creditScore.report_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                      : ''}
                  </div>
                  {creditScore?.source && (
                    <div className="text-xs text-slate-500 mt-0.5">{creditScore.source}</div>
                  )}
                </div>
              </div>

              <div className="mb-2">
                <div className="relative h-2 bg-gradient-to-r from-red-500 via-yellow-500 to-green-500 rounded-full overflow-visible">
                  <div
                    className="absolute -top-1 h-4 w-2 bg-white border-2 border-slate-900 rounded-full shadow-lg"
                    style={{ left: `${position}%`, transform: 'translateX(-50%)' }}
                  />
                </div>
                <div className="flex justify-between text-xs text-slate-500 mt-1">
                  <span>{minScore}</span>
                  <span>{maxScore}</span>
                </div>
              </div>

              <div className="flex gap-2">
                {creditScore?.credit_utilization != null && (
                  <div className="flex-1 flex items-center gap-1.5 p-1.5 bg-slate-50 rounded-lg">
                    <Percent className="w-4 h-4 text-slate-600" />
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{creditScore.credit_utilization}%</div>
                      <div className="text-xs text-slate-600">Usage</div>
                    </div>
                  </div>
                )}
                <div className="flex-1 flex items-center gap-1.5 p-1.5 bg-slate-50 rounded-lg">
                  <Bell className="w-4 h-4 text-amber-500" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{creditScore?.source || 'Manual'}</div>
                    <div className="text-xs text-slate-600">Source</div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center mb-3">
                <Plus className="w-6 h-6 text-blue-500" />
              </div>
              <p className="text-sm text-slate-600 font-medium">No score yet</p>
              <p className="text-xs text-slate-400 mt-1">Click to add your credit score</p>
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
