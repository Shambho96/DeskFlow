import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface SearchableSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  searchText?: string;
}

interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  prefix?: string;
  placement?: 'bottom' | 'top';
  align?: 'left' | 'right';
  variant?: 'default' | 'purple';
  className?: string;
  menuClassName?: string;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Select...',
  searchPlaceholder = 'Search...',
  emptyText = 'No matches found',
  prefix,
  placement = 'bottom',
  align = 'left',
  variant = 'default',
  className,
  menuClassName,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const safeOptions = useMemo(
    () => (Array.isArray(options) ? options : []),
    [options]
  );

  const selected = useMemo(
    () => safeOptions.find(opt => opt.value === value) || null,
    [safeOptions, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return safeOptions;
    return safeOptions.filter(opt => {
      const hay = `${opt.label} ${opt.sublabel || ''} ${opt.searchText || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [safeOptions, query]);

  const handleToggle = () => {
    setOpen(prev => {
      const next = !prev;
      if (next) {
        setQuery('');
        window.setTimeout(() => searchInputRef.current?.focus(), 0);
      }
      return next;
    });
  };

  return (
    <div ref={rootRef} className={cn('relative inline-block text-left', className)}>
      <button
        type="button"
        onClick={handleToggle}
        className={cn(
          'w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer shadow-xs',
          variant === 'purple'
            ? 'bg-purple-500/10 border-purple-500/30 text-purple-700 dark:text-purple-200 hover:bg-purple-500/15'
            : 'bg-[var(--card)] border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]/50'
        )}
      >
        <span className="flex items-center gap-1.5 truncate">
          {prefix && (
            <span
              className={cn(
                'font-semibold shrink-0',
                variant === 'purple'
                  ? 'text-purple-600 dark:text-purple-300'
                  : 'text-[var(--muted-foreground)]'
              )}
            >
              {prefix}
            </span>
          )}
          <span className="truncate font-bold">{selected ? selected.label : placeholder}</span>
        </span>
        <ChevronDown
          className={cn(
            'w-3.5 h-3.5 shrink-0 transition-transform duration-150',
            open && 'rotate-180',
            variant === 'purple'
              ? 'text-purple-600 dark:text-purple-300'
              : 'text-[var(--muted-foreground)]'
          )}
        />
      </button>

      {open && (
        <div
          className={cn(
            'absolute z-[10000] w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--border)] bg-[var(--popover)] text-[var(--popover-foreground)] shadow-2xl overflow-hidden',
            align === 'right' ? 'right-0' : 'left-0',
            placement === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5',
            menuClassName
          )}
        >
          <div className="p-2 border-b border-[var(--border)] bg-[var(--muted)]/40">
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)]">
              <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full bg-transparent text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none"
              />
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto p-1 space-y-0.5">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-[11px] text-[var(--muted-foreground)]">
                {emptyText}
              </div>
            ) : (
              filtered.map(opt => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={cn(
                      'w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer',
                      isSelected
                        ? 'bg-[var(--primary)]/15 text-[var(--primary)] font-bold'
                        : 'text-[var(--foreground)] hover:bg-[var(--muted)]/60'
                    )}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.sublabel && (
                        <div className="text-[10px] text-[var(--muted-foreground)] truncate">
                          {opt.sublabel}
                        </div>
                      )}
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-[var(--primary)]" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
