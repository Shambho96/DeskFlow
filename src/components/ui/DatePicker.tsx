import React, { useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Popover, PopoverTrigger, PopoverContent } from './Popover';
import { Button } from './Button';
import { cn } from '../../lib/utils';

export interface DatePickerProps {
  value: string; // ISO date format YYYY-MM-DD (or empty string '')
  onChange: (date: string) => void;
  min?: string; // ISO YYYY-MM-DD
  max?: string; // ISO YYYY-MM-DD
  disabled?: boolean;
  placeholder?: string;
  clearable?: boolean;
  align?: 'start' | 'center' | 'end';
  variant?: 'default' | 'inline' | 'input';
  ariaLabel?: string;
  className?: string;
}

type CalendarView = 'days' | 'months' | 'years';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTH_SHORT_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const formatIso = (year: number, monthIndex: number, day: number): string => {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
};

const getTodayDate = (): Date => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
};

const getTodayIso = (): string => {
  const t = getTodayDate();
  return formatIso(t.getFullYear(), t.getMonth(), t.getDate());
};

const parseIsoDate = (isoStr?: string): Date | null => {
  if (!isoStr) return null;
  const parts = isoStr.split('-').map(Number);
  if (parts.length === 3 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1]) && !Number.isNaN(parts[2])) {
    const parsed = new Date(parts[0], parts[1] - 1, parts[2]);
    if (
      parsed.getFullYear() === parts[0] &&
      parsed.getMonth() === parts[1] - 1 &&
      parsed.getDate() === parts[2]
    ) {
      return parsed;
    }
  }
  return null;
};

const getInitialMonthDate = (value?: string, min?: string, max?: string): Date => {
  const parsed = parseIsoDate(value);
  if (parsed) return new Date(parsed.getFullYear(), parsed.getMonth(), 1);
  const todayIso = getTodayIso();
  if (min && todayIso < min) {
    const minDate = parseIsoDate(min);
    if (minDate) return new Date(minDate.getFullYear(), minDate.getMonth(), 1);
  }
  if (max && todayIso > max) {
    const maxDate = parseIsoDate(max);
    if (maxDate) return new Date(maxDate.getFullYear(), maxDate.getMonth(), 1);
  }
  const today = getTodayDate();
  return new Date(today.getFullYear(), today.getMonth(), 1);
};

export const DatePicker: React.FC<DatePickerProps> = ({
  value,
  onChange,
  min,
  max,
  disabled = false,
  placeholder = 'Select date',
  clearable = false,
  align = 'end',
  variant = 'default',
  ariaLabel,
  className,
}) => {
  const [open, setOpen] = useState(false);
  const [calendarView, setCalendarView] = useState<CalendarView>('days');

  const selectedDate = parseIsoDate(value);
  const todayIso = getTodayIso();

  const [viewDate, setViewDate] = useState<Date>(() => getInitialMonthDate(value, min, max));
  const [yearPageStart, setYearPageStart] = useState<number>(() => Math.floor(viewDate.getFullYear() / 12) * 12);
  const [prevSyncKey, setPrevSyncKey] = useState(`${value}|${open}`);

  // Render-time sync when value or open state changes
  const syncKey = `${value}|${open}`;
  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    if (open) {
      const nextMonthDate = getInitialMonthDate(value, min, max);
      setViewDate(nextMonthDate);
      setYearPageStart(Math.floor(nextMonthDate.getFullYear() / 12) * 12);
      setCalendarView('days');
    } else if (value) {
      const parsed = parseIsoDate(value);
      if (parsed) {
        setViewDate(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
      }
    }
  }

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const isDateDisabled = (iso: string): boolean => {
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  };

  const isMonthDisabled = (targetYear: number, targetMonth: number): boolean => {
    const firstIso = formatIso(targetYear, targetMonth, 1);
    const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
    const lastIso = formatIso(targetYear, targetMonth, lastDay);
    if (min && lastIso < min) return true;
    if (max && firstIso > max) return true;
    return false;
  };

  const isYearDisabled = (targetYear: number): boolean => {
    if (min && `${targetYear}-12-31` < min) return true;
    if (max && `${targetYear}-01-01` > max) return true;
    return false;
  };

  const handleSelectDay = (dayNum: number) => {
    const formatted = formatIso(year, month, dayNum);
    if (isDateDisabled(formatted)) return;
    onChange(formatted);
    setOpen(false);
  };

  const handleSelectToday = () => {
    if (isDateDisabled(todayIso)) return;
    onChange(todayIso);
    setOpen(false);
  };

  const handleClear = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    onChange('');
    setOpen(false);
  };

  const handlePrev = () => {
    if (calendarView === 'days') {
      setViewDate(new Date(year, month - 1, 1));
    } else if (calendarView === 'months') {
      setViewDate(new Date(year - 1, month, 1));
    } else {
      setYearPageStart(prev => prev - 12);
    }
  };

  const handleNext = () => {
    if (calendarView === 'days') {
      setViewDate(new Date(year, month + 1, 1));
    } else if (calendarView === 'months') {
      setViewDate(new Date(year + 1, month, 1));
    } else {
      setYearPageStart(prev => prev + 12);
    }
  };

  const formattedDisplay = selectedDate
    ? selectedDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : placeholder;

  const isTodayDisabled = isDateDisabled(todayIso);

  const triggerVariantClasses =
    variant === 'inline'
      ? 'inline-flex items-center gap-1.5 h-6 px-1.5 rounded-md bg-transparent border-none text-xs font-bold text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors cursor-pointer select-none whitespace-nowrap'
      : variant === 'input'
      ? 'flex items-center justify-between gap-2 w-full h-10 px-3 rounded-lg border border-[var(--input)] bg-[var(--background)] text-sm font-medium text-[var(--foreground)] hover:border-[var(--ring)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] transition-all cursor-pointer select-none'
      : 'flex items-center gap-2 h-8 px-3 rounded-lg border border-[var(--input)] bg-[var(--background)] text-xs font-semibold text-[var(--foreground)] hover:border-[var(--ring)] hover:bg-[var(--muted)] transition-all cursor-pointer shadow-sm select-none whitespace-nowrap';

  return (
    <Popover open={disabled ? false : open} onOpenChange={nextOpen => !disabled && setOpen(nextOpen)}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={ariaLabel || placeholder}
          className={cn(
            triggerVariantClasses,
            disabled && 'opacity-50 cursor-not-allowed pointer-events-none',
            className
          )}
        >
          {variant === 'input' ? (
            <>
              <span className={cn('truncate', !selectedDate && 'text-[var(--muted-foreground)] font-normal')}>
                {formattedDisplay}
              </span>
              <span className="flex items-center gap-1 shrink-0">
                {clearable && value && !disabled && (
                  <span
                    role="button"
                    tabIndex={-1}
                    aria-label="Clear date"
                    onClick={handleClear}
                    className="p-0.5 rounded hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </span>
                )}
                <CalendarIcon className="w-4 h-4 text-[var(--primary)] shrink-0" />
              </span>
            </>
          ) : (
            <>
              <CalendarIcon className={cn('text-[var(--primary)] shrink-0', variant === 'inline' ? 'w-3.5 h-3.5' : 'w-4 h-4')} />
              <span className={cn(!selectedDate && 'text-[var(--muted-foreground)] font-normal')}>
                {formattedDisplay}
              </span>
            </>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent
        align={align}
        sideOffset={6}
        collisionPadding={10}
        avoidCollisions
        className="w-[min(calc(100vw-1.5rem),18.5rem)] sm:w-72 p-3 bg-[var(--popover)] text-[var(--popover-foreground)] border border-[var(--border)] shadow-2xl"
      >
        {/* Responsive Header: Month / Year switches + Prev/Next */}
        <div className="flex items-center justify-between gap-1 mb-2.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handlePrev}
            aria-label="Previous"
            className="h-7 w-7 text-[var(--foreground)] hover:bg-[var(--muted)] rounded-lg shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>

          <div className="flex items-center justify-center gap-1 min-w-0">
            {calendarView === 'days' && (
              <>
                <button
                  type="button"
                  onClick={() => setCalendarView('months')}
                  className="px-2 py-1 rounded-lg text-xs font-bold text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors cursor-pointer truncate"
                  title="Choose month"
                >
                  {MONTH_NAMES[month]}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setYearPageStart(Math.floor(year / 12) * 12);
                    setCalendarView('years');
                  }}
                  className="px-2 py-1 rounded-lg text-xs font-bold text-[var(--primary)] hover:bg-[var(--muted)] transition-colors cursor-pointer"
                  title="Choose year"
                >
                  {year}
                </button>
              </>
            )}

            {calendarView === 'months' && (
              <button
                type="button"
                onClick={() => {
                  setYearPageStart(Math.floor(year / 12) * 12);
                  setCalendarView('years');
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-bold text-[var(--primary)] hover:bg-[var(--muted)] transition-colors cursor-pointer"
              >
                {year}
              </button>
            )}

            {calendarView === 'years' && (
              <span className="px-2 py-1 text-xs font-bold text-[var(--foreground)]">
                {yearPageStart} – {yearPageStart + 11}
              </span>
            )}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleNext}
            aria-label="Next"
            className="h-7 w-7 text-[var(--foreground)] hover:bg-[var(--muted)] rounded-lg shrink-0 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        {/* DAYS VIEW */}
        {calendarView === 'days' && (
          <>
            <div className="grid grid-cols-7 text-center text-[11px] font-bold text-[var(--muted-foreground)] mb-1.5">
              {WEEKDAYS.map(d => (
                <span key={d} className="py-0.5">
                  {d}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {[...Array(firstDayOfMonth)].map((_, i) => (
                <span key={`empty-${i}`} />
              ))}

              {[...Array(daysInMonth)].map((_, i) => {
                const dayNum = i + 1;
                const cellIso = formatIso(year, month, dayNum);
                const isSelected = Boolean(value) && cellIso === value;
                const isToday = cellIso === todayIso;
                const isDisabledDay = isDateDisabled(cellIso);

                return (
                  <button
                    key={dayNum}
                    type="button"
                    disabled={isDisabledDay}
                    onClick={() => handleSelectDay(dayNum)}
                    className={cn(
                      'h-8 sm:h-7 w-full rounded-lg font-medium text-xs flex items-center justify-center transition-colors',
                      isDisabledDay
                        ? 'text-[var(--muted-foreground)]/35 cursor-not-allowed'
                        : isSelected
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)] font-bold shadow-sm cursor-pointer'
                        : isToday
                        ? 'border border-[var(--primary)] text-[var(--primary)] font-bold hover:bg-[var(--primary)]/10 cursor-pointer'
                        : 'hover:bg-[var(--muted)] text-[var(--foreground)] cursor-pointer'
                    )}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* MONTHS VIEW */}
        {calendarView === 'months' && (
          <div className="grid grid-cols-3 gap-1.5 py-1">
            {MONTH_SHORT_NAMES.map((mName, idx) => {
              const isCurrentMonth = idx === month;
              const isDisabledMonth = isMonthDisabled(year, idx);
              return (
                <button
                  key={mName}
                  type="button"
                  disabled={isDisabledMonth}
                  onClick={() => {
                    setViewDate(new Date(year, idx, 1));
                    setCalendarView('days');
                  }}
                  className={cn(
                    'h-9 rounded-lg text-xs font-semibold transition-colors',
                    isDisabledMonth
                      ? 'text-[var(--muted-foreground)]/35 cursor-not-allowed'
                      : isCurrentMonth
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] font-bold shadow-sm cursor-pointer'
                      : 'hover:bg-[var(--muted)] text-[var(--foreground)] cursor-pointer'
                  )}
                >
                  {mName}
                </button>
              );
            })}
          </div>
        )}

        {/* YEARS VIEW */}
        {calendarView === 'years' && (
          <div className="grid grid-cols-3 gap-1.5 py-1">
            {[...Array(12)].map((_, idx) => {
              const targetYear = yearPageStart + idx;
              const isCurrentYear = targetYear === year;
              const isDisabledYear = isYearDisabled(targetYear);
              return (
                <button
                  key={targetYear}
                  type="button"
                  disabled={isDisabledYear}
                  onClick={() => {
                    setViewDate(new Date(targetYear, month, 1));
                    setCalendarView('months');
                  }}
                  className={cn(
                    'h-9 rounded-lg text-xs font-semibold transition-colors',
                    isDisabledYear
                      ? 'text-[var(--muted-foreground)]/35 cursor-not-allowed'
                      : isCurrentYear
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] font-bold shadow-sm cursor-pointer'
                      : 'hover:bg-[var(--muted)] text-[var(--foreground)] cursor-pointer'
                  )}
                >
                  {targetYear}
                </button>
              );
            })}
          </div>
        )}

        {/* Quick Footer */}
        <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-[var(--border)]">
          <button
            type="button"
            disabled={isTodayDisabled}
            onClick={handleSelectToday}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-bold transition-colors',
              isTodayDisabled
                ? 'text-[var(--muted-foreground)]/40 cursor-not-allowed'
                : 'text-[var(--primary)] hover:bg-[var(--primary)]/10 cursor-pointer'
            )}
          >
            Today
          </button>

          <div className="flex items-center gap-1.5">
            {calendarView !== 'days' && (
              <button
                type="button"
                onClick={() => setCalendarView('days')}
                className="px-2 py-1 rounded-lg text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] cursor-pointer"
              >
                Back
              </button>
            )}
            {clearable && value && (
              <button
                type="button"
                onClick={() => handleClear()}
                className="px-2 py-1 rounded-lg text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};
