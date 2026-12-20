import React, { useState } from 'react';
import { Clock, ChevronDown } from 'lucide-react';
import { Popover, PopoverTrigger, PopoverContent } from './Popover';
import { cn } from '../../lib/utils';

export interface TimePickerProps {
  value: string; // 24-hour "HH:MM"
  onChange: (value: string) => void;
  disabled?: boolean;
  align?: 'start' | 'center' | 'end';
  ariaLabel?: string;
  className?: string;
}

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES_5 = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

function parse24h(value: string): { hour24: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec((value || '').trim());
  if (!match) return { hour24: 12, minute: 0 };
  const h = Math.max(0, Math.min(23, Number(match[1])));
  const m = Math.max(0, Math.min(59, Number(match[2])));
  return { hour24: h, minute: m };
}

function format24h(hour24: number, minute: number): string {
  return `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function format12hDisplay(value: string): string {
  const { hour24, minute } = parse24h(value);
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`;
}

export const TimePicker: React.FC<TimePickerProps> = ({
  value,
  onChange,
  disabled = false,
  align = 'start',
  ariaLabel = 'Select time',
  className,
}) => {
  const [open, setOpen] = useState(false);
  const { hour24, minute } = parse24h(value);
  const period: 'AM' | 'PM' = hour24 >= 12 ? 'PM' : 'AM';
  const currentHour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  const setHour12 = (h12: number) => {
    const nextHour24 = period === 'AM' ? (h12 === 12 ? 0 : h12) : h12 === 12 ? 12 : h12 + 12;
    onChange(format24h(nextHour24, minute));
  };

  const setMinuteVal = (m: number) => {
    onChange(format24h(hour24, m));
  };

  const setPeriodVal = (nextPeriod: 'AM' | 'PM') => {
    if (nextPeriod === period) return;
    const nextHour24 =
      nextPeriod === 'AM'
        ? currentHour12 === 12
          ? 0
          : currentHour12
        : currentHour12 === 12
        ? 12
        : currentHour12 + 12;
    onChange(format24h(nextHour24, minute));
  };

  return (
    <Popover open={disabled ? false : open} onOpenChange={nextOpen => !disabled && setOpen(nextOpen)}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          className={cn(
            'flex items-center justify-between gap-2 w-full h-10 px-3 rounded-lg border border-[var(--input)] bg-[var(--background)] text-sm font-medium text-[var(--foreground)] hover:border-[var(--ring)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] transition-all cursor-pointer select-none',
            disabled && 'opacity-50 cursor-not-allowed pointer-events-none',
            className
          )}
        >
          <span className="flex items-center gap-2 truncate tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[var(--muted-foreground)] shrink-0" />
            <span>{format12hDisplay(value)}</span>
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-[var(--muted-foreground)] shrink-0" />
        </button>
      </PopoverTrigger>

      <PopoverContent align={align} className="w-72 p-3 space-y-3">
        {/* Header: Current Selection + AM/PM Toggle */}
        <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[var(--primary)]" />
            <span className="text-xs font-bold text-[var(--foreground)] tabular-nums">
              {format12hDisplay(value)}
            </span>
          </div>
          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--muted)]/60 p-0.5">
            {(['AM', 'PM'] as const).map(p => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriodVal(p)}
                className={cn(
                  'px-2.5 py-0.5 text-[11px] font-bold rounded-md transition-all cursor-pointer',
                  period === p
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                )}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Hour Grid */}
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)] mb-1.5">
            Hour
          </div>
          <div className="grid grid-cols-6 gap-1">
            {HOURS_12.map(h => {
              const isSelected = currentHour12 === h;
              return (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHour12(h)}
                  className={cn(
                    'h-7 rounded-md text-xs font-semibold tabular-nums transition-colors cursor-pointer',
                    isSelected
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                      : 'bg-[var(--muted)]/50 text-[var(--foreground)] hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)]'
                  )}
                >
                  {String(h).padStart(2, '0')}
                </button>
              );
            })}
          </div>
        </div>

        {/* Minute Grid */}
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)] mb-1.5">
            Minute
          </div>
          <div className="grid grid-cols-6 gap-1">
            {MINUTES_5.map(mStr => {
              const mNum = Number(mStr);
              const isSelected = minute === mNum;
              return (
                <button
                  key={mStr}
                  type="button"
                  onClick={() => {
                    setMinuteVal(mNum);
                    setOpen(false);
                  }}
                  className={cn(
                    'h-7 rounded-md text-xs font-semibold tabular-nums transition-colors cursor-pointer',
                    isSelected
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                      : 'bg-[var(--muted)]/50 text-[var(--foreground)] hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)]'
                  )}
                >
                  {mStr}
                </button>
              );
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};
