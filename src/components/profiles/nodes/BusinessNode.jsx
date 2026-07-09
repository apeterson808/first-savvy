import { Building2, AlertCircle, ChevronRight } from 'lucide-react';

const ENTITY_LABELS = {
  llc: 'LLC',
  s_corporation: 'S-Corp',
  c_corporation: 'C-Corp',
  partnership: 'Partnership',
  sole_proprietorship: 'Sole Prop',
  nonprofit: 'Nonprofit',
  trust: 'Trust',
  other: 'Business',
};

function getInitials(name) {
  return (name || '?').split(' ').filter(Boolean).map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

export default function BusinessNode({ node, onClick }) {
  const { profile, entity, ownerships, effectivePct } = node;
  const entityLabel = entity?.entity_type ? ENTITY_LABELS[entity.entity_type] : 'Business';
  const isIncomplete = !entity?.entity_type || !entity?.ein;
  const name = profile?.display_name || 'Business';

  const ownerSummary = ownerships && ownerships.length > 0
    ? ownerships.slice(0, 2).map(o => {
        const pct = parseFloat(o.ownership_percentage || 0).toFixed(0);
        const label = o.owner_display_name || 'Owner';
        return `${label} ${pct}%`;
      }).join(' · ')
    : null;

  return (
    <button
      onClick={onClick}
      className="group relative flex flex-col items-start gap-2 w-40 p-3 rounded-xl border-2 border-slate-200 bg-white text-left transition-all hover:border-orange-300 hover:shadow-md focus:outline-none"
    >
      {isIncomplete && (
        <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-amber-400 rounded-full flex items-center justify-center shadow-sm">
          <AlertCircle className="w-3 h-3 text-white" />
        </span>
      )}

      <div className="flex items-center gap-2 w-full">
        <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center shrink-0">
          <span className="text-orange-700 font-bold text-xs">{getInitials(name)}</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-xs text-slate-900 leading-tight truncate">{name}</p>
          <span className="inline-block text-[9px] bg-orange-50 text-orange-700 px-1.5 rounded-full font-medium mt-0.5">
            {entityLabel}
          </span>
        </div>
        <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 transition-colors shrink-0" />
      </div>

      {ownerSummary && (
        <p className="text-[9px] text-slate-400 leading-tight truncate w-full">{ownerSummary}</p>
      )}

      {effectivePct != null && effectivePct > 0 && (
        <div className="text-[9px] bg-slate-50 text-slate-600 px-1.5 py-0.5 rounded-full font-medium">
          Your effective: {effectivePct.toFixed(1)}%
        </div>
      )}

      {isIncomplete && (
        <div className="text-[9px] text-amber-600 font-medium">Setup incomplete</div>
      )}
    </button>
  );
}
