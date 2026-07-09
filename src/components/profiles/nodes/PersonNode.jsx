import { User, Star, CheckSquare, Link } from 'lucide-react';
import ChildAvatar from '@/components/children/ChildAvatar';

function getInitials(name) {
  return (name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

const ROLE_CONFIG = {
  self:             { from: '#475569', to: '#1e293b', accent: '#475569', badge: 'bg-slate-700 text-white',         label: 'You' },
  spouse_partner:   { from: '#2dd4bf', to: '#0d9488', accent: '#0d9488', badge: 'bg-teal-600 text-white',          label: 'Spouse / Partner' },
  spouse:           { from: '#2dd4bf', to: '#0d9488', accent: '#0d9488', badge: 'bg-teal-600 text-white',          label: 'Spouse' },
  partner:          { from: '#2dd4bf', to: '#0d9488', accent: '#0d9488', badge: 'bg-teal-600 text-white',          label: 'Partner' },
  child:            { from: '#60a5fa', to: '#2563eb', accent: '#2563eb', badge: 'bg-blue-500 text-white',          label: 'Child' },
  parent:           { from: '#a78bfa', to: '#7c3aed', accent: '#7c3aed', badge: 'bg-violet-600 text-white',        label: 'Parent' },
  grandparent:      { from: '#fbbf24', to: '#d97706', accent: '#d97706', badge: 'bg-amber-600 text-white',        label: 'Grandparent' },
  sibling:          { from: '#34d399', to: '#059669', accent: '#059669', badge: 'bg-emerald-600 text-white',       label: 'Sibling' },
  extended_family:  { from: '#f87171', to: '#dc2626', accent: '#dc2626', badge: 'bg-red-500 text-white',           label: 'Family' },
  business_partner: { from: '#fb923c', to: '#ea580c', accent: '#ea580c', badge: 'bg-orange-600 text-white',       label: 'Partner' },
  friend:           { from: '#4ade80', to: '#16a34a', accent: '#16a34a', badge: 'bg-green-600 text-white',        label: 'Friend' },
  other:            { from: '#94a3b8', to: '#64748b', accent: '#64748b', badge: 'bg-slate-500 text-white',        label: 'Other' },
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
      className={`group relative flex flex-col items-center w-32 rounded-2xl bg-white text-center transition-all duration-200 focus:outline-none overflow-hidden ${
        isActive
          ? 'shadow-xl ring-2 ring-emerald-400 ring-offset-2'
          : 'shadow-md border border-slate-100 hover:shadow-xl hover:-translate-y-0.5'
      }`}
    >
      {/* Colored top accent bar */}
      <div
        className="w-full h-1.5 shrink-0"
        style={{ background: `linear-gradient(90deg, ${cfg.from}, ${cfg.to})` }}
      />

      <div className="flex flex-col items-center gap-2.5 px-3 pt-3 pb-3.5 w-full">
        {pendingTasks > 0 && (
          <span className="absolute top-3 left-1.5 w-5 h-5 bg-red-500 rounded-full text-white text-[10px] font-bold flex items-center justify-center shadow z-10">
            {pendingTasks > 9 ? '9+' : pendingTasks}
          </span>
        )}

        {isLinked && (
          <span className="absolute top-3 right-1.5 w-5 h-5 bg-sky-500 rounded-full text-white flex items-center justify-center shadow z-10">
            <Link className="w-2.5 h-2.5" />
          </span>
        )}

        <div className="relative">
          {childProfile ? (
            <div className="rounded-full p-0.5" style={{ boxShadow: `0 0 0 2px ${cfg.accent}40` }}>
              <ChildAvatar child={childProfile} size="md" />
            </div>
          ) : (
            <div
              className="w-14 h-14 rounded-full flex items-center justify-center shadow-sm"
              style={{
                background: `linear-gradient(135deg, ${cfg.from}, ${cfg.to})`,
                boxShadow: `0 0 0 3px white, 0 0 0 5px ${cfg.accent}30`,
              }}
            >
              <span className="text-white font-bold text-base tracking-wide drop-shadow-sm">{getInitials(name)}</span>
            </div>
          )}
          {isSelf && (
            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-sky-500 border-2 border-white flex items-center justify-center shadow">
              <User className="w-2.5 h-2.5 text-white" />
            </div>
          )}
        </div>

        <div className="space-y-1.5 w-full min-w-0">
          <p className="font-semibold text-xs text-slate-800 truncate leading-tight">{name}</p>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold tracking-widest uppercase ${cfg.badge}`}
          >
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
      </div>
    </button>
  );
}
