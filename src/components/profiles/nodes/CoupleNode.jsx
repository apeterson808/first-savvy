function getInitials(name) {
  return (name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

export default function CoupleNode({ selfProfile, spouseProfile, spouseIsPending, isActive, onClick }) {
  const selfName = selfProfile?.display_name || selfProfile?.name || 'You';
  const spouseName = spouseProfile?.display_name || spouseProfile?.name || 'Partner';

  return (
    <button
      onClick={onClick}
      className={`group relative flex items-center w-full rounded-2xl border-2 bg-white transition-all hover:shadow-md text-left ${
        isActive ? 'border-emerald-400 hover:shadow-emerald-100' : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      {/* Self half */}
      <div className="flex flex-col items-center gap-1.5 px-4 py-3 flex-1">
        <div className="w-11 h-11 rounded-full bg-slate-700 flex items-center justify-center">
          <span className="text-white font-semibold text-xs">{getInitials(selfName)}</span>
        </div>
        <p className="font-semibold text-[11px] text-slate-900 truncate max-w-[80px] leading-tight text-center">{selfName}</p>
        <span className="text-[8px] text-slate-400 font-medium">You</span>
      </div>

      {/* Divider */}
      <div className="flex items-center justify-center shrink-0">
        <span className="text-slate-300 text-lg font-light leading-none">+</span>
      </div>

      {/* Spouse half */}
      <div className="flex flex-col items-center gap-1.5 px-4 py-3 flex-1">
        <div className={`w-11 h-11 rounded-full flex items-center justify-center ${spouseIsPending ? 'bg-slate-300' : 'bg-slate-700'}`}>
          <span className={`font-semibold text-xs ${spouseIsPending ? 'text-slate-500' : 'text-white'}`}>{getInitials(spouseName)}</span>
        </div>
        <p className={`font-semibold text-[11px] truncate max-w-[80px] leading-tight text-center ${spouseIsPending ? 'text-slate-400' : 'text-slate-900'}`}>{spouseName}</p>
        {spouseIsPending ? (
          <span className="text-[8px] text-amber-500 font-semibold bg-amber-50 border border-amber-200 rounded-full px-1.5 py-0.5 leading-tight">Invite Pending</span>
        ) : (
          <span className="text-[8px] text-slate-400 font-medium">Spouse</span>
        )}
      </div>
    </button>
  );
}
