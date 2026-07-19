import { Plus } from 'lucide-react';

export default function AddNode({ label, onClick, shape = 'circle' }) {
  if (shape === 'canvas') {
    return (
      <button
        onClick={onClick}
        className="group flex flex-col items-center justify-center gap-1 w-full h-full rounded-xl border-2 border-dashed border-slate-300 bg-white/60 text-slate-400 hover:border-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-all focus:outline-none"
      >
        <div className="w-7 h-7 rounded-full bg-slate-100 group-hover:bg-slate-200 flex items-center justify-center transition-colors">
          <Plus className="w-3.5 h-3.5" />
        </div>
        <span className="text-[10px] font-medium leading-tight">{label}</span>
      </button>
    );
  }

  if (shape === 'rect') {
    return (
      <button
        onClick={onClick}
        className="flex flex-col items-center justify-center gap-1.5 w-40 p-3 rounded-xl border-2 border-dashed border-slate-200 text-slate-400 hover:border-orange-300 hover:text-orange-500 hover:bg-orange-50/50 transition-all focus:outline-none"
      >
        <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center">
          <Plus className="w-4 h-4" />
        </div>
        <span className="text-xs font-medium">{label}</span>
      </button>
    );
  }

  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center justify-center gap-1.5 w-28 p-3 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 hover:border-blue-300 hover:text-blue-500 hover:bg-blue-50/50 transition-all focus:outline-none"
    >
      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
        <Plus className="w-5 h-5" />
      </div>
      <span className="text-xs font-medium">{label}</span>
    </button>
  );
}
