import { User, Star, CheckSquare, Link } from 'lucide-react';
import ChildAvatar from '@/components/children/ChildAvatar';

function getInitials(name) {
  return (name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

const ROLE_CONFIG = {
  self:             { gradient: 'from-slate-600 to-slate-800',   ring: '#cbd5e1', badge: 'bg-slate-700 text-white',         label: 'You' },
  spouse_partner:   { gradient: 'from-teal-400 to-teal-600',     ring: '#99f6e4', badge: 'bg-teal-600 text-white',          label: 'Spouse / Partner' },
  spouse:           { gradient: 'from-teal-400 to-teal-600',     ring: '#99f6e4', badge: 'bg-teal-600 text-white',          label: 'Spouse' },
  partner:          { gradient: 'from-teal-400 to-teal-600',     ring: '#99f6e4', badge: 'bg-teal-600 text-white',          label: 'Partner' },
  child:            { gradient: 'from-blue-400 to-blue-600',     ring: '#bfdbfe', badge: 'bg-blue-500 text-white',          label: 'Child' },
  parent:           { gradient: 'from-violet-400 to-violet-600', ring: '#ddd6fe', badge: 'bg-violet-600 text-white',        label: 'Parent' },
  grandparent:      { gradient: 'from-amber-400 to-amber-600',   ring: '#fde68a', badge: 'bg-amber-600 text-white',        label: 'Grandparent' },
  sibling:          { gradient: 'from-cyan-400 to-cyan-600',     ring: '#a5f3fc', badge: 'bg-cyan-600 text-white',         label: 'Sibling' },
  extended_family:  { gradient: 'from-rose-400 to-rose-600',     ring: '#fecdd3', badge: 'bg-rose-500 text-white',         label: 'Family' },
  business_partner: { gradient: 'from-orange-400 to-orange-600', ring: '#fed7aa', badge: 'bg-orange-600 text-white',       label: 'Partner' },
  friend:           { gradient: 'from-green-400 to-green-600',   ring: '#bbf7d0', badge: 'bg-green-600 text-white',        label: 'Friend' },
  other:            { gradient: 'from-slate-400 to-slate-500',   ring: '#e2e8f0', badge: 'bg-slate-500 text-white',        label: 'Other' },
};

export default function PersonNode({ node, isActive, onClick, isSelf }) {
  const { person, childProfile } = node;
  const name = person?.name || person?.display_name || childProfile?.display_name || childProfile?.child_name || 'Unknown';
  const role = person?.family_role || childProfile?.family_role || (isSelf ? 'self' : 'other');
  const cfg = ROLE_CONFIG[role] || ROLE_CONFIG.other;
  const isLinked = !!person?.linked_user_id;
  const pendingTasks = childProfile?.pending_count || 0;
  const stars = childProfile?.stars_balance || 0;

  return (
    <button
      onClick={onClick}
      className={`group relative flex flex-col items-center gap-2.5 w-28 py-4 px-3 rounded-2xl bg-white text-center transition-all duration-200 focus:outline-none ${
        isActive
          ? 'shadow-xl shadow-emerald-100/80 ring-2 ring-emerald-400 ring-offset-1'
          : 'shadow-md shadow-slate-200/80 border border-slate-100 hover:shadow-lg hover:-translate-y-0.5'
      }`}
    >
      {pendingTasks > 0 && (
        <span className="absolute -top-2 -left-2 w-5 h-5 bg-red-500 rounded-full text-white text-[10px] font-bold flex items-center justify-center shadow z-10">
          {pendingTasks > 9 ? '9+' : pendingTasks}
        </span>
      )}

      {isLinked && (
        <span className="absolute -top-2 -right-2 w-5 h-5 bg-sky-500 rounded-full text-white flex items-center justify-center shadow z-10">
          <Link className="w-2.5 h-2.5" />
        </span>
      )}

      <div className="relative">
        {childProfile ? (
          <div className="rounded-full p-0.5" style={{ boxShadow: `0 0 0 2px ${cfg.ring}` }}>
            <ChildAvatar child={childProfile} size="md" />
          </div>
        ) : (
          <div
            className={`w-12 h-12 rounded-full bg-gradient-to-br ${cfg.gradient} flex items-center justify-center shadow-sm`}
            style={{ boxShadow: `0 0 0 3px white, 0 0 0 5px ${cfg.ring}` }}
          >
            <span className="text-white font-bold text-sm tracking-wide drop-shadow-sm">{getInitials(name)}</span>
          </div>
        )}
        {isSelf && (
          <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-sky-500 border-2 border-white flex items-center justify-center shadow">
            <User className="w-2.5 h-2.5 text-white" />
          </div>
        )}
      </div>

      <div className="space-y-1.5 w-full min-w-0">
        <p className="font-semibold text-[11px] text-slate-800 truncate leading-tight">{name}</p>
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-semibold tracking-wider uppercase ${cfg.badge}`}>
          {cfg.label}
        </span>
      </div>

      {(stars > 0 || pendingTasks > 0) && (
        <div className="flex items-center gap-2 text-slate-400">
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
        <span className="text-[9px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-semibold border border-emerald-200">
          Active
        </span>
      )}
    </button>
  );
}
