import React, { useState, useRef, useEffect } from 'react';
import * as Icons from 'lucide-react';
import { ChevronDown, ChevronRight, GripVertical, Plus, X } from 'lucide-react';
import { convertCadence } from '@/utils/cadenceUtils';
import { startOfMonth, endOfMonth, differenceInDays } from 'date-fns';
import { Loader2 } from 'lucide-react';

function adjustColorOpacity(hex, opacity = 0.5) {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = num >> 16;
  const g = (num >> 8) & 0x00ff;
  const b = num & 0x0000ff;
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

export default function EditableBudgetPill({
  budget,
  actualAmount = 0,
  isIncome = false,
  isChild = false,
  isParent = false,
  allocatedAmount = null,
  isExpanded = false,
  onToggle = null,
  onAmountChange = null,
  onActivate = null,
  onRemove = null,
  isSuggested = false,
  isLoading = false,
  dragHandleProps = null,
  suggestedAmount = null,
  isSelected = false,
  onSelect = null,
}) {
  const categoryData = budget.chartAccount;
  const IconComponent = categoryData?.icon && Icons[categoryData.icon] ? Icons[categoryData.icon] : Icons.Circle;
  const iconColor = categoryData?.color || '#64748b';

  const baseAmount = parseFloat(budget.allocated_amount || 0);
  const rolloverAmount = parseFloat(budget.accumulated_rollover || 0);
  const rolloverEnabled = budget.rollover_enabled || false;
  const effectiveBaseAmount = rolloverEnabled ? baseAmount + rolloverAmount : baseAmount;

  const budgetedAmount = allocatedAmount !== null ? allocatedAmount : convertCadence(
    effectiveBaseAmount,
    budget.cadence || 'monthly',
    'monthly'
  );

  const suggestedDisplayAmount = isSuggested && suggestedAmount != null ? suggestedAmount : 0;

  const displayAmount = !isIncome ? Math.abs(actualAmount) : actualAmount;
  const percentage = budgetedAmount > 0 ? (displayAmount / budgetedAmount) * 100 : 0;
  const remaining = budgetedAmount - displayAmount;
  const isOverBudget = percentage >= 100;
  const isNearLimit = percentage >= 75 && percentage < 100;

  let progressColor, bgColor;
  bgColor = isSuggested ? '#f8fafc' : '#f8fafc';

  if (isSuggested) {
    progressColor = adjustColorOpacity(iconColor, 0.3);
    bgColor = '#f1f5f9';
  } else if (isIncome) {
    progressColor = 'rgba(134, 239, 172, 0.85)';
  } else if (isOverBudget) {
    progressColor = 'rgba(239, 68, 68, 0.85)';
    bgColor = '#fef2f2';
  } else if (isNearLimit) {
    progressColor = 'rgba(251, 191, 36, 0.85)';
  } else {
    progressColor = 'rgba(134, 239, 172, 0.85)';
  }

  const displayPercentage = Math.min(percentage, 100);

  const now = new Date();
  const monthStartDate = startOfMonth(now);
  const monthEndDate = endOfMonth(now);
  const totalDaysInMonth = differenceInDays(monthEndDate, monthStartDate) + 1;
  const daysPassed = differenceInDays(now, monthStartDate) + 1;
  const monthProgressPercentage = (daysPassed / totalDaysInMonth) * 100;

  const [animatedWidth, setAnimatedWidth] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setAnimatedWidth(displayPercentage);
    }, 50);
    return () => clearTimeout(timer);
  }, [displayPercentage]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handlePillClick = () => {
    if (budget?.chart_account_id && onSelect) {
      onSelect(budget.chart_account_id);
    }
  };

  const handleAmountClick = (e) => {
    e.stopPropagation();
    if (isLoading) return;
    const amountToEdit = isSuggested && suggestedAmount != null ? suggestedAmount : budgetedAmount;
    setInputValue(Math.round(amountToEdit).toLocaleString('en-US'));
    setIsEditing(true);
  };

  const handleSave = async () => {
    const numericValue = parseInt(inputValue.replace(/,/g, '')) || 0;
    setIsEditing(false);
    setInputValue('');

    if (numericValue < 0) return;
    if (numericValue === Math.round(budgetedAmount)) return;

    if (isSuggested && onActivate) {
      await onActivate(numericValue);
    } else if (onAmountChange) {
      await onAmountChange(numericValue);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsEditing(false);
      setInputValue('');
    }
  };

  const handleInputChange = (e) => {
    const clean = e.target.value.replace(/[^\d]/g, '');
    if (clean === '') {
      setInputValue('');
    } else {
      const num = parseInt(clean);
      if (!isNaN(num)) setInputValue(num.toLocaleString('en-US'));
    }
  };

  const pillBorderClass = isSuggested
    ? 'border-dashed border-slate-300'
    : isSelected
    ? 'border-2 border-blue-400 ring-1 ring-blue-200'
    : 'border-slate-200';

  return (
    <div className="group relative">
      <div
        className={`relative h-7 rounded-lg overflow-hidden shadow-sm border ${pillBorderClass} cursor-pointer hover:shadow-md transition-all duration-200`}
        style={{ backgroundColor: bgColor }}
        onClick={handlePillClick}
      >
        <div
          className="absolute left-0 top-0 h-full transition-all duration-700 ease-out"
          style={{
            width: `${animatedWidth}%`,
            backgroundColor: progressColor,
          }}
        />

        {/* Month progress indicator line */}
        <div
          className="absolute top-0 h-full w-0.5 bg-slate-400 z-20 opacity-60"
          style={{ left: `${monthProgressPercentage}%` }}
          title={`${daysPassed} of ${totalDaysInMonth} days through the month`}
        />

        <div className="absolute inset-0 flex items-center justify-between px-3 z-10">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {/* Drag handle */}
            {dragHandleProps && (
              <button
                {...dragHandleProps}
                onClick={(e) => e.stopPropagation()}
                className="flex-shrink-0 -ml-2 p-0.5 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 hover:bg-slate-200/50 rounded transition-all duration-150 touch-none"
              >
                <GripVertical className="w-3.5 h-3.5 text-slate-400" />
              </button>
            )}
            {isParent && onToggle ? (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle();
                }}
                className="flex-shrink-0 -ml-1 p-0.5 hover:bg-slate-200/50 rounded transition-colors duration-200"
              >
                {isExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-600" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                )}
              </button>
            ) : null}
            <IconComponent
              className="w-3.5 h-3.5 flex-shrink-0"
              style={{ color: isSuggested ? adjustColorOpacity(iconColor, 0.5) : iconColor }}
            />
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span
                className={`font-semibold text-sm truncate ${
                  isSuggested ? 'text-slate-500 italic' : 'text-slate-900'
                }`}
              >
                {categoryData?.display_name || 'Unknown Category'}
              </span>
              {isSuggested && (
                <span className="text-[10px] font-medium text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded flex-shrink-0">
                  suggested
                </span>
              )}
              <span className="text-xs text-slate-400 font-normal flex-shrink-0">
                {percentage.toFixed(0)}%
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0 ml-3">
            {isLoading ? (
              <Loader2 className="w-3 h-3 animate-spin text-slate-400" />
            ) : (
              <div className="flex items-center gap-1.5 text-xs font-medium">
                <span className="text-slate-900">
                  ${Math.abs(actualAmount).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                </span>
                <span className="text-slate-400">/</span>
                {isEditing ? (
                  <span
                    className="flex items-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="text-slate-400 text-xs select-none">$</span>
                    <input
                      ref={inputRef}
                      type="text"
                      value={inputValue}
                      onChange={handleInputChange}
                      onKeyDown={handleKeyDown}
                      onBlur={handleSave}
                      className="w-16 text-right bg-white border border-slate-300 rounded px-1 py-0.5 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-400"
                    />
                  </span>
                ) : (
                  <span
                    className={`${
                      isSuggested
                        ? 'text-slate-400 italic hover:text-slate-600 hover:bg-slate-100 rounded px-1 cursor-pointer'
                        : 'text-slate-600 hover:text-slate-900 hover:underline cursor-pointer'
                    } transition-all`}
                    onClick={handleAmountClick}
                    title={isSuggested ? 'Click to set amount and activate' : 'Click to edit budget amount'}
                  >
                    ${(isSuggested ? Math.abs(suggestedDisplayAmount) : Math.abs(budgetedAmount)).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                  </span>
                )}
              </div>
            )}
            {isSuggested && onActivate && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const numericValue = isEditing
                    ? parseInt(inputValue.replace(/,/g, '')) || 0
                    : (suggestedAmount != null ? suggestedAmount : 0);
                  setIsEditing(false);
                  setInputValue('');
                  onActivate(numericValue);
                }}
                className="flex-shrink-0 flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded px-1.5 py-0.5 transition-all"
                title="Add this suggested category to your budget"
              >
                <Plus className="w-3 h-3" />
                Add
              </button>
            )}
            {!isSuggested && onRemove && (
              <button
                onClick={(e) => { e.stopPropagation(); onRemove(); }}
                className="flex-shrink-0 flex items-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded p-0.5 transition-all opacity-0 group-hover:opacity-100"
                title="Remove from budget"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
