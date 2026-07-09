import { Plus } from 'lucide-react';

export default function AddNode({ label, onClick, shape = 'circle' }) {
  if (shape === 'rect') {
    return (
      <button
        onClick={onClick}
        className="flex flex-col items-center justify-center gap-2 w-44 py-5 px-3 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 hover:border-orange-300 hover:text-orange-500 hover:bg-orange-50/30 transition-all duration-200 focus:outline-none"
      >
        <div className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-orange-100 flex items-center justify-center transition-colors">
          <Plus className="w-5 h-5" />
        </div>
        <span className="text-[11px] font-semibold text-slate-500">{label}</span>
      </button>
    );
  }

  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center justify-center gap-2 w-32 py-5 px-3 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 hover:border-blue-300 hover:text-blue-500 hover:bg-blue-50/30 transition-all duration-200 focus:outline-none"
    >
      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center transition-colors">
        <Plus className="w-5 h-5" />
      </div>
      <span className="text-[11px] font-semibold text-slate-500">{label}</span>
    </button>
  );
}
