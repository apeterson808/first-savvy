function getInitials(name) {
  return (name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

export default function CoupleNode({ selfProfile, spouseProfile, isActive, onSelfClick, onSpouseClick }) {
  const selfName = selfProfile?.display_name || selfProfile?.name || 'You';
  const spouseName = spouseProfile?.display_name || spouseProfile?.name || 'Partner';

  const renderHalf = (name, isSelf, onClick) => (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 px-4 py-3 rounded-xl transition-colors hover:bg-slate-50 flex-1"
    >
      <div className="w-11 h-11 rounded-full bg-slate-700 flex items-center justify-center">
        <span className="text-white font-semibold text-xs">{getInitials(name)}</span>
      </div>
      <p className="font-semibold text-[11px] text-slate-900 truncate max-w-[80px] leading-tight text-center">{name}</p>
      <span className="text-[8px] text-slate-400 font-medium">{isSelf ? 'You' : 'Spouse'}</span>
    </button>
  );

  return (
    <div
      className={`group relative flex items-center rounded-2xl border-2 bg-white transition-all hover:shadow-lg ${
        isActive ? 'border-emerald-400 shadow-md shadow-emerald-100' : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      {renderHalf(selfName, true, onSelfClick)}

      <div className="flex items-center justify-center shrink-0">
        <span className="text-slate-300 text-lg font-light leading-none">+</span>
      </div>

      {renderHalf(spouseName, false, onSpouseClick)}
    </div>
  );
}
