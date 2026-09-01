import React, { useState, useRef, useEffect } from 'react';
import { formatAccountingAmountNoCents } from '@/utils/cadenceUtils';
import { Loader2 } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export default function InlineEditableAmount({
  value,
  cadence,
  isActiveCadence,
  onUpdate,
  isLoading = false,
  hasBorder = false,
  isMonthlyColumn = false,
  disabled = false,
  className = '',
  cellClassName = '',
  isSuggested = false,
  suppressTooltip = false
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing, value]);

  const handleClick = () => {
    if (isLoading || disabled) return;
    setInputValue(Math.round(value).toLocaleString('en-US'));
    setIsEditing(true);
  };

  const handleBlur = () => {
    if (isSuggested) {
      setIsEditing(false);
      setInputValue('');
      return;
    }
    handleSave();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Escape') {
      setIsEditing(false);
      setInputValue('');
    }
  };

  const handleSave = async () => {
    const numericValue = parseInt(inputValue.replace(/,/g, '')) || 0;

    if (numericValue < 0) {
      setIsEditing(false);
      setInputValue('');
      return;
    }

    if (numericValue === Math.round(value)) {
      setIsEditing(false);
      setInputValue('');
      return;
    }

    setIsEditing(false);
    await onUpdate(numericValue, cadence);
    setInputValue('');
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

  const formatted = formatAccountingAmountNoCents(value);

  if (isEditing) {
    return (
      <td className={`py-2 px-3 ${isMonthlyColumn ? 'bg-slate-50/50' : ''} ${cellClassName}`}>
        <div className="flex w-full items-center">
          <span className="text-slate-400 text-sm select-none hidden md:inline">$</span>
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={handleInputChange}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            className="flex-1 text-right bg-transparent focus:outline-none tabular-nums text-sm border-0 min-w-0"
          />
        </div>
      </td>
    );
  }

  const cellContent = (
    <td
      className={`py-2 px-3 ${disabled ? 'cursor-default' : 'cursor-pointer hover:bg-slate-50/70'} transition-colors ${
        isLoading ? 'opacity-50' : ''
      } ${isMonthlyColumn ? 'bg-slate-50/50' : ''} ${cellClassName}`}
      onClick={handleClick}
    >
      {isLoading ? (
        <>
          <span className={`block md:hidden text-right tabular-nums text-sm ${isMonthlyColumn ? 'font-semibold' : ''} ${className}`}>
            ${formatted.amount}
          </span>
          <div className="hidden md:flex w-full items-center">
            <Loader2 className="h-3 w-3 animate-spin mr-1" />
            <span className="text-slate-400 text-sm select-none">$</span>
            <span className={`flex-1 text-right tabular-nums text-sm ${isMonthlyColumn ? 'font-semibold' : ''} ${className}`}>
              {formatted.amount}
            </span>
          </div>
        </>
      ) : (
        <>
          <span className={`block md:hidden text-right tabular-nums text-sm ${isMonthlyColumn ? 'font-semibold' : ''} ${className}`}>
            ${formatted.amount}
          </span>
          <div className="hidden md:flex w-full items-center">
            <span className={`text-sm select-none ${className.includes('text-slate') ? '' : 'text-slate-400'}`}>$</span>
            <span className={`flex-1 text-right tabular-nums text-sm ${isMonthlyColumn ? 'font-semibold' : ''} ${className}`}>
              {formatted.amount}
            </span>
          </div>
        </>
      )}
    </td>
  );

  if (isSuggested && !suppressTooltip) {
    return (
      <TooltipProvider>
        <Tooltip delayDuration={200}>
          <TooltipTrigger asChild>
            {cellContent}
          </TooltipTrigger>
          <TooltipContent>
            <p className="text-xs">Suggested amount based on historical spending</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return cellContent;
}
