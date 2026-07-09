import { Plus } from 'lucide-react';

export default function AddNode({ label, onClick, shape = 'circle' }) {
  if (shape === 'rect') {
    return (
      <button
        onClick={onClick}
        className="flex flex-col items-center justify-center gap-1.5 w-40 py-4 px-3 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 hover:border-orange-300 hover:text-orange-500 hover:bg-orange-50/40 transition-all duration-200 focus:outline-none"
      >
        <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center group-hover:bg-orange-100 transition-colors">
          <Plus className="w-4 h-4" />
        </div>
        <span className="text-[11px] font-semibold tracking-wide">{label}</span>
      </button>
    );
  }

  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center justify-center gap-2.5 w-28 py-4 px-3 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 hover:border-blue-300 hover:text-blue-500 hover:bg-blue-50/40 transition-all duration-200 focus:outline-none"
    >
      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center transition-colors">
        <Plus className="w-5 h-5" />
      </div>
      <span className="text-[11px] font-semibold tracking-wide">{label}</span>
    </button>
  );
}
