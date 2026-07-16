import { Heart } from 'lucide-react';

function getInitials(name) {
  return (name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

export default function CoupleNode({ selfProfile, spouseProfile, isActive, onSelfClick, onSpouseClick }) {
  const selfName = selfProfile?.display_name || selfProfile?.name || 'You';
  const spouseName = spouseProfile?.display_name || spouseProfile?.name || 'Partner';

  const renderHalf = (person, name, isSelf, onClick, side) => (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-1.5 px-2 py-2 rounded-xl transition-colors hover:bg-slate-50 ${
        side === 'right' ? 'border-l border-slate-100' : ''
      }`}
    >
      <div className="w-11 h-11 rounded-full bg-slate-700 flex items-center justify-center">
        <span className="text-white font-semibold text-xs">{getInitials(name)}</span>
      </div>
      <p className="font-semibold text-[11px] text-slate-900 truncate max-w-[80px] leading-tight">{name}</p>
      <span className="text-[8px] text-slate-400 font-medium">{isSelf ? 'You' : 'Spouse'}</span>
    </button>
  );

  return (
    <div
      className={`group relative flex items-stretch gap-0 rounded-2xl border-2 bg-white transition-all hover:shadow-lg ${
        isActive ? 'border-emerald-400 shadow-md shadow-emerald-100' : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      {renderHalf(selfProfile, selfName, true, onSelfClick, 'left')}

      <div className="flex items-center justify-center px-0.5">
        <div className="w-6 h-6 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
          <Heart className="w-3 h-3 text-rose-400 fill-rose-300" />
        </div>
      </div>

      {renderHalf(spouseProfile, spouseName, false, onSpouseClick, 'right')}
    </div>
  );
}
