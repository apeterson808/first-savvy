import React, { useState, useRef, useEffect, useMemo, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { Check, X, ChevronDown } from 'lucide-react';

const SECTION_COLORS = {
  asset: 'bg-emerald-500',
  liability: 'bg-rose-500',
  income: 'bg-blue-500',
  expense: 'bg-amber-500',
  equity: 'bg-violet-500',
};

export default function AccountNamePicker({
  templates = [],
  value = '',
  onChange,
  existingNames = [],
  usedTemplateIds = null,
  disabled = false,
  placeholder = 'Enter account name...',
  label = 'Name',
  filterSection = null,
  filterAccountType = null,
  filterDetailType = null,
}) {
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const [menuPos, setMenuPos] = useState(null);
  const inputRef = useRef(null);
  const wrapperRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    setInputValue(value || '');
  }, [value]);

  useEffect(() => {
    if (open) {
      const handle = (e) => {
        if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
          setOpen(false);
        }
      };
      const handleScroll = () => {
        updateMenuPos();
      };
      document.addEventListener('mousedown', handle);
      window.addEventListener('resize', handleScroll);
      const scrollParent = findScrollParent(wrapperRef.current);
      if (scrollParent) scrollParent.addEventListener('scroll', handleScroll, true);
      return () => {
        document.removeEventListener('mousedown', handle);
        window.removeEventListener('resize', handleScroll);
        if (scrollParent) scrollParent.removeEventListener('scroll', handleScroll, true);
      };
    }
  }, [open]);

  const updateMenuPos = () => {
    if (!inputRef.current) return;
    const rect = inputRef.current.getBoundingClientRect();
    setMenuPos({
      top: rect.bottom + 4,
      left: rect.left,
      width: rect.width,
    });
  };

  useLayoutEffect(() => {
    if (open) updateMenuPos();
  }, [open]);

  const isDuplicate = (() => {
    if (!inputValue || !inputValue.trim()) return false;
    const normalized = inputValue.trim().toLowerCase();
    return (existingNames || []).some(n => (n || '').trim().toLowerCase() === normalized);
  })();

  const filteredTemplates = useMemo(() => {
    let result = templates;

    if (usedTemplateIds && usedTemplateIds.size > 0) {
      result = result.filter(t => !usedTemplateIds.has(t.id));
    }

    if (filterSection) {
      result = result.filter(t => t.section === filterSection);
    }
    if (filterAccountType) {
      result = result.filter(t => t.accountType === filterAccountType);
    }
    if (filterDetailType) {
      result = result.filter(t => t.detailType === filterDetailType);
    }

    if (inputValue && inputValue.trim()) {
      const normalized = inputValue.trim().toLowerCase();
      result = result.filter(t =>
        (t.default_display_name || '').toLowerCase().includes(normalized)
      );
    }

    return result;
  }, [templates, inputValue, filterSection, filterAccountType, filterDetailType, usedTemplateIds]);

  useEffect(() => {
    setHighlightIndex(-1);
  }, [inputValue, filterSection, filterAccountType, filterDetailType]);

  const hasMatches = filteredTemplates.length > 0;

  const handleSelectTemplate = (template) => {
    const name = template.default_display_name || '';
    setInputValue(name);
    setOpen(false);
    onChange?.(name, template);
    inputRef.current?.focus();
  };

  const handleInputChange = (e) => {
    const newValue = e.target.value;
    setInputValue(newValue);
    setOpen(true);

    const exactMatch = filteredTemplates.find(
      t => (t.default_display_name || '').toLowerCase() === newValue.trim().toLowerCase()
    );
    onChange?.(newValue, exactMatch || null);
  };

  const handleClear = () => {
    setInputValue('');
    setOpen(false);
    onChange?.('', null);
    inputRef.current?.focus();
  };

  const handleInputFocus = () => {
  };

  const handleKeyDown = (e) => {
    if (!open || !hasMatches) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex(prev => {
        const next = Math.min(prev + 1, filteredTemplates.length - 1);
        return next;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && highlightIndex >= 0) {
      e.preventDefault();
      const template = filteredTemplates[highlightIndex];
      if (template) handleSelectTemplate(template);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  useEffect(() => {
    if (open && highlightIndex >= 0 && listRef.current) {
      const item = listRef.current.children[highlightIndex];
      if (item) {
        item.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightIndex, open]);

  if (disabled) {
    return (
      <div className="space-y-1.5">
        {label && <Label className="text-sm font-medium">{label}</Label>}
        <div className="h-10 w-full rounded-md border border-input bg-muted/50 flex items-center px-3 text-sm text-muted-foreground">
          {placeholder}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {label && <Label className="text-sm font-medium">{label}</Label>}
      <div className="relative" ref={wrapperRef}>
        <Input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={cn(
            'h-10 pr-8',
            isDuplicate && 'border-red-500 focus-visible:ring-red-500'
          )}
        />
        {inputValue ? (
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (templates.length > 0) {
                updateMenuPos();
                setOpen(true);
                inputRef.current?.focus();
              }
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        )}

        {open && menuPos && createPortal(
          <div
            className="fixed z-[100] rounded-md border bg-popover shadow-md overflow-hidden"
            style={{
              top: `${menuPos.top}px`,
              left: `${menuPos.left}px`,
              width: `${menuPos.width}px`,
              maxHeight: '280px',
              overflowY: 'auto',
              overscrollBehavior: 'contain',
            }}
          >
            <div className="p-1" ref={listRef}>
              {hasMatches ? (
                filteredTemplates.map((template, idx) => (
                  <button
                    key={template.id || `${template.accountNumber}-${template.detailType}-${idx}`}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSelectTemplate(template)}
                    onMouseEnter={() => setHighlightIndex(idx)}
                    className={cn(
                      'w-full flex items-center gap-2 rounded-sm px-2 py-2 text-sm text-left hover:bg-accent hover:text-accent-foreground transition-colors',
                      highlightIndex === idx && 'bg-accent'
                    )}
                  >
                    <Check
                      className={cn(
                        'h-4 w-4 flex-shrink-0',
                        inputValue === template.default_display_name ? 'opacity-100' : 'opacity-0'
                      )}
                    />
                    <div className={`w-1.5 h-4 rounded-full flex-shrink-0 ${SECTION_COLORS[template.section] || 'bg-slate-400'}`} />
                    <span className="flex-1 truncate">{template.default_display_name}</span>
                    <span className="text-xs text-muted-foreground flex-shrink-0">
                      {template.sectionLabel}
                    </span>
                  </button>
                ))
              ) : (
                <div className="px-2 py-3 text-sm text-muted-foreground text-center">
                  {inputValue.trim()
                    ? 'No templates match your search'
                    : 'No templates available'}
                  <br />
                  <span className="text-xs">Type a custom name to continue</span>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
      </div>
      {isDuplicate && (
        <p className="text-xs text-red-500">
          An account with this name already exists. Please choose a different name.
        </p>
      )}
    </div>
  );
}

function findScrollParent(el) {
  let node = el?.parentElement;
  while (node) {
    const style = getComputedStyle(node);
    if (/(auto|scroll|hidden)/.test(style.overflowY)) return node;
    node = node.parentElement;
  }
  return null;
}
