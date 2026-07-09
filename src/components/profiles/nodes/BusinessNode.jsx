import { AlertCircle, ChevronRight } from 'lucide-react';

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
      className="group relative flex flex-col w-44 rounded-2xl bg-white border border-slate-100 text-left transition-all duration-200 shadow-md hover:shadow-xl hover:-translate-y-0.5 focus:outline-none overflow-hidden"
    >
      {/* Orange accent bar */}
      <div className="w-full h-1.5 shrink-0 bg-gradient-to-r from-orange-400 to-orange-600" />

      <div className="flex flex-col gap-2 p-3.5">
        {isIncomplete && (
          <span className="absolute top-3 right-1.5 w-5 h-5 bg-amber-400 rounded-full flex items-center justify-center shadow z-10">
            <AlertCircle className="w-3 h-3 text-white" />
          </span>
        )}

        <div className="flex items-center gap-2.5 w-full">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
            style={{ background: 'linear-gradient(135deg, #fb923c, #ea580c)' }}
          >
            <span className="text-white font-bold text-xs">{getInitials(name)}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-xs text-slate-800 leading-tight truncate">{name}</p>
            <span className="inline-flex items-center mt-0.5 text-[9px] bg-orange-50 text-orange-600 px-1.5 py-0.5 rounded-full font-bold tracking-wider uppercase">
              {entityLabel}
            </span>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-orange-400 transition-colors shrink-0" />
        </div>

        {ownerSummary && (
          <p className="text-[9px] text-slate-400 leading-tight truncate w-full">{ownerSummary}</p>
        )}

        {effectivePct != null && effectivePct > 0 && (
          <div className="text-[9px] bg-slate-50 text-slate-600 px-2 py-0.5 rounded-full font-medium border border-slate-100 w-fit">
            Your effective: {effectivePct.toFixed(1)}%
          </div>
        )}

        {isIncomplete && (
          <div className="flex items-center gap-1 text-[9px] text-amber-600 font-semibold">
            <AlertCircle className="w-2.5 h-2.5" />
            Setup incomplete
          </div>
        )}
      </div>
    </button>
  );
}
