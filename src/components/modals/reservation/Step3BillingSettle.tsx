import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { cn, formatCurrency } from '../../../lib/utils';
import { Input } from '../../ui/Input';
import {
  PAYMENT_METHOD_OPTIONS,
  type BookingSource,
  type PaymentMethod,
} from '../../../types/operations';

export interface PriceChangeConfirmationSummary {
  oldCategoryName: string;
  newCategoryName: string;
  oldRate: number;
  newRate: number;
  oldTotal: number;
  newTotal: number;
  difference: number;
}

interface Step3BillingSettleProps {
  isEditMode?: boolean;
  existingPaidAmount?: number;
  categoryName?: string;
  nights: number;
  isHourlyBooking?: boolean;
  bookedHours?: number;
  hourlyRate?: number;
  checkInTime?: string;
  checkOutTime?: string;
  selectedRoomNumber: string;
  isSharedBooking?: boolean;
  bookingSource: BookingSource;
  purposeOfVisit: string;
  city: string;
  stateRegion: string;
  nightlyRate: number;
  subtotal: number;
  gstRatePct?: number;
  gstTax: number;
  mealPlanName?: string;
  mealPlanSubtotal?: number;
  mealPlanTax?: number;
  grandTotal: number;
  specialRequests: string[];
  paymentMethod: PaymentMethod;
  setPaymentMethod: (pm: PaymentMethod) => void;
  paidDeposit: number;
  setPaidDeposit: (val: number) => void;
  priceChangeSummary?: PriceChangeConfirmationSummary | null;
  confirmPriceChange?: boolean;
  setConfirmPriceChange?: (confirmed: boolean) => void;
}

export const Step3BillingSettle: React.FC<Step3BillingSettleProps> = ({
  isEditMode = false,
  existingPaidAmount = 0,
  categoryName,
  nights,
  isHourlyBooking = false,
  bookedHours = 0,
  hourlyRate = 0,
  checkInTime,
  checkOutTime,
  selectedRoomNumber,
  isSharedBooking = false,
  bookingSource,
  purposeOfVisit,
  city,
  stateRegion,
  nightlyRate,
  subtotal,
  gstRatePct,
  gstTax,
  mealPlanName,
  mealPlanSubtotal = 0,
  mealPlanTax = 0,
  grandTotal,
  specialRequests,
  paymentMethod,
  setPaymentMethod,
  paidDeposit,
  setPaidDeposit,
  priceChangeSummary,
  confirmPriceChange = false,
  setConfirmPriceChange,
}) => {
  return (
    <div className="space-y-4 text-left">
      {/* Financial Summary */}
      <div className="p-4 rounded-2xl bg-[var(--muted)]/60 border border-[var(--border)] space-y-2 text-xs">
        <div className="flex justify-between">
          <span className="text-[var(--muted-foreground)]">Category &amp; Duration:</span>
          <span className="font-bold">
            {categoryName || 'Standard'} (
            {isHourlyBooking
              ? `${bookedHours} Hr${bookedHours > 1 ? 's' : ''} Hourly`
              : `${nights} Night${nights > 1 ? 's' : ''}`}
            )
          </span>
        </div>
        {(checkInTime || checkOutTime) && (
          <div className="flex justify-between">
            <span className="text-[var(--muted-foreground)]">Check-in / Check-out Time:</span>
            <span className="font-semibold">
              {checkInTime || '12:00'} &rarr; {checkOutTime || '11:00'}
            </span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-[var(--muted-foreground)]">Assigned Room:</span>
          <span className="font-bold text-[var(--primary)]">
            {selectedRoomNumber ? `Room ${selectedRoomNumber}` : 'Assign at Check-in (Category Pool)'}
          </span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-[var(--muted-foreground)]">Room Sharing:</span>
          <span
            className={cn(
              'px-2 py-0.5 rounded-full text-[10px] font-bold border',
              isSharedBooking
                ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30'
                : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)]'
            )}
          >
            {isSharedBooking ? 'Shared Bed (Separate Bill)' : 'Private Room'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--muted-foreground)]">Direct Source:</span>
          <span className="font-semibold">{bookingSource}</span>
        </div>
        {(purposeOfVisit || city || stateRegion) && (
          <div className="flex justify-between">
            <span className="text-[var(--muted-foreground)]">Trip &amp; Origin:</span>
            <span className="font-semibold text-right">
              {purposeOfVisit}
              {city ? ` • ${city}` : ''}
              {stateRegion ? `, ${stateRegion}` : ''}
            </span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-[var(--muted-foreground)]">
            {isHourlyBooking
              ? `Subtotal (${bookedHours} hr × ${formatCurrency(hourlyRate)}/hr):`
              : `Subtotal (${nights} × ${formatCurrency(nightlyRate)}):`}
          </span>
          <span>{formatCurrency(subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--muted-foreground)]">
            GST ({gstRatePct ?? ((isHourlyBooking ? hourlyRate : nightlyRate) > 7500 ? 18 : 5)}%):
          </span>
          <span>{formatCurrency(gstTax)}</span>
        </div>
        {mealPlanName && (
          <div className="flex justify-between">
            <span className="text-[var(--muted-foreground)]">
              Meal Plan ({mealPlanName} incl. tax {formatCurrency(mealPlanTax)}):
            </span>
            <span className="font-semibold">{formatCurrency(mealPlanSubtotal + mealPlanTax)}</span>
          </div>
        )}
        {specialRequests.length > 0 && (
          <div className="pt-2 border-t border-[var(--border)]">
            <span className="text-[11px] text-[var(--muted-foreground)] block mb-1 font-medium">
              Selected Requests &amp; Tags:
            </span>
            <div className="flex flex-wrap gap-1">
              {specialRequests.map(r => (
                <span
                  key={r}
                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20"
                >
                  {r}
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="pt-2 border-t border-[var(--border)] flex justify-between text-base font-black">
          <span>Grand Total:</span>
          <span className="text-[var(--primary)]">{formatCurrency(grandTotal)}</span>
        </div>
      </div>

      {/* Category Upgrade / Downgrade Price Confirmation (Policy 2) */}
      {isEditMode && priceChangeSummary && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/40 space-y-2.5 text-xs">
          <div className="flex items-start gap-2 text-amber-800 dark:text-amber-300 font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Room Category Change — Price Confirmation Required</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div>
              <span className="text-[var(--muted-foreground)]">Previous:</span>{' '}
              <strong>
                {priceChangeSummary.oldCategoryName} ({formatCurrency(priceChangeSummary.oldRate)}/N)
              </strong>
            </div>
            <div>
              <span className="text-[var(--muted-foreground)]">New:</span>{' '}
              <strong>
                {priceChangeSummary.newCategoryName} ({formatCurrency(priceChangeSummary.newRate)}/N)
              </strong>
            </div>
            <div>
              <span className="text-[var(--muted-foreground)]">Previous Total:</span>{' '}
              <strong>{formatCurrency(priceChangeSummary.oldTotal)}</strong>
            </div>
            <div>
              <span className="text-[var(--muted-foreground)]">Revised Total:</span>{' '}
              <strong>{formatCurrency(priceChangeSummary.newTotal)}</strong>
            </div>
          </div>
          <div className="font-bold text-[var(--foreground)]">
            Price Difference:{' '}
            <span className={priceChangeSummary.difference >= 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-600'}>
              {priceChangeSummary.difference >= 0 ? '+' : ''}
              {formatCurrency(priceChangeSummary.difference)}
            </span>
          </div>
          {setConfirmPriceChange && (
            <label className="flex items-center gap-2 pt-1 cursor-pointer select-none font-semibold text-[var(--foreground)]">
              <input
                type="checkbox"
                checked={confirmPriceChange}
                onChange={e => setConfirmPriceChange(e.target.checked)}
                className="w-4 h-4 accent-[var(--primary)]"
              />
              <span>Confirm revised room category and tariff (will be recorded in audit history)</span>
            </label>
          )}
        </div>
      )}

      {/* Edit mode: payments are recorded via Guest Folio, not silently ignored here (BUG-07) */}
      {isEditMode ? (
        <div className="p-3.5 rounded-xl bg-[var(--muted)]/40 border border-[var(--border)] text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-[var(--muted-foreground)]">Already Paid on Folio:</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400">
              {formatCurrency(existingPaidAmount)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--muted-foreground)]">Estimated Balance After Save:</span>
            <span className="font-bold">
              {formatCurrency(Math.max(0, grandTotal - existingPaidAmount))}
            </span>
          </div>
          <p className="text-[11px] text-[var(--muted-foreground)] pt-1">
            To record additional manual payments for this reservation, open the Guest Folio after saving.
          </p>
        </div>
      ) : (
        <>
          {/* Manual Advance Payment Selector (Method + Amount ONLY — No Payment Gateway) */}
          <div>
            <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-2">
              Advance Payment Method (Manual Entry)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {PAYMENT_METHOD_OPTIONS.map(pm => (
                <button
                  key={pm.value}
                  type="button"
                  onClick={() => setPaymentMethod(pm.value)}
                  className={cn(
                    'p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer',
                    paymentMethod === pm.value
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-xs'
                      : 'bg-[var(--card)] border-[var(--border)] hover:bg-[var(--muted)]'
                  )}
                >
                  {pm.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
              Advance / Deposit Paid Now (₹) — Max {formatCurrency(grandTotal)}
            </label>
            <Input
              type="number"
              step="0.01"
              min={0}
              max={grandTotal}
              value={paidDeposit}
              onChange={e => setPaidDeposit(Number(e.target.value) || 0)}
            />
          </div>
        </>
      )}
    </div>
  );
};
