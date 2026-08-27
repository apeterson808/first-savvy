/* eslint-disable react/prop-types */
import { useState, useEffect, useCallback } from 'react';
import { Search, Trash2, Mail, Gift, Users, Calendar, Phone, MapPin, Briefcase, Home, FileText, DollarSign, Hash, Clock, User as UserIcon, X, TrendingUp } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, AreaChart, Area, XAxis, YAxis, CartesianGrid, Sector } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { adminListUsers, adminGetUserStats, adminUpdateUserAccessLevel, adminDeleteUser, adminGetUserDetail } from '@/api/admin';
import { adminListReferralsForUser, adminGetReferrerForUser } from '@/api/referrals';
import { toast } from 'sonner';

const LEVEL_COLORS = {
  admin: 'bg-blue-100 text-blue-800 border-blue-200',
  free: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  subscription: 'bg-amber-100 text-amber-800 border-amber-200',
  no_access: 'bg-red-100 text-red-800 border-red-200',
};

const LEVEL_HEX = {
  admin: '#52A5CE',
  free: '#AACC96',
  subscription: '#EFCE7B',
  no_access: '#EF6F3C',
};

const LEVEL_LABELS = {
  admin: 'Admin',
  free: 'Free',
  subscription: 'Subscription',
  no_access: 'No Access',
};

const TIME_RANGES = [
  { key: 'all', label: 'All Time' },
  { key: '1y', label: '1 Year' },
  { key: '6m', label: '6 Months' },
  { key: '3m', label: '3 Months' },
  { key: '1m', label: '1 Month' },
];

function AccessLevelCard({ stats, activeFilter, onFilter }) {
  const [hoverIndex, setHoverIndex] = useState(null);

  const data = [
    { name: 'free', value: stats?.free_count || 0, color: LEVEL_HEX.free },
    { name: 'subscription', value: stats?.subscription_count || 0, color: LEVEL_HEX.subscription },
    { name: 'admin', value: stats?.admin_count || 0, color: LEVEL_HEX.admin },
    { name: 'no_access', value: stats?.no_access_count || 0, color: LEVEL_HEX.no_access },
  ].filter(d => d.value > 0);

  const total = data.reduce((sum, d) => sum + d.value, 0);
  const activeCount = stats?.active_last_30_days || 0;
  const newCount = stats?.new_this_month || 0;

  const renderActiveShape = (props) => {
    const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
    return (
      <g>
        <Sector
          cx={cx}
          cy={cy}
          innerRadius={innerRadius - 2}
          outerRadius={outerRadius + 6}
          startAngle={startAngle}
          endAngle={endAngle}
          fill={fill}
          cornerRadius={5}
        />
      </g>
    );
  };

  const hoveredItem = hoverIndex !== null ? data[hoverIndex] : null;
  const hoveredPct = hoveredItem ? ((hoveredItem.value / total) * 100).toFixed(1) : null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold text-slate-700">User Breakdown</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex items-center gap-6">
          <div className="relative w-36 h-36 shrink-0" onMouseLeave={() => setHoverIndex(null)}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius={42}
                  outerRadius={56}
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={2}
                  cornerRadius={5}
                  dataKey="value"
                  activeIndex={hoverIndex}
                  activeShape={renderActiveShape}
                  onMouseEnter={(_, index) => setHoverIndex(index)}
                  onClick={(_, index) => {
                    const entry = data[index];
                    if (entry) onFilter(activeFilter === entry.name ? null : entry.name);
                  }}
                >
                  {data.map((entry, index) => (
                    <Cell
                      key={entry.name}
                      fill={entry.color}
                      opacity={hoverIndex === null || hoverIndex === index ? 1 : 0.4}
                      style={{ cursor: 'pointer', transition: 'opacity 0.2s' }}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              {hoveredItem ? (
                <>
                  <span className="text-2xl font-bold text-slate-900">{hoveredItem.value}</span>
                  <span className="text-[10px] font-medium" style={{ color: hoveredItem.color }}>{LEVEL_LABELS[hoveredItem.name]}</span>
                  <span className="text-[10px] text-slate-400">{hoveredPct}%</span>
                </>
              ) : (
                <>
                  <span className="text-3xl font-bold text-slate-800">{total}</span>
                  <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wide">Total</span>
                </>
              )}
            </div>
          </div>
          <div className="flex-1 space-y-1.5">
            {data.map((d) => (
              <button
                key={d.name}
                onClick={() => onFilter(activeFilter === d.name ? null : d.name)}
                onMouseEnter={() => setHoverIndex(data.findIndex(x => x.name === d.name))}
                onMouseLeave={() => setHoverIndex(null)}
                className={`flex items-center justify-between w-full rounded-lg px-3 py-2 text-sm transition-all ${activeFilter === d.name ? 'bg-slate-100 ring-1 ring-slate-200 font-semibold' : 'hover:bg-slate-50'}`}
              >
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }} />
                  {LEVEL_LABELS[d.name]}
                </span>
                <span className="text-slate-700 tabular-nums font-medium">{d.value}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-3">
          <div className="text-center">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Active (30d)</p>
            <p className="text-xl font-bold mt-0.5" style={{ color: '#25533F' }}>{activeCount}</p>
          </div>
          <div className="text-center">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">New This Month</p>
            <p className="text-xl font-bold mt-0.5" style={{ color: '#52A5CE' }}>{newCount}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function GrowthChartCard({ users, timeRange, onTimeRangeChange }) {
  const [chartData, setChartData] = useState([]);

  useEffect(() => {
    if (!users.length) { setChartData([]); return; }

    const now = new Date();
    let startDate;
    switch (timeRange) {
      case '1m': startDate = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate()); break;
      case '3m': startDate = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate()); break;
      case '6m': startDate = new Date(now.getFullYear(), now.getMonth() - 6, now.getDate()); break;
      case '1y': startDate = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()); break;
      default: startDate = null;
    }

    const sortedUsers = [...users]
      .filter(u => u.created_at)
      .map(u => ({ ...u, createdDate: new Date(u.created_at) }))
      .sort((a, b) => a.createdDate - b.createdDate);

    let buckets;
    if (timeRange === '1m') {
      buckets = [];
      const d = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
      while (d <= now) {
        buckets.push({ date: new Date(d), label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), count: 0 });
        d.setDate(d.getDate() + 1);
      }
    } else if (timeRange === '3m' || timeRange === '6m') {
      buckets = [];
      const d = new Date(now.getFullYear(), now.getMonth() - (timeRange === '3m' ? 3 : 6), 1);
      while (d <= now) {
        buckets.push({ date: new Date(d), label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }), count: 0 });
        d.setMonth(d.getMonth() + 1);
      }
    } else {
      buckets = [];
      const earliest = sortedUsers.length > 0 ? sortedUsers[0].createdDate : now;
      const start = new Date(earliest.getFullYear(), earliest.getMonth(), 1);
      const d = new Date(start);
      while (d <= now) {
        buckets.push({ date: new Date(d), label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }), count: 0 });
        d.setMonth(d.getMonth() + 1);
      }
    }

    let cumulative = 0;
    let userIdx = 0;
    for (const bucket of buckets) {
      while (userIdx < sortedUsers.length && sortedUsers[userIdx].createdDate <= bucket.date) {
        cumulative++;
        userIdx++;
      }
      bucket.count = cumulative;
    }

    if (buckets.length === 0) {
      buckets.push({ date: now, label: now.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }), count: users.length });
    }

    setChartData(buckets);
  }, [users, timeRange]);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-500" />
            User Growth
          </CardTitle>
          <div className="flex gap-1">
            {TIME_RANGES.map(r => (
              <button
                key={r.key}
                onClick={() => onTimeRangeChange(r.key)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${timeRange === r.key ? 'bg-slate-800 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="growthGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              minTickGap={30}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{ fontSize: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}
              labelStyle={{ fontWeight: 600 }}
              formatter={(value) => [`${value} users`, 'Total Users']}
            />
            <Area
              type="monotone"
              dataKey="count"
              stroke="#3b82f6"
              strokeWidth={2.5}
              fill="url(#growthGradient)"
              dot={false}
              activeDot={{ r: 5, fill: '#3b82f6' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

function DetailRow({ icon: Icon, label, value }) {
  const display = value || '—';
  return (
    <div className="flex items-start gap-3 py-2">
      <Icon className="h-4 w-4 shrink-0 text-slate-400 mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
        <p className="text-sm text-slate-800 mt-0.5 break-words">{display}</p>
      </div>
    </div>
  );
}

function formatDate(value, opts) {
  if (!value) return null;
  return new Date(value).toLocaleDateString('en-US', opts || { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatDateTime(value) {
  if (!value) return null;
  return new Date(value).toLocaleString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: 'numeric', minute: '2-digit',
  });
}

function UserDetailDialog({ user, open, onOpenChange, onDeleteUser }) {
  const [detail, setDetail] = useState(null);
  const [referrals, setReferrals] = useState([]);
  const [referrer, setReferrer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [showDeleteField, setShowDeleteField] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [d, refs, refBy] = await Promise.all([
        adminGetUserDetail(user.id),
        adminListReferralsForUser(user.id),
        adminGetReferrerForUser(user.id),
      ]);
      setDetail(d);
      setReferrals(refs || []);
      setReferrer(refBy || null);
    } catch {
      setDetail(null);
      setReferrals([]);
      setReferrer(null);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (open) { loadDetail(); setDeleteConfirm(''); setShowDeleteField(false); }
  }, [open, loadDetail]);

  if (!user) return null;

  const handleDelete = async () => {
    if (deleteConfirm !== detail?.email) return;
    await onDeleteUser?.(user.id);
    onOpenChange(false);
  };

  const dobStr = detail?.date_of_birth ? formatDate(detail.date_of_birth) : null;
  const createdStr = detail?.created_at ? formatDateTime(detail.created_at) : null;
  const lastSignInStr = detail?.last_sign_in_at ? formatDateTime(detail.last_sign_in_at) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserIcon className="w-5 h-5 text-slate-400" />
            {detail?.display_name || user.display_name || 'User'}
          </DialogTitle>
          <DialogDescription className="flex items-center gap-2">
            <Mail className="w-3.5 h-3.5" />
            {detail?.email || user.email}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <p className="text-slate-500 text-sm py-6 text-center">Loading user details...</p>
        ) : !detail ? (
          <p className="text-slate-500 text-sm py-6 text-center">Could not load user details.</p>
        ) : (
          <div className="space-y-5">
            {/* Account Overview */}
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-sm font-semibold text-slate-700 mb-3">Account Overview</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                <DetailRow icon={Hash} label="Referral Code" value={detail.referral_code} />
                <DetailRow icon={UserIcon} label="Access Level" value={
                  <Badge className={LEVEL_COLORS[detail.access_level] || LEVEL_COLORS.free} variant="outline">
                    {detail.access_level}
                  </Badge>
                } />
                <DetailRow icon={Calendar} label="Account Created" value={createdStr} />
                <DetailRow icon={Clock} label="Last Sign In" value={lastSignInStr} />
                <DetailRow icon={UserIcon} label="Profile Type" value={detail.profile_type} />
              </div>
            </div>

            {/* Personal Information */}
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-sm font-semibold text-slate-700 mb-3">Personal Information</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                <DetailRow icon={UserIcon} label="First Name" value={detail.first_name} />
                <DetailRow icon={UserIcon} label="Last Name" value={detail.last_name} />
                <DetailRow icon={Calendar} label="Date of Birth" value={dobStr} />
                <DetailRow icon={Phone} label="Phone" value={detail.phone} />
                <DetailRow icon={MapPin} label="State of Residence" value={detail.state_of_residence} />
              </div>
            </div>

            {/* Financial & Tax Details */}
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-sm font-semibold text-slate-700 mb-3">Financial &amp; Tax Details</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                <DetailRow icon={FileText} label="Filing Status" value={detail.filing_status} />
                <DetailRow icon={Briefcase} label="Employment Type" value={detail.employment_type} />
                <DetailRow icon={DollarSign} label="Income Range" value={detail.income_range} />
                <DetailRow icon={Home} label="Home Ownership" value={detail.home_ownership} />
              </div>
            </div>

            {/* Referral Network */}
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-sm font-semibold text-slate-700 mb-3">Referral Network</p>

              {/* Referred by */}
              <div className="mb-4">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400 mb-1.5 flex items-center gap-1.5">
                  <Gift className="w-3.5 h-3.5 text-teal-600" />
                  Referred by
                </p>
                {referrer ? (
                  <div className="rounded-lg border border-slate-200 px-3 py-2 bg-slate-50">
                    <p className="text-sm font-medium text-slate-900">{referrer.display_name}</p>
                    <p className="text-xs text-slate-500">{referrer.email}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Joined {formatDate(referrer.created_at)}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-slate-400 italic">No referrer — signed up directly</p>
                )}
              </div>

              {/* People referred */}
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400 mb-1.5 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  People referred ({referrals.length})
                </p>
                {referrals.length === 0 ? (
                  <p className="text-sm text-slate-400 italic">No referrals yet</p>
                ) : (
                  <div className="max-h-48 overflow-y-auto space-y-1.5">
                    {referrals.map((r) => (
                      <div
                        key={r.referred_user_id}
                        className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">{r.display_name}</p>
                          <p className="text-xs text-slate-500 truncate">{r.email}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-slate-400">
                            {formatDate(r.created_at, { month: 'short', day: 'numeric' })}
                          </span>
                          <span className="inline-flex items-center rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700 border border-green-200">
                            {r.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Danger Zone */}
        <div className="rounded-xl border border-red-200 p-4">
          <p className="text-sm font-semibold text-red-700 mb-3">Danger Zone</p>
          {!showDeleteField ? (
            <Button
              variant="outline"
              className="text-red-600 border-red-300 hover:bg-red-50"
              onClick={() => setShowDeleteField(true)}
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete user permanently
            </Button>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-slate-600">
                This will permanently delete <strong>{detail?.email}</strong> and all their data. Type the user&apos;s email to confirm:
              </p>
              <Input
                placeholder={detail?.email}
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
              />
              <div className="flex gap-2">
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={deleteConfirm !== detail?.email}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Permanently
                </Button>
                <Button
                  variant="outline"
                  onClick={() => { setShowDeleteField(false); setDeleteConfirm(''); }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function computeStats(userList) {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  return {
    total_users: userList.length,
    active_last_30_days: userList.filter(u => u.last_sign_in_at && new Date(u.last_sign_in_at) >= thirtyDaysAgo).length,
    new_this_month: userList.filter(u => u.created_at && new Date(u.created_at) >= monthStart).length,
    free_count: userList.filter(u => u.access_level === 'free').length,
    subscription_count: userList.filter(u => u.access_level === 'subscription').length,
    admin_count: userList.filter(u => u.access_level === 'admin').length,
    no_access_count: userList.filter(u => u.access_level === 'no_access').length,
  };
}

export default function UsersTab() {
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [detailUser, setDetailUser] = useState(null);
  const [levelFilter, setLevelFilter] = useState(null);
  const [timeRange, setTimeRange] = useState('all');

  const loadData = useCallback(async () => {
    try {
      const [usersData, statsData] = await Promise.all([
        adminListUsers(),
        adminGetUserStats(),
      ]);
      setUsers(usersData);
      setStats(statsData);
    } catch (err) {
      toast.error('Failed to load users: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleLevelChange = async (userId, newLevel) => {
    try {
      await adminUpdateUserAccessLevel(userId, newLevel);
      setUsers(prev => {
        const updated = prev.map(u => u.id === userId ? { ...u, access_level: newLevel } : u);
        setStats([{ ...stats[0], ...computeStats(updated) }]);
        return updated;
      });
      toast.success('Access level updated');
    } catch (err) {
      toast.error('Failed to update: ' + err.message);
    }
  };

  const handleDeleteUser = async (userId) => {
    try {
      await adminDeleteUser(userId);
      setUsers(prev => {
        const updated = prev.filter(u => u.id !== userId);
        setStats([{ ...stats[0], ...computeStats(updated) }]);
        return updated;
      });
      toast.success('User deleted permanently');
    } catch (err) {
      toast.error('Failed to delete: ' + err.message);
    }
  };

  const filtered = users.filter(u => {
    const q = search.toLowerCase();
    const matchesSearch = !q || u.email?.toLowerCase().includes(q) || u.display_name?.toLowerCase().includes(q);
    const matchesLevel = !levelFilter || u.access_level === levelFilter;
    return matchesSearch && matchesLevel;
  });

  if (loading) return <p className="text-slate-500 p-4">Loading users...</p>;

  return (
    <div className="space-y-6">
      {stats && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <AccessLevelCard
            stats={stats[0]}
            activeFilter={levelFilter}
            onFilter={setLevelFilter}
          />
          <GrowthChartCard
            users={users}
            timeRange={timeRange}
            onTimeRangeChange={setTimeRange}
          />
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-semibold text-slate-700">
            All Users ({filtered.length})
            {levelFilter && (
              <Badge className="ml-2 align-middle" variant="outline">
                {LEVEL_LABELS[levelFilter]}
                <button
                  onClick={() => setLevelFilter(null)}
                  className="ml-1 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3 h-3 inline" />
                </button>
              </Badge>
            )}
          </h3>
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
            <Input
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8 text-xs"
            />
          </div>
        </div>
        <div className="rounded-lg border border-slate-300 overflow-x-auto shadow-sm">
          <table className="w-full min-w-[760px] text-xs table-fixed border-collapse">
            <thead>
              <tr className="bg-slate-100 text-left border-b-2 border-slate-300">
                <th className="w-40 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Name</th>
                <th className="px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Email</th>
                <th className="w-32 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Last Sign In</th>
                <th className="w-36 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Access Level</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u, i) => {
                const rowBg = i % 2 === 0 ? 'bg-white' : 'bg-slate-100/60';
                return (
                  <tr key={u.id} className={`border-b border-slate-200 ${rowBg} hover:bg-blue-50/50 cursor-pointer`} onClick={() => setDetailUser(u)}>
                    <td className="px-1.5 py-1 font-medium text-slate-900 whitespace-nowrap overflow-hidden text-ellipsis">
                      {u.display_name || '—'}
                    </td>
                    <td className="px-1.5 py-1 text-slate-600 whitespace-nowrap overflow-hidden text-ellipsis">
                      {u.email}
                    </td>
                    <td className="px-1.5 py-1 text-slate-500 whitespace-nowrap overflow-hidden text-ellipsis">
                      {u.last_sign_in_at
                        ? new Date(u.last_sign_in_at).toLocaleDateString('en-US', {
                            year: 'numeric', month: 'short', day: 'numeric'
                          })
                        : 'Never'}
                    </td>
                    <td className="px-1.5 py-1" onClick={(e) => e.stopPropagation()}>
                      <Select
                        value={u.access_level}
                        onValueChange={(v) => handleLevelChange(u.id, v)}
                      >
                        <SelectTrigger className="w-32 h-7 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="free">Free</SelectItem>
                          <SelectItem value="subscription">Subscription</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="no_access">No Access</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <UserDetailDialog
        user={detailUser}
        open={!!detailUser}
        onOpenChange={(open) => { if (!open) setDetailUser(null); }}
        onDeleteUser={handleDeleteUser}
      />
    </div>
  );
}
