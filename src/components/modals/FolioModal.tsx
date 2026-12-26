import React, { useState, useEffect, useRef } from 'react';
import {
  Building2,
  CheckCircle2,
  Printer,
  AlertCircle,
  Wallet,
  LogOut,
  Info,
  Percent,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { useModal } from '../../context/ModalContext';
import {
  useOperations,
  applyFolioDiscount,
  recordFolioRefund,
  updateFolioCompanyBilling,
} from '../../hooks/useOperations';
import { useTaxRules } from '../../hooks/useTaxRules';
import { cn, formatCurrency } from '../../lib/utils';
import { getTodayIsoDate, roundMoneyHalfUp, validateManualPaymentAmount } from '../../lib/bookingValidation';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Dialog, DialogContent, DialogTitle } from '../ui/Dialog';
import { PhoneNumberDisplay } from '../ui/PhoneNumberDisplay';
import {
  PAYMENT_METHOD_OPTIONS,
  paymentMethodLabel,
  type GuestFolioRecord,
  type PaymentMethod,
} from '../../types/operations';

const makePaymentKey = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `pay-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

export const FolioModal: React.FC = () => {
  const { isFolioOpen, closeFolio, activeFolioReservation } = useModal();
  const { taxSettings } = useTaxRules(isFolioOpen);
  const [todayStr] = useState(() => getTodayIsoDate());

  const {
    fetchGuestFolio,
    settleFolioPayment,
    checkOutGuest: backendCheckOut,
    cancelReservation: backendCancelReservation,
  } = useOperations(
    todayStr,
    undefined,
    undefined,
    false
  );

  const [liveFolio, setLiveFolio] = useState<GuestFolioRecord | null>(null);
  const [reservationStatus, setReservationStatus] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [paymentAmountInput, setPaymentAmountInput] = useState<string>('');
  const [recordingPayment, setRecordingPayment] = useState(false);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [discountType, setDiscountType] = useState<'AMOUNT' | 'PERCENT'>('AMOUNT');
  const [discountValue, setDiscountValue] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundMethod, setRefundMethod] = useState<PaymentMethod>('UPI_QR');
  const [refundReason, setRefundReason] = useState('Early checkout / overpayment refund');
  const [companyOpen, setCompanyOpen] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [companyGstin, setCompanyGstin] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [showCheckOutConfirm, setShowCheckOutConfirm] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelRetainedInput, setCancelRetainedInput] = useState('0');
  const [cancelling, setCancelling] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const paymentIdempKeyRef = useRef<string>(makePaymentKey());

  const loadFolio = async (resId: number) => {
    const folio = await fetchGuestFolio(resId);
    setLiveFolio(folio);
    if (folio) {
      const rem = roundMoneyHalfUp(Math.max(0, folio.balanceDue));
      setPaymentAmountInput(rem > 0 ? rem.toFixed(2) : '');
    }
    return folio;
  };

  const folioResetKey = `${isFolioOpen ? '1' : '0'}:${activeFolioReservation?.id ?? ''}`;
  const [prevFolioResetKey, setPrevFolioResetKey] = useState<string>(folioResetKey);

  if (folioResetKey !== prevFolioResetKey) {
    setPrevFolioResetKey(folioResetKey);
    setLiveFolio(null);
    setReservationStatus(activeFolioReservation?.status || '');
    setSuccessMessage(null);
    setErrorMessage(null);
    setShowCheckOutConfirm(false);
    setShowCancelDialog(false);
    setCancelReason('');
    setCancelRetainedInput('0');
    setPaymentMethod('CASH');
    setDiscountOpen(false);
    setDiscountType('AMOUNT');
    setDiscountValue('');
    setDiscountReason('');
    setRefundOpen(false);
    setRefundMethod('UPI_QR');
    setRefundReason('Early checkout / overpayment refund');
    setCompanyOpen(false);
    setCompanyName('');
    setCompanyGstin('');
  }

  useEffect(() => {
    if (!activeFolioReservation || !isFolioOpen) {
      return;
    }

    paymentIdempKeyRef.current = makePaymentKey();

    let cancelled = false;
    const numericId = Number(activeFolioReservation.id);
    if (numericId && !isNaN(numericId)) {
      fetchGuestFolio(numericId)
        .then(folio => {
          if (!cancelled) {
            setLiveFolio(folio);
            if (folio) {
              const rem = roundMoneyHalfUp(Math.max(0, folio.balanceDue));
              setPaymentAmountInput(rem > 0 ? rem.toFixed(2) : '');
            }
          }
        })
        .catch(err => {
          if (!cancelled) {
            setErrorMessage(err?.message || 'Could not load live folio from server.');
          }
        });
    }
    return () => {
      cancelled = true;
    };
  }, [activeFolioReservation, isFolioOpen, fetchGuestFolio]);

  if (!activeFolioReservation) return null;

  const reservationId = Number(activeFolioReservation.id);
  const guestName = activeFolioReservation.guest?.fullName || activeFolioReservation.guestName || 'Guest';
  const guestPhone = activeFolioReservation.guest?.phone || activeFolioReservation.phone || '';
  const guestEmail = activeFolioReservation.guest?.email || activeFolioReservation.email || '';
  const roomNumber = activeFolioReservation.roomNumber || '—';
  const roomCategory = activeFolioReservation.categoryName || activeFolioReservation.roomType || 'Standard';
  const checkInDate = activeFolioReservation.checkInDate || activeFolioReservation.checkIn || '';
  const checkOutDate = activeFolioReservation.checkOutDate || activeFolioReservation.checkOut || '';
  const bookingSource = activeFolioReservation.bookingSource || activeFolioReservation.source || 'DIRECT';

  const totalAmount = liveFolio
    ? liveFolio.grandTotal
    : (activeFolioReservation.grandTotal ?? activeFolioReservation.totalAmount ?? 0);
  const paidAmount = liveFolio
    ? liveFolio.paidAmount
    : (activeFolioReservation.paidAmount ?? 0);
  const balance = liveFolio
    ? roundMoneyHalfUp(Math.max(0, liveFolio.balanceDue))
    : roundMoneyHalfUp(Math.max(0, totalAmount - paidAmount));
  const refundDue = liveFolio
    ? roundMoneyHalfUp(Math.max(0, liveFolio.refundDue ?? Math.max(0, paidAmount - totalAmount)))
    : roundMoneyHalfUp(Math.max(0, paidAmount - totalAmount));

  const isCancelledOrNoShow =
    reservationStatus === 'CANCELLED' || reservationStatus === 'NO_SHOW';
  const canRecordPayment = Boolean(liveFolio?.id) && balance > 0 && !isCancelledOrNoShow;
  const canCheckOut = reservationStatus === 'CHECKED_IN';
  const canCancel = reservationStatus === 'RESERVED';

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelReason.trim()) {
      setErrorMessage('Please enter a reason for cancelling this reservation.');
      return;
    }
    let retainedVal: number | undefined;
    if (paidAmount > 0) {
      const parsed = Number(cancelRetainedInput);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > paidAmount) {
        setErrorMessage(`Retained amount must be between ₹0 and ₹${paidAmount.toFixed(2)}.`);
        return;
      }
      retainedVal = roundMoneyHalfUp(parsed);
    }
    setCancelling(true);
    setErrorMessage(null);
    try {
      const updated = await backendCancelReservation({
        reservationId,
        reason: cancelReason.trim(),
        retainedAmount: retainedVal,
      });
      setReservationStatus(updated.status || 'CANCELLED');
      setShowCancelDialog(false);
      setCancelReason('');
      await loadFolio(reservationId);
      setSuccessMessage('Reservation cancelled successfully.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to cancel reservation.');
    } finally {
      setCancelling(false);
    }
  };

  // Action 1: Record Manual Payment ONLY (never checks guest out)
  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveFolio?.id) return;

    const parsedAmount = Number(paymentAmountInput);
    const validationErr = validateManualPaymentAmount(parsedAmount, balance);
    if (validationErr) {
      setErrorMessage(validationErr);
      return;
    }

    setRecordingPayment(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await settleFolioPayment({
        folioId: liveFolio.id,
        amount: roundMoneyHalfUp(parsedAmount),
        paymentMethod,
        idempotencyKey: paymentIdempKeyRef.current,
      });

      // Reset idempotency key for any subsequent manual payment
      paymentIdempKeyRef.current = makePaymentKey();

      await loadFolio(reservationId);
      setSuccessMessage(
        `Recorded ${formatCurrency(roundMoneyHalfUp(parsedAmount))} via ${paymentMethodLabel(paymentMethod)}.`
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to record payment. Please try again.');
    } finally {
      setRecordingPayment(false);
    }
  };

  // Action 2: Check Out Guest ONLY (never auto-records a payment)
  const handleCheckOut = async () => {
    if (!reservationId || isNaN(reservationId)) return;

    setCheckingOut(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const updated = await backendCheckOut(reservationId);
      setShowCheckOutConfirm(false);
      setReservationStatus(updated.status || 'CHECKED_OUT');
      const refreshed = await loadFolio(reservationId);
      const refreshedRefund = refreshed?.refundDue ?? 0;
      const refreshedBalance = refreshed?.balanceDue ?? 0;

      if (refreshedRefund > 0) {
        setSuccessMessage(
          `Checked out Room ${roomNumber}. Early checkout recalculated stay charges — manual refund due: ${formatCurrency(refreshedRefund)}.`
        );
      } else if (refreshedBalance > 0) {
        setSuccessMessage(
          `Checked out Room ${roomNumber} (marked DIRTY). Remaining balance ${formatCurrency(refreshedBalance)} can still be settled here.`
        );
      } else {
        setSuccessMessage(
          `Checked out Room ${roomNumber} successfully! Room marked DIRTY for housekeeping.`
        );
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Check-out failed. Please try again.');
    } finally {
      setCheckingOut(false);
      setShowCheckOutConfirm(false);
    }
  };

  const handlePrint = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen()
        .then(() => setTimeout(() => window.print(), 200))
        .catch(() => window.print());
    } else {
      window.print();
    }
  };

  return (
    <Dialog open={isFolioOpen} onOpenChange={open => !open && closeFolio()}>
      <DialogContent
        className="max-w-2xl bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] p-0 overflow-hidden shadow-2xl"
        onPointerDownOutside={e => e.preventDefault()}
        onInteractOutside={e => e.preventDefault()}
        onEscapeKeyDown={e => e.preventDefault()}
      >
        {/* Header */}
        <div className="p-5 pr-16 bg-[var(--muted)]/70 border-b border-[var(--border)] flex justify-between items-center gap-3">
          <div>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[var(--primary)]" />
              Guest Folio &amp; Billing Invoice
            </DialogTitle>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Folio Reference: {liveFolio?.folioNumber || `FOLIO-${reservationId}`} · Status:{' '}
              <span className="font-semibold text-[var(--foreground)]">{reservationStatus || '—'}</span>
            </p>
          </div>
          <Badge
            variant={balance === 0 ? 'clean' : 'dirty'}
            className={cn(
              'text-xs px-3 py-1 font-bold rounded-xl border shrink-0',
              refundDue > 0
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                : balance === 0
                  ? 'bg-[var(--primary)]/15 text-[var(--primary)] border-[var(--primary)]/30'
                  : 'bg-[var(--destructive)]/15 text-[var(--destructive)] border-[var(--destructive)]/30'
            )}
          >
            {refundDue > 0
              ? `REFUND DUE: ${formatCurrency(refundDue)}`
              : balance === 0
                ? 'PAID IN FULL'
                : `BALANCE DUE: ${formatCurrency(balance)}`}
          </Badge>
        </div>

        {/* Error & Success banners */}
        {errorMessage && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-[var(--destructive)]/15 border border-[var(--destructive)]/30 text-[var(--destructive)] text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
        {successMessage && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Printable Bill Content */}
        <div className="p-6 space-y-5 text-left max-h-[62vh] overflow-y-auto">
          {/* Refund Due Banner (e.g., Early Checkout Overpayment) */}
          {refundDue > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2.5">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Manual Refund Due: {formatCurrency(refundDue)}</p>
                <p className="mt-0.5 opacity-90">
                  Total payments ({formatCurrency(paidAmount)}) exceed the revised folio total (
                  {formatCurrency(totalAmount)}). Process the refund manually outside DeskFloow PMS.
                </p>
              </div>
            </div>
          )}

          {/* Hotel Metadata & Guest Details */}
          <div className="flex justify-between items-start border-b border-[var(--border)] pb-4 text-xs gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--primary)]/10 border border-[var(--primary)]/20 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5 text-[var(--primary)]" />
              </div>
              <div>
                <p className="font-bold text-sm text-[var(--foreground)]">
                  {taxSettings?.legalName || 'DeskFloow Property Folio'}
                </p>
                {taxSettings?.gstin && (
                  <p className="text-[11px] font-mono text-[var(--muted-foreground)]">
                    GSTIN: {taxSettings.gstin}
                    {taxSettings.stateName ? ` · ${taxSettings.stateName}` : ''}
                  </p>
                )}
                <p className="text-[var(--muted-foreground)]">Channel: {bookingSource}</p>
              </div>
            </div>

            <div className="text-right">
              <p className="font-bold text-xs text-[var(--muted-foreground)] uppercase">Guest Details</p>
              <p className="font-bold text-sm text-[var(--primary)] mt-0.5">{guestName}</p>
              {guestPhone && (
                <p className="text-[var(--muted-foreground)] mt-0.5">
                  <PhoneNumberDisplay value={guestPhone} />
                </p>
              )}
              {guestEmail && <p className="text-[var(--muted-foreground)]">{guestEmail}</p>}
              {(activeFolioReservation as any)?.guest?.companyName && (
                <p className="text-[11px] font-semibold text-[var(--foreground)] mt-0.5">
                  {(activeFolioReservation as any).guest.companyName}
                </p>
              )}
              {(activeFolioReservation as any)?.guest?.gstNumber && (
                <p className="text-[10px] font-mono text-[var(--muted-foreground)]">
                  Guest GSTIN: {(activeFolioReservation as any).guest.gstNumber}
                </p>
              )}
            </div>
          </div>

          {/* Stay Info */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[var(--muted)]/40 border border-[var(--border)] text-xs">
            <div>
              <p className="text-[var(--muted-foreground)]">Room Number</p>
              <p className="font-black text-sm text-[var(--primary)]">
                {roomNumber === '—' ? 'Unassigned' : `Room ${roomNumber}`}
              </p>
            </div>
            <div>
              <p className="text-[var(--muted-foreground)]">Room Category</p>
              <p className="font-bold">{roomCategory}</p>
            </div>
            <div>
              <p className="text-[var(--muted-foreground)]">Scheduled Check-in</p>
              <p className="font-bold">{checkInDate}</p>
            </div>
            <div>
              <p className="text-[var(--muted-foreground)]">Scheduled Check-out</p>
              <p className="font-bold">{checkOutDate}</p>
            </div>
          </div>

          {/* Itemized Charges Table */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-[var(--foreground)] uppercase tracking-wider">
              Itemized Folio Charges
            </p>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--muted-foreground)] uppercase">
                  <th className="py-2">Description</th>
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-right">Tax</th>
                  <th className="py-2 text-right">Total (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {liveFolio && liveFolio.lineItems.length > 0 ? (
                  liveFolio.lineItems.map(item => (
                    <tr key={item.id}>
                      <td className="py-2.5">
                        <p className="font-semibold text-[var(--foreground)]">{item.description}</p>
                        <p className="text-[10px] text-[var(--muted-foreground)]">{item.chargeCategory}</p>
                      </td>
                      <td className="py-2.5 text-center">{item.quantity}</td>
                      <td className="py-2.5 text-right text-[var(--muted-foreground)]">
                        {formatCurrency(item.taxAmount)} ({item.taxRate}%)
                      </td>
                      <td className="py-2.5 text-right font-bold text-[var(--foreground)]">
                        {formatCurrency(item.totalAmount)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="py-2.5">
                      <p className="font-semibold">{roomCategory} Room Accommodation</p>
                      <p className="text-[10px] text-[var(--muted-foreground)]">Room charges + GST</p>
                    </td>
                    <td className="py-2.5 text-center">1</td>
                    <td className="py-2.5 text-right text-[var(--muted-foreground)]">GST</td>
                    <td className="py-2.5 text-right font-bold">{formatCurrency(totalAmount)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Recorded Manual Payment History */}
          {liveFolio && liveFolio.payments.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-[var(--foreground)] uppercase tracking-wider">
                Recorded Payments ({liveFolio.payments.length})
              </p>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--muted-foreground)] uppercase">
                    <th className="py-1.5">Receipt</th>
                    <th className="py-1.5">Method</th>
                    <th className="py-1.5">Recorded</th>
                    <th className="py-1.5 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {liveFolio.payments.map(p => (
                    <tr key={p.id}>
                      <td className="py-2 font-mono text-[11px]">{p.receiptNumber || `#${p.id}`}</td>
                      <td className="py-2 font-semibold">{paymentMethodLabel(p.paymentMethod)}</td>
                      <td className="py-2 text-[var(--muted-foreground)]">
                        {p.paymentDate ? p.paymentDate.slice(0, 16).replace('T', ' ') : '—'}
                      </td>
                      <td className="py-2 text-right font-bold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(p.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Totals Summary */}
          <div className="p-4 rounded-xl bg-[var(--muted)]/60 border border-[var(--border)] space-y-1.5 text-xs">
            {liveFolio && liveFolio.taxTotal > 0 && (
              <>
                <div className="flex justify-between">
                  <span className="text-[var(--muted-foreground)]">Taxable Subtotal:</span>
                  <span className="font-semibold">{formatCurrency(liveFolio.subtotal)}</span>
                </div>
                {taxSettings?.showCgstSgstSplit ? (
                  <>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[var(--muted-foreground)]">CGST (50% of GST):</span>
                      <span className="font-semibold">
                        {formatCurrency(roundMoneyHalfUp(liveFolio.taxTotal / 2))}
                      </span>
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[var(--muted-foreground)]">SGST (50% of GST):</span>
                      <span className="font-semibold">
                        {formatCurrency(roundMoneyHalfUp(liveFolio.taxTotal - roundMoneyHalfUp(liveFolio.taxTotal / 2)))}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[var(--muted-foreground)]">Total GST:</span>
                    <span className="font-semibold">{formatCurrency(liveFolio.taxTotal)}</span>
                  </div>
                )}
              </>
            )}
            <div className="flex justify-between">
              <span className="text-[var(--muted-foreground)]">Total Folio Charges:</span>
              <span className="font-bold">{formatCurrency(totalAmount)}</span>
            </div>
            {(liveFolio?.discountAmount ?? 0) > 0 && (
              <div className="flex justify-between text-indigo-600 dark:text-indigo-400">
                <span>Discount ({liveFolio?.discountReason || 'Applied'}):</span>
                <span className="font-bold">-{formatCurrency(liveFolio?.discountAmount ?? 0)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[var(--muted-foreground)]">Total Paid:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {formatCurrency(paidAmount)}
              </span>
            </div>
            {liveFolio?.companyName && (
              <div className="flex justify-between text-[11px] text-[var(--muted-foreground)]">
                <span>B2B Billing:</span>
                <span className="font-semibold text-[var(--foreground)]">
                  {liveFolio.companyName} {liveFolio.companyGstin ? `(${liveFolio.companyGstin})` : ''}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-[var(--border)] flex justify-between text-base font-black text-[var(--foreground)]">
              <span>{refundDue > 0 ? 'Refund Due to Guest:' : 'Remaining Balance Due:'}</span>
              <span
                className={
                  refundDue > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : balance > 0
                      ? 'text-[var(--destructive)]'
                      : 'text-[var(--primary)]'
                }
              >
                {formatCurrency(refundDue > 0 ? refundDue : balance)}
              </span>
            </div>
          </div>

          {/* Folio Quick Actions: Discount, Refund, B2B GSTIN */}
          {liveFolio?.id && !isCancelledOrNoShow && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDiscountOpen(v => !v)}
                  className="h-7 px-2.5 text-[11px] rounded-lg gap-1 cursor-pointer"
                >
                  <Percent className="w-3 h-3" /> Apply Discount
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setCompanyName(liveFolio.companyName || '');
                    setCompanyGstin(liveFolio.companyGstin || '');
                    setCompanyOpen(v => !v);
                  }}
                  className="h-7 px-2.5 text-[11px] rounded-lg gap-1 cursor-pointer"
                >
                  <Building2 className="w-3 h-3" /> Company / GSTIN
                </Button>
                {refundDue > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setRefundOpen(v => !v)}
                    className="h-7 px-2.5 text-[11px] rounded-lg gap-1 border-amber-500/40 text-amber-600 dark:text-amber-400 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Record Refund ({formatCurrency(refundDue)})
                  </Button>
                )}
              </div>

              {discountOpen && (
                <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--muted)]/30 space-y-2 text-xs">
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={discountType}
                      onChange={e => setDiscountType(e.target.value as 'AMOUNT' | 'PERCENT')}
                      className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                    >
                      <option value="AMOUNT">Flat (₹)</option>
                      <option value="PERCENT">Percent (%)</option>
                    </select>
                    <Input
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="Value"
                      value={discountValue}
                      onChange={e => setDiscountValue(e.target.value)}
                      className="h-8 text-xs"
                    />
                    <Input
                      placeholder="Reason (e.g. VIP)"
                      value={discountReason}
                      onChange={e => setDiscountReason(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setDiscountOpen(false)} className="h-7 text-[11px]">
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={actionBusy}
                      onClick={async () => {
                        setActionBusy(true);
                        setErrorMessage(null);
                        try {
                          await applyFolioDiscount({
                            folioId: liveFolio.id,
                            discountType,
                            value: Number(discountValue),
                            reason: discountReason.trim() || 'Manager discount',
                          });
                          const updated = await fetchGuestFolio(reservationId);
                          if (updated) {
                            setLiveFolio(updated);
                            const rem = roundMoneyHalfUp(Math.max(0, updated.balanceDue));
                            setPaymentAmountInput(rem > 0 ? String(rem) : '');
                          }
                          setDiscountOpen(false);
                          setSuccessMessage('Folio discount applied.');
                        } catch (err: unknown) {
                          setErrorMessage(err instanceof Error ? err.message : 'Failed to apply discount.');
                        } finally {
                          setActionBusy(false);
                        }
                      }}
                      className="h-7 text-[11px] font-bold"
                    >
                      Save Discount
                    </Button>
                  </div>
                </div>
              )}

              {companyOpen && (
                <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--muted)]/30 space-y-2 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      placeholder="Company Name (e.g. Infosys Ltd)"
                      value={companyName}
                      onChange={e => setCompanyName(e.target.value)}
                      className="h-8 text-xs"
                    />
                    <Input
                      placeholder="Company GSTIN (15-char)"
                      value={companyGstin}
                      onChange={e => setCompanyGstin(e.target.value.toUpperCase())}
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setCompanyOpen(false)} className="h-7 text-[11px]">
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={actionBusy}
                      onClick={async () => {
                        setActionBusy(true);
                        setErrorMessage(null);
                        try {
                          await updateFolioCompanyBilling({
                            folioId: liveFolio.id,
                            companyName: companyName.trim() || undefined,
                            companyGstin: companyGstin.trim() || undefined,
                            folioType: companyName.trim() ? 'COMPANY' : 'PRIMARY',
                          });
                          const updated = await fetchGuestFolio(reservationId);
                          if (updated) {
                            setLiveFolio(updated);
                            const rem = roundMoneyHalfUp(Math.max(0, updated.balanceDue));
                            setPaymentAmountInput(rem > 0 ? String(rem) : '');
                          }
                          setCompanyOpen(false);
                          setSuccessMessage('Company billing details updated.');
                        } catch (err: unknown) {
                          setErrorMessage(err instanceof Error ? err.message : 'Failed to update company billing.');
                        } finally {
                          setActionBusy(false);
                        }
                      }}
                      className="h-7 text-[11px] font-bold"
                    >
                      Save B2B Details
                    </Button>
                  </div>
                </div>
              )}

              {refundOpen && refundDue > 0 && (
                <div className="p-3 rounded-xl border border-amber-500/35 bg-amber-500/10 space-y-2 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={refundMethod}
                      onChange={e => setRefundMethod(e.target.value as PaymentMethod)}
                      className="h-8 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
                    >
                      {PAYMENT_METHOD_OPTIONS.map(opt => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <Input
                      placeholder="Refund reason"
                      value={refundReason}
                      onChange={e => setRefundReason(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setRefundOpen(false)} className="h-7 text-[11px]">
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={actionBusy}
                      onClick={async () => {
                        setActionBusy(true);
                        setErrorMessage(null);
                        try {
                          await recordFolioRefund({
                            folioId: liveFolio.id,
                            amount: refundDue,
                            paymentMethod: refundMethod,
                            reason: refundReason.trim() || 'Refund issued to guest',
                          });
                          const updated = await fetchGuestFolio(reservationId);
                          if (updated) {
                            setLiveFolio(updated);
                            const rem = roundMoneyHalfUp(Math.max(0, updated.balanceDue));
                            setPaymentAmountInput(rem > 0 ? String(rem) : '');
                          }
                          setRefundOpen(false);
                          setSuccessMessage(`Recorded refund of ${formatCurrency(refundDue)}.`);
                        } catch (err: unknown) {
                          setErrorMessage(err instanceof Error ? err.message : 'Failed to record refund.');
                        } finally {
                          setActionBusy(false);
                        }
                      }}
                      className="h-7 text-[11px] font-bold bg-amber-600 hover:bg-amber-700 text-white"
                    >
                      Confirm Refund {formatCurrency(refundDue)}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Manual Payment Recording Section (Method + Amount ONLY — No Payment Gateway) */}
          {canRecordPayment && (
            <form
              onSubmit={handleRecordPayment}
              className="p-4 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary)]/5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[var(--foreground)] flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-[var(--primary)]" />
                  Record Manual Payment
                </p>
                <span className="text-[10px] text-[var(--muted-foreground)]">
                  Manual entry only · does not check guest out
                </span>
              </div>

              {/* Payment Method */}
              <div>
                <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1.5">
                  Payment Method
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {PAYMENT_METHOD_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setPaymentMethod(opt.value);
                        paymentIdempKeyRef.current = makePaymentKey();
                      }}
                      className={cn(
                        'px-2 py-2 rounded-lg border text-[11px] font-bold transition-all cursor-pointer',
                        paymentMethod === opt.value
                          ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-xs'
                          : 'bg-[var(--card)] border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Amount + Submit */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5">
                <div className="flex-1">
                  <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
                    Amount Received (₹) — Max ₹{balance.toLocaleString('en-IN', { minimumFractionDigits: balance % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={Number(balance.toFixed(2))}
                    value={paymentAmountInput}
                    onChange={e => {
                      setPaymentAmountInput(e.target.value);
                      paymentIdempKeyRef.current = makePaymentKey();
                    }}
                    placeholder={`Up to ${balance.toFixed(2)}`}
                    className="h-9 text-xs font-bold bg-[var(--card)]"
                    required
                  />
                </div>
                <Button
                  type="submit"
                  size="sm"
                  disabled={recordingPayment || checkingOut}
                  className="h-9 px-4 bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] font-bold rounded-xl gap-1.5 cursor-pointer"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  {recordingPayment ? 'Recording...' : 'Record Payment'}
                </Button>
              </div>
            </form>
          )}
          {showCancelDialog && canCancel && (
            <form
              onSubmit={handleConfirmCancel}
              className="p-4 rounded-xl border border-rose-500/35 bg-rose-500/10 space-y-3"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                  <XCircle className="w-4 h-4" /> Cancel Reservation
                </p>
                <button
                  type="button"
                  onClick={() => setShowCancelDialog(false)}
                  className="text-[11px] font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
                  Reason for Cancellation *
                </label>
                <Input
                  value={cancelReason}
                  onChange={e => setCancelReason(e.target.value)}
                  placeholder="Enter why this reservation is being cancelled..."
                  className="h-9 text-xs bg-[var(--card)]"
                  required
                />
              </div>
              {paidAmount > 0 && (
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
                    Retained Cancellation Fee (₹0 – ₹{paidAmount.toFixed(2)})
                  </label>
                  <Input
                    type="number"
                    min="0"
                    max={Number(paidAmount.toFixed(2))}
                    step="0.01"
                    value={cancelRetainedInput}
                    onChange={e => setCancelRetainedInput(e.target.value)}
                    className="h-9 text-xs bg-[var(--card)] font-mono"
                    required
                  />
                </div>
              )}
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCancelDialog(false)}
                  disabled={cancelling}
                  className="h-8 text-xs rounded-lg cursor-pointer"
                >
                  Keep Booking
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={cancelling}
                  className="h-8 px-3 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                >
                  {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* Footer Actions: Print + Close + Cancel / Check-Out */}
        <div className="p-4 bg-[var(--muted)]/70 border-t border-[var(--border)] flex flex-wrap justify-between items-center gap-2">
          <Button variant="outline" size="sm" onClick={handlePrint} className="gap-1.5 rounded-xl cursor-pointer">
            <Printer className="w-4 h-4" /> Print Invoice
          </Button>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={closeFolio}
              disabled={recordingPayment || checkingOut || cancelling}
              className="cursor-pointer"
            >
              Close
            </Button>

            {canCancel && !showCancelDialog && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setCancelReason('');
                  setCancelRetainedInput('0');
                  setErrorMessage(null);
                  setShowCancelDialog(true);
                }}
                disabled={recordingPayment || cancelling}
                className="border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 font-bold gap-1.5 rounded-xl cursor-pointer"
              >
                <XCircle className="w-4 h-4" /> Cancel
              </Button>
            )}

            {canCheckOut && (
              showCheckOutConfirm ? (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/35">
                  <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    Confirm Check-Out (Room {roomNumber} → CLEANING)?
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowCheckOutConfirm(false)}
                    disabled={checkingOut}
                    className="h-7 px-2 text-[11px] rounded-lg cursor-pointer"
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    className="h-7 px-2.5 text-[11px] bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg cursor-pointer"
                    onClick={handleCheckOut}
                    disabled={checkingOut || recordingPayment}
                  >
                    {checkingOut ? 'Checking Out...' : 'Yes, Check Out'}
                  </Button>
                </div>
              ) : (
                <Button
                  size="sm"
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold gap-1.5 rounded-xl shadow-md cursor-pointer"
                  onClick={() => setShowCheckOutConfirm(true)}
                  disabled={checkingOut || recordingPayment}
                >
                  <LogOut className="w-4 h-4" />
                  {balance > 0
                    ? `Check Out (${formatCurrency(balance)} Unpaid)`
                    : 'Check Out Guest'}
                </Button>
              )
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
