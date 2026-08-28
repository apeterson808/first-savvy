import React, { useState, useRef, useEffect } from 'react';
import { Popover, PopoverContent, PopoverAnchor } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { Check, ChevronDown, X } from 'lucide-react';

export default function DisplayNameCombobox({
  templates = [],
  value = '',
  onChange,
  existingNames = [],
  disabled = false,
  placeholder = 'Select a name...',
  label = 'Display Name',
}) {
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (value) {
      setInputValue(value);
    } else {
      setInputValue('');
    }
  }, [value]);

  const isDuplicate = (() => {
    if (!inputValue || !inputValue.trim()) return false;
    const normalized = inputValue.trim().toLowerCase();
    return (existingNames || []).some(n => (n || '').trim().toLowerCase() === normalized);
  })();

  const handleSelectTemplate = (template) => {
    const name = template.default_display_name || '';
    setInputValue(name);
    setOpen(false);
    onChange?.(name, template);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleInputChange = (e) => {
    const newValue = e.target.value;
    setInputValue(newValue);
    onChange?.(newValue, null);
  };

  const handleClear = () => {
    setInputValue('');
    setOpen(false);
    onChange?.('', null);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleInputFocus = () => {
    if (!disabled) setOpen(true);
  };

  const handleInputBlur = () => {
    setTimeout(() => {
      if (!containerRef.current?.contains(document.activeElement)) {
        setOpen(false);
      }
    }, 150);
  };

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
    <div className="space-y-1.5" ref={containerRef}>
      {label && <Label className="text-sm font-medium">{label}</Label>}
      <Popover open={open} onOpenChange={setOpen}>
        <div className="relative">
          <PopoverAnchor asChild>
            <div className="relative">
              <Input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={handleInputChange}
                onFocus={handleInputFocus}
                onBlur={handleInputBlur}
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
                  onMouseDown={(e) => { e.preventDefault(); }}
                  onClick={handleClear}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseDown={(e) => { e.preventDefault(); }}
                  onClick={() => { setOpen(true); inputRef.current?.focus(); }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              )}
            </div>
          </PopoverAnchor>
          <PopoverContent
            className="w-[--radix-popover-trigger-width] p-0"
            align="start"
            onOpenAutoFocus={(e) => e.preventDefault()}
          >
            <div className="max-h-[280px] overflow-auto p-1">
              {templates.length === 0 ? (
                <div className="px-3 py-4 text-sm text-muted-foreground text-center">
                  No default names available. Start typing to create your own.
                </div>
              ) : (
                <>
                  <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    Suggested Names
                  </div>
                  {templates.map((template, idx) => (
                    <button
                      key={template.id || idx}
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); }}
                      onClick={() => handleSelectTemplate(template)}
                      className={cn(
                        'w-full flex items-center gap-2 rounded-sm px-2 py-2 text-sm text-left hover:bg-accent hover:text-accent-foreground transition-colors',
                        inputValue === template.default_display_name && 'bg-accent'
                      )}
                    >
                      <Check
                        className={cn(
                          'h-4 w-4 flex-shrink-0',
                          inputValue === template.default_display_name ? 'opacity-100' : 'opacity-0'
                        )}
                      />
                      <span>{template.default_display_name}</span>
                    </button>
                  ))}
                  <div className="border-t mt-1 pt-1">
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); }}
                      onClick={() => {
                        setInputValue('');
                        setOpen(false);
                        setTimeout(() => inputRef.current?.focus(), 0);
                      }}
                      className="w-full flex items-center gap-2 rounded-sm px-2 py-2 text-sm text-left hover:bg-accent hover:text-accent-foreground transition-colors text-blue-600"
                    >
                      <span className="text-xs">Type a custom name...</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </PopoverContent>
        </div>
      </Popover>
      {isDuplicate && (
        <p className="text-xs text-red-500">
          An account with this name already exists. Please choose a different name.
        </p>
      )}
    </div>
  );
}
