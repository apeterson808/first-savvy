import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { convertCadence } from '@/utils/cadenceUtils';

const DEFAULT_COLORS = [
  '#52A5CE', '#AACC96', '#EF6F3C', '#FF7BAC', '#EFCE7B',
  '#D3B6D3', '#25533F', '#F4BEAE', '#876029', '#B8CEE8',
  '#6D1F42', '#AFAB23',
];

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function hexToTint(hex, amount = 0.88) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const tint = (ch) => Math.round(ch + (255 - ch) * amount).toString(16).padStart(2, '0');
  return `#${tint(r)}${tint(g)}${tint(b)}`;
}

const BAR_HEIGHT = 14;

export default function GroupBudgetBar({ budgets, isIncome = false, footerRight }) {
  const [activeIndex, setActiveIndex] = useState(null);

  const segments = budgets
    .filter((b) => !b.chartAccount?.parent_account_id)
    .map((budget, index) => {
      const baseAmount = parseFloat(budget.allocated_amount || 0);
      const rolloverAmount = parseFloat(budget.accumulated_rollover || 0);
      const rolloverEnabled = budget.rollover_enabled || false;
      const effective = rolloverEnabled ? baseAmount + rolloverAmount : baseAmount;
      const budgeted = convertCadence(effective, budget.cadence || 'monthly', 'monthly');
      return {
        id: budget.id,
        name: budget.chartAccount?.display_name || 'Uncategorized',
        budgeted,
        color: budget.chartAccount?.color || DEFAULT_COLORS[index % DEFAULT_COLORS.length],
      };
    })
    .filter((s) => s.budgeted > 0)
    .sort((a, b) => b.budgeted - a.budgeted);

  const totalBudgeted = segments.reduce((sum, s) => sum + s.budgeted, 0);

  if (totalBudgeted === 0) {
    return (
      <div className="flex items-center gap-2">
        <div className="flex-1 rounded bg-slate-100" style={{ height: BAR_HEIGHT }} />
        <span className="text-xs font-medium tabular-nums text-slate-400 whitespace-nowrap">
          {formatCurrency(0)} {isIncome ? 'budgeted' : 'budgeted'}
        </span>
      </div>
    );
  }

  const activeItem = activeIndex !== null ? segments[activeIndex] : null;

  return (
    <div className="space-y-1">
      <div
        className="relative rounded overflow-hidden"
        style={{ height: BAR_HEIGHT }}
        onMouseLeave={() => setActiveIndex(null)}
      >
        <div className="absolute inset-0 flex gap-0.5">
          {segments.map((seg, index) => {
            const pct = totalBudgeted > 0 ? (seg.budgeted / totalBudgeted) * 100 : 0;
            return (
              <motion.div
                key={seg.id}
                className="relative cursor-pointer overflow-hidden"
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  backgroundColor: hexToTint(seg.color),
                  opacity: activeIndex === null || activeIndex === index ? 1 : 0.45,
                }}
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: `${pct}%`, opacity: activeIndex === null || activeIndex === index ? 1 : 0.45 }}
                transition={{ duration: 0.4, ease: 'easeOut', delay: index * 0.04 }}
                onMouseEnter={() => setActiveIndex(index)}
              >
                <div
                  className="absolute inset-y-0 left-0"
                  style={{ width: '100%', backgroundColor: seg.color, opacity: 0.35 }}
                />
                {pct > 10 && (
                  <div
                    className="absolute inset-0 flex items-center justify-center px-1 text-[9px] font-semibold truncate"
                    style={{ color: seg.color }}
                  >
                    <span className="truncate">{seg.name}</span>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>
      <div className="flex items-center justify-between gap-1.5 min-h-[18px]">
        <div className="flex items-center gap-1.5 min-w-0">
          {activeItem ? (
            <>
              <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: activeItem.color }} />
              <span className="text-xs font-medium text-slate-700 truncate">{activeItem.name}</span>
              <span className="text-xs tabular-nums text-slate-500 whitespace-nowrap">
                {formatCurrency(activeItem.budgeted)}
              </span>
              <span className="text-xs tabular-nums text-slate-400 whitespace-nowrap">
                ({totalBudgeted > 0 ? Math.round((activeItem.budgeted / totalBudgeted) * 100) : 0}%)
              </span>
            </>
          ) : (
            <span className="text-xs font-semibold tabular-nums text-slate-600">
              {formatCurrency(totalBudgeted)} {isIncome ? 'budgeted' : 'budgeted'}
            </span>
          )}
        </div>
        {footerRight}
      </div>
    </div>
  );
}


export default GroupBudgetBar