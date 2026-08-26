/* eslint-disable react/prop-types */
import { useState, useEffect, useCallback } from 'react';
import { Gift, Users, TrendingUp } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { adminGetReferralStats } from '@/api/admin';
import { toast } from 'sonner';

function StatCard({ label, value, icon: Icon, color }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</p>
            <p className={`text-2xl font-bold mt-1 ${color || 'text-slate-900'}`}>{value}</p>
          </div>
          {Icon && (
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-slate-100">
              <Icon className="w-5 h-5 text-slate-400" />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function ReferralsTab() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await adminGetReferralStats();
      setStats(data);
    } catch (err) {
      toast.error('Failed to load referral stats: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <p className="text-slate-500 p-4">Loading referral stats...</p>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatCard label="Total Referrals" value={stats?.total_referrals || 0} icon={Gift} />
        <StatCard label="Registered" value={stats?.registered_count || 0} icon={Users} color="text-green-600" />
        <StatCard label="Active" value={stats?.active_count || 0} icon={TrendingUp} color="text-teal-600" />
        <StatCard label="Churned" value={stats?.churned_count || 0} icon={Users} color="text-red-600" />
        <StatCard label="Unique Referrers" value={stats?.unique_referrers || 0} icon={Users} color="text-blue-600" />
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-teal-50 border border-teal-200">
              <Gift className="w-5 h-5 text-teal-600" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Referral Program</h3>
              <p className="text-sm text-slate-500">
                Track who referred whom. Click any user in the Users tab to see their referral chain.
              </p>
            </div>
          </div>
          <p className="text-sm text-slate-400">
            Rewards (free months, credits) will be added here when the paid subscription system launches.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
