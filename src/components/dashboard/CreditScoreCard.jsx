import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '../../pages/utils';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { CreditCard, ArrowRight } from 'lucide-react';

export default function CreditScoreCard() {
  return (
    <Link to={createPageUrl('CreditScore')}>
      <Card className="shadow-sm border-slate-200 hover:shadow-md hover:border-blue-300 transition-all cursor-pointer group">
        <CardHeader className="pb-2 pt-4 px-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Credit Score</p>
            <span className="text-[10px] text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">Learn more →</span>
          </div>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <div className="flex flex-col items-center justify-center py-4 text-center">
            <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center mb-3">
              <CreditCard className="w-6 h-6 text-blue-500" />
            </div>
            <p className="text-sm font-semibold text-slate-700">Coming Soon</p>
            <p className="text-xs text-slate-400 mt-1 max-w-[200px]">
              Credit score monitoring via API integration is on the way
            </p>
            <span className="inline-flex items-center gap-1 text-xs text-blue-600 font-medium mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
              Learn more <ArrowRight className="w-3 h-3" />
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
