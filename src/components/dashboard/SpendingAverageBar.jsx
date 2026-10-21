import React, { useState, useEffect } from 'react';
import * as Icons from 'lucide-react';

function formatCurrencyExact(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export default function SpendingAverageBar({ item }) {
  const IconComponent = item.icon && Icons[item.icon] ? Icons[item.icon] : Icons.Circle;
  const iconColor = item.color || '#64748b';

  const displayAmount = Math.abs(item.spent);
  const referenceAmount = item.average || 0;
  const diff = displayAmount - referenceAmount;

  const isOverAverage = referenceAmount > 0 && displayAmount > referenceAmount;
  const isNearAverage = referenceAmount > 0 && displayAmount >= referenceAmount * 0.75 && displayAmount < referenceAmount;

  let progressColor;
  if (isOverAverage) {
    progressColor = 'rgba(254, 202, 202, 0.85)';
  } else if (isNearAverage) {
    progressColor = 'rgba(254, 240, 138, 0.85)';
  } else {
    progressColor = 'rgba(187, 247, 208, 0.85)';
  }

  let diffColor;
  if (isOverAverage) {
    diffColor = 'text-red-700';
  } else if (referenceAmount > 0) {
    diffColor = 'text-emerald-700';
  } else {
    diffColor = 'text-slate-400';
  }

  const diffLabel = referenceAmount > 0
    ? (isOverAverage
        ? `${formatCurrencyExact(Math.abs(diff))} over avg`
        : `${formatCurrencyExact(Math.abs(diff))} under avg`)
    : '';

  const barMax = Math.max(displayAmount, referenceAmount);
  const fillWidth = barMax > 0 ? (displayAmount / barMax) * 100 : 0;
  const averageMarkerPct = barMax > 0 && referenceAmount > 0 ? (referenceAmount / barMax) * 100 : 0;

  const [animatedWidth, setAnimatedWidth] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setAnimatedWidth(fillWidth), 50);
    return () => clearTimeout(timer);
  }, [fillWidth]);

  return (
    <div className="group relative">
      <div
        className="relative h-7 rounded-lg overflow-hidden shadow-sm border border-slate-200 transition-all duration-200 hover:shadow-md"
        style={{ backgroundColor: '#f8fafc' }}
      >
        <div
          className="absolute left-0 top-0 h-full transition-all duration-700 ease-out"
          style={{ width: `${animatedWidth}%`, backgroundColor: progressColor }}
        />
        {referenceAmount > 0 && isOverAverage && (
          <div
            className="absolute top-0 h-full w-0.5 bg-slate-500 z-20 opacity-50"
            style={{ left: `${averageMarkerPct}%` }}
            title={`6-mo avg: ${formatCurrencyExact(referenceAmount)}`}
          />
        )}
        <div className="absolute inset-0 flex items-center justify-between px-3 z-10">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <IconComponent className="w-3.5 h-3.5 flex-shrink-0" style={{ color: iconColor }} />
            <span className="font-semibold text-sm truncate text-slate-900">
              {item.categoryName}
            </span>
          </div>
          {diffLabel && (
            <span className={`text-xs font-bold flex-shrink-0 ml-2 ${diffColor}`}>
              {diffLabel}
            </span>
          )}
          <span className="text-sm font-bold tabular-nums flex-shrink-0 ml-2 text-slate-900">
            {formatCurrencyExact(displayAmount)}
          </span>
        </div>
      </div>
    </div>
  );
}
