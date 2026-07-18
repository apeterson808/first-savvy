import { User, Users, Star, CheckSquare, Link, Lock, Mail } from 'lucide-react';
import ChildAvatar from '@/components/children/ChildAvatar';

function getInitials(name) {
  return (name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

const ROLE_COLORS = {
  self: 'bg-slate-700',
  spouse_partner: 'bg-teal-600',
  child: 'bg-blue-500',
  parent: 'bg-violet-600',
  grandparent: 'bg-amber-600',
  sibling: 'bg-cyan-600',
  extended_family: 'bg-rose-500',
  business_partner: 'bg-orange-600',
  friend: 'bg-green-600',
  other: 'bg-slate-500',
};

const ROLE_LABELS = {
  self: 'You',
  spouse_partner: 'Spouse / Partner',
  child: 'Child',
  parent: 'Parent',
  grandparent: 'Grandparent',
  sibling: 'Sibling',
  extended_family: 'Family',
  business_partner: 'Partner',
  friend: 'Friend',
  other: 'Other',
};

export default function PersonNode({ node, isActive, onClick, isSelf, isLocked, isSeparated, isPendingInvitation }) {
  const { person, childProfile } = node;
  const name = person?.name || person?.display_name || childProfile?.display_name || childProfile?.child_name || 'Unknown';
  const role = person?.family_role || childProfile?.family_role || (isSelf ? 'self' : 'other');
  const bgColor = ROLE_COLORS[role] || ROLE_COLORS.other;
  const roleLabel = ROLE_LABELS[role] || role;
  const isLinked = !!person?.linked_user_id;
  const pendingTasks = childProfile?.pending_count || 0;
  const stars = childProfile?.stars_balance || 0;

  if (isLocked) {
    return (
      <div className="relative flex flex-col items-center gap-2 w-28 p-3 rounded-2xl border-2 border-slate-200 bg-slate-50 text-center opacity-60 select-none">
        <div className="relative">
          <div className="w-12 h-12 rounded-full bg-slate-300 flex items-center justify-center">
            <span className="text-slate-500 font-semibold text-sm">{getInitials(name)}</span>
          </div>
          <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-slate-400 border-2 border-white flex items-center justify-center">
            <Lock className="w-2.5 h-2.5 text-white" />
          </div>
        </div>
        <div className="space-y-0.5 w-full min-w-0">
          <p className="font-semibold text-xs text-slate-500 truncate leading-tight">{name}</p>
          <span className="inline-block px-1.5 py-0 rounded-full text-[9px] font-medium bg-slate-300 text-slate-600">
            {roleLabel}
          </span>
        </div>
      </div>
    );
  }

  if (isPendingInvitation) {
    return (
      <button
        onClick={onClick}
        className="group relative flex flex-col items-center gap-2 w-28 p-3 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/40 text-center transition-all hover:border-blue-500 hover:shadow-lg hover:shadow-blue-100 focus:outline-none grayscale opacity-70 hover:opacity-100 hover:grayscale-0"
      >
        <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-blue-500 rounded-full text-white flex items-center justify-center shadow-sm z-10">
          <Mail className="w-2.5 h-2.5" />
        </span>
        <div className="relative">
          <div className="w-12 h-12 rounded-full bg-slate-300 flex items-center justify-center">
            <span className="text-slate-500 font-semibold text-sm">{getInitials(name)}</span>
          </div>
        </div>
        <div className="space-y-0.5 w-full min-w-0">
          <p className="font-semibold text-xs text-slate-600 truncate leading-tight">{name}</p>
          <span className="inline-block px-1.5 py-0 rounded-full text-[9px] font-medium bg-blue-100 text-blue-700">
            Invited
          </span>
          <span className="block text-[9px] text-blue-600 font-medium mt-0.5">Click to accept</span>
        </div>
      </button>
    );
  }

  return (
    <button
      onClick={onClick}
      className={`group relative flex flex-col items-center gap-2 w-28 p-3 rounded-2xl border-2 bg-white text-center transition-all hover:shadow-lg focus:outline-none ${
        isSeparated
          ? 'border-slate-300 opacity-50 grayscale'
          : isActive
          ? 'border-emerald-400 shadow-md shadow-emerald-100'
          : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      {pendingTasks > 0 && (
        <span className="absolute -top-1.5 -left-1.5 w-5 h-5 bg-red-500 rounded-full text-white text-[10px] font-bold flex items-center justify-center shadow-sm z-10">
          {pendingTasks > 9 ? '9+' : pendingTasks}
        </span>
      )}

      {isLinked && (
        <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-blue-500 rounded-full text-white flex items-center justify-center shadow-sm z-10">
          <Link className="w-2.5 h-2.5" />
        </span>
      )}

      <div className="relative">
        {childProfile ? (
          <ChildAvatar child={childProfile} size="md" />
        ) : (
          <div className={`w-12 h-12 rounded-full ${bgColor} flex items-center justify-center`}>
            <span className="text-white font-semibold text-sm">{getInitials(name)}</span>
          </div>
        )}
        {isSelf && (
          <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-blue-500 border-2 border-white flex items-center justify-center">
            <User className="w-2.5 h-2.5 text-white" />
          </div>
        )}
      </div>

      <div className="space-y-0.5 w-full min-w-0">
        <p className="font-semibold text-xs text-slate-900 truncate leading-tight">{name}</p>
        <span className={`inline-block px-1.5 py-0 rounded-full text-[9px] font-medium text-white ${bgColor}`}>
          {roleLabel}
        </span>
        {isSeparated && (
          <span className="inline-block px-1.5 py-0 rounded-full text-[9px] font-medium bg-slate-400 text-white">
            Separated
          </span>
        )}
      </div>

      {(stars > 0 || pendingTasks > 0) && (
        <div className="flex items-center gap-1.5 text-slate-400">
          {stars > 0 && (
            <span className="flex items-center gap-0.5 text-amber-500 text-[10px] font-semibold">
              <Star className="w-2.5 h-2.5 fill-amber-400" />{stars}
            </span>
          )}
          {pendingTasks > 0 && (
            <span className="flex items-center gap-0.5 text-[10px]">
              <CheckSquare className="w-2.5 h-2.5" />{pendingTasks}
            </span>
          )}
        </div>
      )}

      {isActive && (
        <span className="text-[9px] bg-emerald-50 text-emerald-700 px-1.5 rounded-full font-medium">Active</span>
      )}
    </button>
  );
}
