import React, { useState } from 'react';
import {
  Edit3,
  BedDouble,
  Receipt,
  LogIn,
  LogOut,
  XCircle,
  UserX,
  History,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  MessageCircle,
  ShieldAlert,
  UtensilsCrossed,
  UserPlus,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useReservationGuests } from '../../hooks/useOperations';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { cn, formatCurrency } from '../../lib/utils';
import { graphqlRequest } from '../../lib/graphql';
import { diffNights, getTodayIsoDate } from '../../lib/bookingValidation';
import {
  isTerminalStatus,
  type ReservationAuditEntry,
  type ReservationRecord,
} from '../../types/operations';

interface ReservationDetailsModalProps {
  reservation: ReservationRecord | null;
  onClose: () => void;
  onEditReservation: (reservation: ReservationRecord) => void;
  onAssignRoom: (reservation: ReservationRecord) => void;
  onCheckIn: (reservation: ReservationRecord) => void;
  onCheckOut: (reservation: ReservationRecord) => void;
  onOpenFolio: (reservation: ReservationRecord) => void;
  onCancelReservation?: (
    reservationId: number,
    reason: string,
    retainedAmount?: number
  ) => Promise<void>;
  onMarkNoShow?: (
    reservationId: number,
    reason?: string,
    retainedAmount?: number
  ) => Promise<void>;
  onFetchHistory?: (reservationId: number) => Promise<ReservationAuditEntry[]>;
}

const STATUS_STYLE: Record<string, string> = {
  RESERVED: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  CHECKED_IN: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  CHECKED_OUT: 'bg-[var(--muted)] text-[var(--muted-foreground)]',
  CANCELLED: 'bg-rose-500/10 text-rose-700 dark:text-rose-400',
  NO_SHOW: 'bg-purple-500/10 text-purple-700 dark:text-purple-400',
};

export const ReservationDetailsModal: React.FC<ReservationDetailsModalProps> = ({
  reservation,
  onClose,
  onEditReservation,
  onAssignRoom,
  onCheckIn,
  onCheckOut,
  onOpenFolio,
  onCancelReservation,
  onMarkNoShow,
  onFetchHistory,
}) => {
  const [actionPanel, setActionPanel] = useState<'NONE' | 'CANCEL' | 'NO_SHOW'>('NONE');
  const [reason, setReason] = useState('');
  const [retainedAmountInput, setRetainedAmountInput] = useState('0');
  const [actionError, setActionError] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<ReservationAuditEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedOrderLink, setCopiedOrderLink] = useState(false);
  const [generatedOrderToken, setGeneratedOrderToken] = useState<string | null>(null);
  const [coName, setCoName] = useState('');
  const [coPhone, setCoPhone] = useState('');
  const [coIdType, setCoIdType] = useState('Aadhaar');
  const [coIdNumber, setCoIdNumber] = useState('');
  const [showAddCoGuest, setShowAddCoGuest] = useState(false);

  const {
    guests: accompanyingGuests,
    addGuest: addAccompanyingGuest,
    removeGuest: removeAccompanyingGuest,
  } = useReservationGuests(reservation?.id ?? null, Boolean(reservation));

  const resolveOrderToken = async (): Promise<string> => {
    if (reservation?.posOrderToken) return reservation.posOrderToken;
    if (generatedOrderToken) return generatedOrderToken;
    if (!reservation) return '';
    const data = await graphqlRequest<{ ensureGuestOrderToken: string }>(
      `mutation EnsureGuestOrderToken($reservationId: Int!) { ensureGuestOrderToken(reservationId: $reservationId) }`,
      { reservationId: reservation.id }
    );
    setGeneratedOrderToken(data.ensureGuestOrderToken);
    return data.ensureGuestOrderToken;
  };

  const [prevReservationId, setPrevReservationId] = useState<number | undefined>(reservation?.id);
  if (reservation?.id !== prevReservationId) {
    setPrevReservationId(reservation?.id);
    setActionPanel('NONE');
    setReason('');
    setRetainedAmountInput('0');
    setGeneratedOrderToken(null);
    setCopiedOrderLink(false);
    setActionError(null);
    setShowHistory(false);
    setHistory([]);
  }

  if (!reservation) return null;

  const isTerminal = isTerminalStatus(reservation.status);
  const isEditable = !isTerminal;
  const nights = diffNights(reservation.checkInDate, reservation.checkOutDate);
  const todayIso = getTodayIsoDate();
  const canMarkNoShow = reservation.status === 'RESERVED' && reservation.checkInDate <= todayIso;
  const tags = reservation.specialRequests?.length
    ? reservation.specialRequests
    : reservation.guest.specialRequests ?? [];

  const paid = reservation.paidAmount ?? 0;
  const parsedRetained = Number(retainedAmountInput);
  const previewRefund =
    paid > 0 && Number.isFinite(parsedRetained)
      ? Math.max(0, Number((paid - parsedRetained).toFixed(2)))
      : 0;

  const handleToggleHistory = async () => {
    const next = !showHistory;
    setShowHistory(next);
    if (next && onFetchHistory && history.length === 0) {
      setLoadingHistory(true);
      try {
        const entries = await onFetchHistory(reservation.id);
        setHistory(entries);
      } catch (err) {
        console.warn('Failed to fetch reservation history:', err);
      } finally {
        setLoadingHistory(false);
      }
    }
  };

  const handleConfirmCancelOrNoShow = async () => {
    setActionError(null);
    if (actionPanel === 'CANCEL' && !reason.trim()) {
      setActionError('A cancellation reason is required.');
      return;
    }

    let retainedVal: number | undefined = undefined;
    if (paid > 0) {
      if (!Number.isFinite(parsedRetained) || parsedRetained < 0 || parsedRetained > paid) {
        setActionError(`Retained cancellation fee must be between ₹0 and ${formatCurrency(paid)}.`);
        return;
      }
      retainedVal = Number(parsedRetained.toFixed(2));
    }

    setSubmittingAction(true);
    try {
      if (actionPanel === 'CANCEL' && onCancelReservation) {
        await onCancelReservation(reservation.id, reason.trim(), retainedVal);
        onClose();
      } else if (actionPanel === 'NO_SHOW' && onMarkNoShow) {
        await onMarkNoShow(reservation.id, reason.trim() || undefined, retainedVal);
        onClose();
      }
    } catch (err: any) {
      setActionError(err?.message || 'Action failed. Please check permissions and inputs.');
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <Dialog open={Boolean(reservation)} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent
        className="max-w-xl bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] p-0 overflow-hidden"
        onPointerDownOutside={e => e.preventDefault()}
        onInteractOutside={e => e.preventDefault()}
        onEscapeKeyDown={e => e.preventDefault()}
      >
        <DialogHeader className="px-5 py-4 border-b border-[var(--border)]">
          <DialogTitle className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-base font-bold text-[var(--foreground)]">
                  {reservation.guest.fullName}
                </span>
                <span
                  className={cn(
                    'px-2 py-0.5 rounded-md text-[10px] font-bold',
                    STATUS_STYLE[reservation.status] || 'bg-[var(--muted)] text-[var(--foreground)]'
                  )}
                >
                  {reservation.status}
                </span>
                {reservation.isOverstay && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-600 text-white">
                    OVERSTAY
                  </span>
                )}
                {!isTerminal && reservation.isProfileComplete === false && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                    KYC PENDING
                  </span>
                )}
              </div>
              <div className="text-xs font-mono font-normal text-[var(--muted-foreground)] mt-0.5">
                {reservation.reservationCode} · {reservation.bookingSource}
              </div>
            </div>

            {isEditable && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  onEditReservation(reservation);
                }}
                className="gap-1.5 rounded-lg text-xs cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </Button>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="p-5 space-y-5 text-xs max-h-[65vh] overflow-y-auto">
          {!isTerminal && reservation.registrationToken && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-[var(--foreground)]">
                    {reservation.isProfileComplete ? 'Guest Registration Link' : 'KYC Pending — Share Guest Form'}
                  </div>
                  <div className="text-[11px] text-[var(--muted-foreground)] truncate">
                    Send this link so the guest can fill ID &amp; profile details from their phone.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const url = `${window.location.origin}/guest-checkin/${reservation.registrationToken}`;
                    navigator.clipboard?.writeText(url);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2000);
                  }}
                  className="h-7 px-2.5 text-[11px] font-semibold rounded-lg gap-1 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                </Button>
                {reservation.guest.phone && (
                  <a
                    href={`https://wa.me/${reservation.guest.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
                      `Hi ${reservation.guest.firstName}, please complete your check-in profile for ${reservation.reservationCode}: ${window.location.origin}/guest-checkin/${reservation.registrationToken}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                  >
                    <MessageCircle className="w-3 h-3" />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {reservation.status === 'CHECKED_IN' && (
            <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <UtensilsCrossed className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-[var(--foreground)]">
                    In-Room Dining Self-Order Link
                  </div>
                  <div className="text-[11px] text-[var(--muted-foreground)] truncate">
                    Share this link so the guest can order room service directly to Kitchen KDS.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void (async () => {
                      const tok = await resolveOrderToken();
                      const url = `${window.location.origin}/guest-order/${tok}`;
                      navigator.clipboard?.writeText(url);
                      setCopiedOrderLink(true);
                      setTimeout(() => setCopiedOrderLink(false), 2000);
                    })();
                  }}
                  className="h-7 px-2.5 text-[11px] font-semibold rounded-lg gap-1 cursor-pointer"
                >
                  {copiedOrderLink ? (
                    <Check className="w-3 h-3 text-emerald-500" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedOrderLink ? 'Copied' : 'Copy Link'}</span>
                </Button>
                {reservation.guest.phone && (
                  <button
                    type="button"
                    onClick={() => {
                      void (async () => {
                        const tok = await resolveOrderToken();
                        const waUrl = `https://wa.me/${reservation.guest.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
                          `Hi ${reservation.guest.firstName}, order food & room service anytime during your stay${reservation.roomNumber ? ` (Room ${reservation.roomNumber})` : ''}: ${window.location.origin}/guest-order/${tok}`
                        )}`;
                        window.open(waUrl, '_blank', 'noopener,noreferrer');
                      })();
                    }}
                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    <MessageCircle className="w-3 h-3" />
                    <span>WhatsApp</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Guest & Stay Key-Value Grid */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-3">
            <div>
              <div className="text-[11px] text-[var(--muted-foreground)]">Phone</div>
              <div className="font-medium text-[var(--foreground)] mt-0.5">
                {reservation.guest.phone || '—'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--muted-foreground)]">Email</div>
              <div className="font-medium text-[var(--foreground)] mt-0.5 truncate">
                {reservation.guest.email || '—'}
              </div>
            </div>

            <div>
              <div className="text-[11px] text-[var(--muted-foreground)]">Scheduled Stay Dates</div>
              <div className="font-medium text-[var(--foreground)] mt-0.5">
                {reservation.checkInDate} → {reservation.checkOutDate} ({nights}N)
              </div>
              {reservation.actualCheckOutTime && (
                <div className="text-[10px] text-[var(--muted-foreground)]">
                  Actual checkout: {reservation.actualCheckOutTime.slice(0, 16).replace('T', ' ')}
                </div>
              )}
            </div>
            <div>
              <div className="text-[11px] text-[var(--muted-foreground)]">Room &amp; Category</div>
              <div className="font-medium text-[var(--foreground)] mt-0.5 flex items-center gap-2">
                <span>{reservation.categoryName}</span>
                <span>·</span>
                {isEditable ? (
                  <button
                    type="button"
                    onClick={() => onAssignRoom(reservation)}
                    className="inline-flex items-center gap-1 text-[var(--primary)] font-semibold hover:underline cursor-pointer"
                  >
                    <BedDouble className="w-3 h-3" />
                    {reservation.roomNumber ? `Room ${reservation.roomNumber}` : 'Assign Room'}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[var(--muted-foreground)]">
                    <BedDouble className="w-3 h-3" />
                    {reservation.roomNumber ? `Room ${reservation.roomNumber}` : 'Unassigned'}
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="text-[11px] text-[var(--muted-foreground)]">Guests</div>
              <div className="font-medium text-[var(--foreground)] mt-0.5">
                {reservation.adultsCount} Adult{reservation.adultsCount > 1 ? 's' : ''}
                {reservation.childrenCount > 0 ? `, ${reservation.childrenCount} Child` : ''}
                {reservation.eta ? ` · ETA ${reservation.eta}` : ''}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--muted-foreground)]">ID / Purpose</div>
              <div className="font-medium text-[var(--foreground)] mt-0.5">
                {[
                  reservation.guest.idType
                    ? `${reservation.guest.idType}${reservation.guest.idNumber ? ` (${reservation.guest.idNumber})` : ''}`
                    : null,
                  reservation.purposeOfVisit,
                ]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </div>
            </div>
          </div>

          <hr className="border-[var(--border)]" />

          {/* Accompanying Guests (Legal Compliance) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                Accompanying Guests ({accompanyingGuests.length})
              </div>
              {!isTerminalStatus(reservation.status) && (
                <button
                  type="button"
                  onClick={() => setShowAddCoGuest(v => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                >
                  <UserPlus className="w-3 h-3" /> Add Guest ID
                </button>
              )}
            </div>

            {showAddCoGuest && (
              <div className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--muted)]/30 space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Full Name *"
                    value={coName}
                    onChange={e => setCoName(e.target.value)}
                    className="h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Phone (optional)"
                    value={coPhone}
                    onChange={e => setCoPhone(e.target.value)}
                    className="h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs"
                  />
                  <select
                    value={coIdType}
                    onChange={e => setCoIdType(e.target.value)}
                    className="h-8 px-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs"
                  >
                    <option value="Aadhaar">Aadhaar</option>
                    <option value="Passport">Passport</option>
                    <option value="Driving License">Driving License</option>
                    <option value="Voter ID">Voter ID</option>
                  </select>
                  <input
                    type="text"
                    placeholder="ID Number"
                    value={coIdNumber}
                    onChange={e => setCoIdNumber(e.target.value)}
                    className="h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setShowAddCoGuest(false)} className="h-7 text-[11px]">
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={async () => {
                      if (!coName.trim()) {
                        toast.error('Accompanying guest name is required.');
                        return;
                      }
                      try {
                        await addAccompanyingGuest({
                          fullName: coName.trim(),
                          phone: coPhone.trim() || undefined,
                          idType: coIdType,
                          idNumber: coIdNumber.trim() || undefined,
                        });
                        toast.success('Added accompanying guest.');
                        setCoName('');
                        setCoPhone('');
                        setCoIdNumber('');
                        setShowAddCoGuest(false);
                      } catch (err: unknown) {
                        toast.error(err instanceof Error ? err.message : 'Failed to add guest.');
                      }
                    }}
                    className="h-7 text-[11px] font-bold"
                  >
                    Save Guest
                  </Button>
                </div>
              </div>
            )}

            {accompanyingGuests.length > 0 && (
              <div className="space-y-1">
                {accompanyingGuests.map(cg => (
                  <div
                    key={cg.id}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--muted)]/20 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[var(--foreground)]">{cg.fullName}</span>
                      {cg.idType && (
                        <span className="ml-2 text-[11px] text-[var(--muted-foreground)]">
                          {cg.idType}
                          {cg.idNumber ? `: ${cg.idNumber}` : ''}
                        </span>
                      )}
                    </div>
                    {!isTerminalStatus(reservation.status) && (
                      <button
                        type="button"
                        onClick={async () => {
                          await removeAccompanyingGuest(cg.id);
                          toast.success('Removed accompanying guest.');
                        }}
                        className="p-1 text-rose-500 hover:bg-rose-500/10 rounded cursor-pointer"
                        title="Remove guest"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <hr className="border-[var(--border)]" />

          {/* Billing Strip */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-6">
              <div>
                <div className="text-[11px] text-[var(--muted-foreground)]">Grand Total</div>
                <div className="text-sm font-bold text-[var(--foreground)]">
                  {formatCurrency(reservation.grandTotal)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--muted-foreground)]">Paid</div>
                <div className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(reservation.paidAmount)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--muted-foreground)]">Balance Due</div>
                <div
                  className={cn(
                    'text-sm font-bold',
                    reservation.balanceDue > 0 ? 'text-rose-500' : 'text-[var(--foreground)]'
                  )}
                >
                  {formatCurrency(reservation.balanceDue)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFolio(reservation);
              }}
              className="text-xs font-semibold text-[var(--primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5" />
              View Folio &amp; Payments
            </button>
          </div>

          {/* Cancellation / No-Show Financial Record */}
          {(reservation.status === 'CANCELLED' || reservation.status === 'NO_SHOW') && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-1.5">
              <div className="font-bold text-rose-700 dark:text-rose-300">
                {reservation.status === 'NO_SHOW' ? 'No-Show Record' : 'Cancellation Record'}
              </div>
              {reservation.cancellationReason && (
                <div>
                  <span className="text-[var(--muted-foreground)]">Reason:</span>{' '}
                  <strong>{reservation.cancellationReason}</strong>
                </div>
              )}
              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                <div>
                  <span className="text-[var(--muted-foreground)]">Fee Retained:</span>{' '}
                  <strong>{formatCurrency(reservation.cancellationFee ?? 0)}</strong>
                </div>
                <div>
                  <span className="text-[var(--muted-foreground)]">Refund Due:</span>{' '}
                  <strong>{formatCurrency(reservation.refundAmount ?? 0)}</strong>
                </div>
                <div>
                  <span className="text-[var(--muted-foreground)]">Refund Status:</span>{' '}
                  <strong>{reservation.refundStatus || 'NOT_APPLICABLE'}</strong>
                </div>
              </div>
              {(reservation.refundAmount ?? 0) > 0 && (
                <p className="text-[10px] text-[var(--muted-foreground)]">
                  Manual refund only — settle outside DeskFloow PMS. Original payment history is preserved.
                </p>
              )}
            </div>
          )}

          {/* Inline Cancel / No-Show Confirmation Form (Policy 5) */}
          {actionPanel !== 'NONE' && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/35 space-y-3">
              <div className="font-bold text-rose-700 dark:text-rose-300">
                {actionPanel === 'CANCEL' ? 'Cancel Reservation' : 'Mark Guest as No-Show'}
              </div>
              {actionError && (
                <div className="p-2.5 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 flex items-center gap-1.5 text-[11px] font-semibold">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}
              <div>
                <label className="block text-[11px] font-semibold text-[var(--foreground)] mb-1">
                  {actionPanel === 'CANCEL' ? 'Cancellation Reason *' : 'No-Show Notes (Optional)'}
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  placeholder={
                    actionPanel === 'CANCEL'
                      ? 'e.g. Guest travel plans changed'
                      : 'e.g. Guest did not arrive by cutoff time'
                  }
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-xs"
                />
              </div>

              {paid > 0 && (
                <div className="p-3 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-2">
                  <div className="text-[11px] font-semibold text-[var(--foreground)]">
                    Advance Payment Collected: {formatCurrency(paid)}
                  </div>
                  <p className="text-[10px] text-[var(--muted-foreground)]">
                    No automatic cancellation fee tier is configured. Authorized staff (Owner/Manager) must enter the retained cancellation fee below; any remaining balance is recorded for manual refund outside the PMS.
                  </p>
                  <div className="grid grid-cols-2 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--muted-foreground)] mb-1">
                        Retained Fee (₹0 – {formatCurrency(paid)})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        max={paid}
                        value={retainedAmountInput}
                        onChange={e => setRetainedAmountInput(e.target.value)}
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 py-1.5 text-xs font-bold"
                      />
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-[var(--muted-foreground)]">Manual Refund Due</div>
                      <div className="text-sm font-black text-amber-600 dark:text-amber-400">
                        {formatCurrency(previewRefund)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={submittingAction}
                  onClick={() => {
                    setActionPanel('NONE');
                    setActionError(null);
                  }}
                >
                  Back
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={submittingAction}
                  onClick={() => void handleConfirmCancelOrNoShow()}
                  className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                >
                  {submittingAction
                    ? 'Processing...'
                    : actionPanel === 'CANCEL'
                      ? 'Confirm Cancellation'
                      : 'Confirm No-Show'}
                </Button>
              </div>
            </div>
          )}

          {/* Tags & Notes */}
          {(tags.length > 0 || reservation.reservationNotes) && (
            <>
              <hr className="border-[var(--border)]" />
              <div className="space-y-2">
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map(tag => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-md bg-[var(--muted)] text-[var(--foreground)] text-[11px] font-medium"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                {reservation.reservationNotes && (
                  <p className="text-xs text-[var(--muted-foreground)] whitespace-pre-wrap leading-relaxed">
                    {reservation.reservationNotes}
                  </p>
                )}
              </div>
            </>
          )}

          {/* Collapsible Audit History */}
          {onFetchHistory && (
            <div className="pt-1 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => void handleToggleHistory()}
                className="flex items-center justify-between w-full py-1 text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" />
                  Booking Activity &amp; Audit History
                </span>
                {showHistory ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              {showHistory && (
                <div className="mt-2 space-y-2">
                  {loadingHistory ? (
                    <p className="text-[11px] text-[var(--muted-foreground)]">Loading history...</p>
                  ) : history.length === 0 ? (
                    <p className="text-[11px] text-[var(--muted-foreground)]">No audit entries found.</p>
                  ) : (
                    history.map(entry => (
                      <div
                        key={entry.id}
                        className="p-2.5 rounded-lg bg-[var(--muted)]/40 border border-[var(--border)] text-[11px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[var(--foreground)]">{entry.action}</span>
                          <span className="text-[10px] text-[var(--muted-foreground)] font-mono">
                            {entry.createdAt ? entry.createdAt.slice(0, 16).replace('T', ' ') : ''}
                          </span>
                        </div>
                        {entry.notes && (
                          <p className="text-[var(--muted-foreground)] mt-0.5">{entry.notes}</p>
                        )}
                        {entry.performedByName && (
                          <p className="text-[10px] text-[var(--muted-foreground)] mt-0.5">
                            By: {entry.performedByName}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[var(--border)] bg-[var(--muted)]/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            {reservation.status === 'RESERVED' && (
              <>
                <Button
                  size="sm"
                  onClick={() => {
                    onClose();
                    onCheckIn(reservation);
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 rounded-lg text-xs cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Check In
                </Button>
                {onCancelReservation && actionPanel !== 'CANCEL' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setActionPanel('CANCEL');
                      setActionError(null);
                    }}
                    className="border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 gap-1 rounded-lg text-xs cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Cancel
                  </Button>
                )}
                {onMarkNoShow && canMarkNoShow && actionPanel !== 'NO_SHOW' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setActionPanel('NO_SHOW');
                      setActionError(null);
                    }}
                    className="border-purple-500/40 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10 gap-1 rounded-lg text-xs cursor-pointer"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    No-Show
                  </Button>
                )}
              </>
            )}
            {reservation.status === 'CHECKED_IN' && (
              <Button
                size="sm"
                onClick={() => {
                  onClose();
                  onCheckOut(reservation);
                }}
                className="bg-amber-600 hover:bg-amber-700 text-white gap-1.5 rounded-lg text-xs cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Check Out
              </Button>
            )}
          </div>

          <Button variant="ghost" size="sm" onClick={onClose} className="text-xs cursor-pointer">
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
