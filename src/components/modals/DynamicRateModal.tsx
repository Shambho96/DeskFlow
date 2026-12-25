import React, { useMemo, useState } from 'react';
import { CalendarRange, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { useCategoryRateOverrides } from '../../hooks/useOperations';
import { addDaysToIsoDate, getTodayIsoDate, parseLocalIsoDate } from '../../lib/bookingValidation';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { DatePicker } from '../ui/DatePicker';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../ui/Select';
import { cn, formatCurrency } from '../../lib/utils';
import type { BackendRoomCategory } from '../../types/hotel';

interface DynamicRateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: BackendRoomCategory[];
}

const WEEKDAY_PILLS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export const DynamicRateModal: React.FC<DynamicRateModalProps> = ({
  open,
  onOpenChange,
  categories,
}) => {
  const activeCategories = useMemo(
    () => categories.filter(c => c.isActive !== false),
    [categories]
  );

  const [categoryIdStr, setCategoryIdStr] = useState<string>('');
  const [fromDate, setFromDate] = useState<string>(() => getTodayIsoDate());
  const [toDate, setToDate] = useState<string>(() => addDaysToIsoDate(getTodayIsoDate(), 6));
  const [rateInput, setRateInput] = useState<string>('');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([]);
  const [busy, setBusy] = useState<boolean>(false);

  const effectiveCategoryId = Number(categoryIdStr || activeCategories[0]?.id || 0);
  const selectedCategory = activeCategories.find(c => c.id === effectiveCategoryId);

  const { overrides, upsertRateOverrides, deleteRateOverrides } = useCategoryRateOverrides(
    fromDate,
    toDate,
    effectiveCategoryId || undefined,
    open && effectiveCategoryId > 0
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveCategoryId || !rateInput.trim()) {
      toast.error('Select a room category and enter an override rate.');
      return;
    }
    if (toDate < fromDate) {
      toast.error('End date cannot be before start date.');
      return;
    }
    setBusy(true);
    try {
      const updated = await upsertRateOverrides({
        categoryId: effectiveCategoryId,
        fromDate,
        toDate,
        rate: Number(rateInput),
        daysOfWeek: daysOfWeek.length > 0 ? daysOfWeek : undefined,
      });
      toast.success(`Updated ${updated.length} dynamic rate date(s).`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to update rate overrides.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetRange = async () => {
    if (!effectiveCategoryId) return;
    setBusy(true);
    try {
      const count = await deleteRateOverrides({
        categoryId: effectiveCategoryId,
        fromDate,
        toDate,
        daysOfWeek: daysOfWeek.length > 0 ? daysOfWeek : undefined,
      });
      toast.success(
        count > 0
          ? `Reset ${count} date override(s) back to base rate.`
          : 'No overrides existed in this date range.'
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to reset overrides.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] rounded-2xl p-0 overflow-hidden shadow-2xl gap-0">
        <div className="px-6 py-4 bg-[var(--muted)]/50 border-b border-[var(--border)]">
          <DialogHeader className="pr-8">
            <DialogTitle className="text-base font-extrabold flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-[var(--primary)]/12 border border-[var(--primary)]/25 flex items-center justify-center shrink-0">
                <CalendarRange className="w-4 h-4 text-[var(--primary)]" />
              </span>
              <span>Dynamic Rate Calendar</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--muted-foreground)] mt-1">
              Override nightly room rates for weekends, holidays, or seasonal peak date ranges.
            </DialogDescription>
          </DialogHeader>
        </div>

        <form onSubmit={handleSave}>
          <div className="p-6 space-y-5 text-xs">
            {/* Room Category Custom Dropdown */}
            <div className="space-y-1.5">
              <label
                htmlFor="rate-category-select"
                className="block text-xs font-semibold text-[var(--muted-foreground)]"
              >
                Room Category
              </label>
              <Select
                value={effectiveCategoryId ? String(effectiveCategoryId) : ''}
                onValueChange={val => setCategoryIdStr(val)}
              >
                <SelectTrigger
                  id="rate-category-select"
                  aria-label="Room category"
                  className="h-10 rounded-xl bg-[var(--background)] text-xs font-semibold"
                >
                  <SelectValue placeholder="Select a room category" />
                </SelectTrigger>
                <SelectContent>
                  {activeCategories.map(cat => (
                    <SelectItem key={cat.id} value={String(cat.id)}>
                      {cat.name} (Base {formatCurrency(cat.basePrice)}/night)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Date Range + Override Rate */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--muted-foreground)]">
                  From Date
                </label>
                <DatePicker
                  value={fromDate}
                  onChange={next => {
                    setFromDate(next);
                    if (toDate < next) setToDate(next);
                  }}
                  variant="input"
                  align="start"
                  ariaLabel="Rate override start date"
                  className="h-10 rounded-xl text-xs font-semibold"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--muted-foreground)]">
                  To Date
                </label>
                <DatePicker
                  value={toDate}
                  min={fromDate}
                  onChange={setToDate}
                  variant="input"
                  align="center"
                  ariaLabel="Rate override end date"
                  className="h-10 rounded-xl text-xs font-semibold"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="rate-override-input"
                  className="block text-xs font-semibold text-[var(--muted-foreground)]"
                >
                  Override Rate (₹)
                </label>
                <Input
                  id="rate-override-input"
                  name="overrideRate"
                  type="number"
                  min={0}
                  step={50}
                  placeholder={selectedCategory ? String(selectedCategory.basePrice) : 'Enter rate'}
                  value={rateInput}
                  onChange={e => setRateInput(e.target.value)}
                  required
                  className="h-10 rounded-xl text-xs font-mono font-bold"
                />
              </div>
            </div>

            {/* Applicable Days of Week */}
            <div className="p-4 rounded-xl bg-[var(--muted)]/40 border border-[var(--border)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-[var(--foreground)]">
                  Applicable Days {daysOfWeek.length === 0 ? '(All Days in Range)' : `(${daysOfWeek.length} selected)`}
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDaysOfWeek([])}
                    className="text-[var(--primary)] font-bold hover:underline cursor-pointer"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setDaysOfWeek([4, 5, 6])}
                    className="text-[var(--primary)] font-bold hover:underline cursor-pointer"
                  >
                    Fri–Sun
                  </button>
                  <button
                    type="button"
                    onClick={() => setDaysOfWeek([0, 1, 2, 3])}
                    className="text-[var(--primary)] font-bold hover:underline cursor-pointer"
                  >
                    Mon–Thu
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAY_PILLS.map((dayLabel, idx) => {
                  const active = daysOfWeek.includes(idx);
                  return (
                    <button
                      key={dayLabel}
                      type="button"
                      onClick={() =>
                        setDaysOfWeek(prev =>
                          prev.includes(idx) ? prev.filter(d => d !== idx) : [...prev, idx].sort()
                        )
                      }
                      className={cn(
                        'h-8 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer',
                        active
                          ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)] shadow-2xs'
                          : 'bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
                      )}
                    >
                      {dayLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Overrides in Selected Range */}
            {overrides.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Active Overrides ({overrides.length} date{overrides.length !== 1 ? 's' : ''})
                </div>
                <div className="max-h-40 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--background)] divide-y divide-[var(--border)] text-[11px]">
                  {overrides.map(ov => {
                    const basePrice = selectedCategory?.basePrice ?? 0;
                    const diff = ov.rate - basePrice;
                    const weekday = parseLocalIsoDate(ov.rateDate).toLocaleDateString('en-IN', {
                      weekday: 'short',
                    });
                    return (
                      <div key={ov.id} className="flex items-center justify-between px-3.5 py-2">
                        <span className="font-mono font-semibold">
                          {ov.rateDate}{' '}
                          <span className="text-[var(--muted-foreground)] font-sans">({weekday})</span>
                        </span>
                        <span className="flex items-center gap-2">
                          {basePrice > 0 && diff !== 0 && (
                            <span
                              className={cn(
                                'px-1.5 py-0.5 rounded-md text-[10px] font-bold',
                                diff > 0
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              )}
                            >
                              {diff > 0 ? `+₹${diff}` : `-₹${Math.abs(diff)}`}
                            </span>
                          )}
                          <span className="font-bold font-mono text-[var(--foreground)]">
                            {formatCurrency(ov.rate)}
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="px-6 py-4 bg-[var(--muted)]/40 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy || !effectiveCategoryId}
              onClick={handleResetRange}
              className="h-9 px-3.5 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Range</span>
            </Button>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                className="h-9 px-4 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={busy || !effectiveCategoryId}
                className="h-9 px-4 rounded-xl text-xs font-bold bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 cursor-pointer"
              >
                {busy ? 'Saving...' : 'Save Rate Override'}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
