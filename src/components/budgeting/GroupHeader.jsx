import { ChevronDown, ChevronRight, MoreVertical, Pencil, Plus } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function GroupHeader({
  group,
  isCollapsed,
  onToggle,
  totalBudgeted,
  totalActual,
  isIncome,
  onEdit,
  onAddCategoryToGroup,
  onAddGroup,
}) {
  const remaining = totalBudgeted - totalActual;
  const isOver = remaining < 0;

  return (
    <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-md hover:bg-slate-50 transition-colors group">
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          onClick={onToggle}
          className="flex items-center gap-1 text-slate-700 hover:text-slate-900 transition-colors"
        >
          {isCollapsed ? (
            <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
          )}
          <span className="text-xs font-semibold uppercase tracking-wide truncate">
            {group.name}
          </span>
        </button>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-xs tabular-nums text-slate-500 hidden sm:inline">
          {formatCurrency(totalActual)} / {formatCurrency(totalBudgeted)}
        </span>
        <span
          className={`text-xs font-semibold tabular-nums ${
            isOver ? 'text-red-600' : isIncome ? 'text-slate-600' : 'text-green-600'
          }`}
        >
          {isOver
            ? `${formatCurrency(Math.abs(remaining))} over`
            : `${formatCurrency(remaining)} ${isIncome ? 'budgeted' : 'left'}`}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8 p-0 flex items-center justify-center rounded hover:bg-slate-200">
              <MoreVertical className="h-4 w-4 text-slate-400" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {onAddCategoryToGroup && (
              <DropdownMenuItem onClick={onAddCategoryToGroup}>
                <Plus className="h-3.5 w-3.5 mr-2" />
                Add Category to Group
              </DropdownMenuItem>
            )}
            {onAddGroup && (
              <DropdownMenuItem onClick={onAddGroup}>
                <Plus className="h-3.5 w-3.5 mr-2" />
                Add Group
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={onEdit}>
              <Pencil className="h-3.5 w-3.5 mr-2" />
              Edit Group
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
