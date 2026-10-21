function getInitials(name) {
  return (name || '?').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

function getFirstName(name) {
  if (!name) return '';
  return name.split(' ')[0];
}

export default function CoupleNode({ selfProfile, spouseProfile, spouseIsPending, householdName, isActive, onClick }) {
  const selfName = selfProfile?.display_name || selfProfile?.name || 'You';
  const spouseName = spouseProfile?.display_name || spouseProfile?.name || 'Partner';
  const selfFirst = getFirstName(selfName);
  const spouseFirst = getFirstName(spouseName);
  const combinedInitials = `${getInitials(selfFirst)}&${getInitials(spouseFirst)}`;
  const displayName = householdName || `${selfFirst} & ${spouseFirst}`;

  return (
    <button
      onClick={onClick}
      className={`group relative flex flex-col items-center gap-2 w-full p-3 rounded-2xl border-2 bg-white transition-all hover:shadow-md text-left ${
        isActive ? 'border-emerald-400 shadow-md shadow-emerald-100' : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="relative">
        <div className={`w-12 h-12 rounded-full flex items-center justify-center ${spouseIsPending ? 'bg-slate-300' : 'bg-teal-600'}`}>
          <span className={`font-semibold text-sm ${spouseIsPending ? 'text-slate-500' : 'text-white'}`}>{combinedInitials}</span>
        </div>
      </div>

      <div className="space-y-0.5 w-full min-w-0 text-center">
        <p className={`font-semibold text-xs truncate leading-tight ${spouseIsPending ? 'text-slate-400' : 'text-slate-900'}`}>{displayName}</p>
        {spouseIsPending ? (
          <span className="inline-block px-1.5 py-0 rounded-full text-[9px] font-semibold bg-amber-50 text-amber-600 border border-amber-200">
            Invite Pending
          </span>
        ) : (
          <span className="inline-block px-1.5 py-0 rounded-full text-[9px] font-medium text-white bg-teal-600">
            Couple
          </span>
        )}
      </div>

      {isActive && (
        <span className="text-[9px] bg-emerald-50 text-emerald-700 px-1.5 rounded-full font-medium">Active</span>
      )}
    </button>
  );
}
