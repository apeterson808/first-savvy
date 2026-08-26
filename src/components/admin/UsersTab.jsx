/* eslint-disable react/prop-types */
import { useState, useEffect, useCallback } from 'react';
import { Search, Trash2, Mail, Gift, Users, Calendar, Phone, MapPin, Briefcase, Home, FileText, DollarSign, Hash, Clock, User as UserIcon } from 'lucide-react';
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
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
  free: 'bg-green-100 text-green-800 border-green-200',
  subscription: 'bg-amber-100 text-amber-800 border-amber-200',
  no_access: 'bg-red-100 text-red-800 border-red-200',
};

function StatCard({ label, value, color }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</p>
        <p className={`text-2xl font-bold mt-1 ${color || 'text-slate-900'}`}>{value}</p>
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

function UserDetailDialog({ user, open, onOpenChange }) {
  const [detail, setDetail] = useState(null);
  const [referrals, setReferrals] = useState([]);
  const [referrer, setReferrer] = useState(null);
  const [loading, setLoading] = useState(true);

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
    if (open) loadDetail();
  }, [open, loadDetail]);

  if (!user) return null;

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
      </DialogContent>
    </Dialog>
  );
}

export default function UsersTab() {
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [detailUser, setDetailUser] = useState(null);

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
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, access_level: newLevel } : u));
      toast.success('Access level updated');
    } catch (err) {
      toast.error('Failed to update: ' + err.message);
    }
  };

  const handleDelete = async () => {
    if (deleteConfirm !== deleteTarget?.email) return;
    try {
      await adminDeleteUser(deleteTarget.id);
      setUsers(prev => prev.filter(u => u.id !== deleteTarget.id));
      toast.success('User deleted permanently');
      setDeleteTarget(null);
      setDeleteConfirm('');
    } catch (err) {
      toast.error('Failed to delete: ' + err.message);
    }
  };

  const filtered = users.filter(u => {
    const q = search.toLowerCase();
    return !q || u.email?.toLowerCase().includes(q) || u.display_name?.toLowerCase().includes(q);
  });

  if (loading) return <p className="text-slate-500 p-4">Loading users...</p>;

  return (
    <div className="space-y-6">
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          <StatCard label="Total Users" value={stats[0]?.total_users || 0} />
          <StatCard label="Active (30d)" value={stats[0]?.active_last_30_days || 0} color="text-green-600" />
          <StatCard label="New This Month" value={stats[0]?.new_this_month || 0} color="text-blue-600" />
          <StatCard label="Free" value={stats[0]?.free_count || 0} color="text-green-600" />
          <StatCard label="Subscription" value={stats[0]?.subscription_count || 0} color="text-amber-600" />
          <StatCard label="Admin" value={stats[0]?.admin_count || 0} color="text-blue-600" />
          <StatCard label="No Access" value={stats[0]?.no_access_count || 0} color="text-red-600" />
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">All Users ({filtered.length})</CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Search by name or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="text-left font-medium text-slate-600 px-4 py-3">Name</th>
                  <th className="text-left font-medium text-slate-600 px-4 py-3">Email</th>
                  <th className="text-left font-medium text-slate-600 px-4 py-3">Last Sign In</th>
                  <th className="text-left font-medium text-slate-600 px-4 py-3">Access Level</th>
                  <th className="text-right font-medium text-slate-600 px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id} className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer" onClick={() => setDetailUser(u)}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {u.display_name || '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        {u.email}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-xs">
                      {u.last_sign_in_at
                        ? new Date(u.last_sign_in_at).toLocaleDateString('en-US', {
                            year: 'numeric', month: 'short', day: 'numeric'
                          })
                        : 'Never'}
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <Badge className={LEVEL_COLORS[u.access_level] || LEVEL_COLORS.free} variant="outline">
                        {u.access_level}
                      </Badge>
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-2">
                        <Select
                          value={u.access_level}
                          onValueChange={(v) => handleLevelChange(u.id, v)}
                        >
                          <SelectTrigger className="w-36 h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="free">Free</SelectItem>
                            <SelectItem value="subscription">Subscription</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                            <SelectItem value="no_access">No Access</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50 h-8 w-8 p-0"
                          onClick={() => { setDeleteTarget(u); setDeleteConfirm(''); }}
                          title="Delete user permanently"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <UserDetailDialog
        user={detailUser}
        open={!!detailUser}
        onOpenChange={(open) => { if (!open) setDetailUser(null); }}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) { setDeleteTarget(null); setDeleteConfirm(''); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete user permanently?</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>This will permanently delete <strong>{deleteTarget?.email}</strong> and all their data.</p>
              <p>Type the user&apos;s email to confirm:</p>
              <Input
                placeholder={deleteTarget?.email}
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                className="mt-2"
              />
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleteConfirm !== deleteTarget?.email}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Delete Permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
