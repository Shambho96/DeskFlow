import React from 'react';
import { Edit3, BedDouble, Receipt, LogIn, LogOut } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { cn, formatCurrency } from '../../lib/utils';
import type { ReservationRecord } from '../../types/operations';

interface ReservationDetailsModalProps {
  reservation: ReservationRecord | null;
  onClose: () => void;
  onEditReservation: (reservation: ReservationRecord) => void;
  onAssignRoom: (reservation: ReservationRecord) => void;
  onCheckIn: (reservation: ReservationRecord) => void;
  onCheckOut: (reservation: ReservationRecord) => void;
  onOpenFolio: (reservation: ReservationRecord) => void;
}

const STATUS_STYLE: Record<string, string> = {
  RESERVED: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  CHECKED_IN: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  CHECKED_OUT: 'bg-[var(--muted)] text-[var(--muted-foreground)]',
  CANCELLED: 'bg-rose-500/10 text-rose-700 dark:text-rose-400',
};

function calcNights(checkIn: string, checkOut: string): number {
  const diff = Math.round(
    (new Date(checkOut).getTime() - new Date(checkIn).getTime()) / (1000 * 60 * 60 * 24)
  );
  return Math.max(1, diff);
}

export const ReservationDetailsModal: React.FC<ReservationDetailsModalProps> = ({
  reservation,
  onClose,
  onEditReservation,
  onAssignRoom,
  onCheckIn,
  onCheckOut,
  onOpenFolio,
}) => {
  if (!reservation) return null;

  const isEditable = reservation.status !== 'CHECKED_OUT' && reservation.status !== 'CANCELLED';
  const nights = calcNights(reservation.checkInDate, reservation.checkOutDate);
  const tags = reservation.specialRequests?.length
    ? reservation.specialRequests
    : reservation.guest.specialRequests ?? [];

  return (
    <Dialog open={Boolean(reservation)} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-xl bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] p-0 overflow-hidden">
        <DialogHeader className="px-5 py-4 border-b border-[var(--border)]">
          <DialogTitle className="flex items-center justify-between gap-3 pr-6">
            <div>
              <div className="flex items-center gap-2">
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

        <div className="p-5 space-y-5 text-xs">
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
              <div className="text-[11px] text-[var(--muted-foreground)]">Stay Dates</div>
              <div className="font-medium text-[var(--foreground)] mt-0.5">
                {reservation.checkInDate} → {reservation.checkOutDate} ({nights}N)
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--muted-foreground)]">Room &amp; Category</div>
              <div className="font-medium text-[var(--foreground)] mt-0.5 flex items-center gap-2">
                <span>{reservation.categoryName}</span>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => onAssignRoom(reservation)}
                  className="inline-flex items-center gap-1 text-[var(--primary)] font-semibold hover:underline cursor-pointer"
                >
                  <BedDouble className="w-3 h-3" />
                  {reservation.roomNumber ? `Room ${reservation.roomNumber}` : 'Assign Room'}
                </button>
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
              View Folio
            </button>
          </div>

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
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[var(--border)] bg-[var(--muted)]/40 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {reservation.status === 'RESERVED' && (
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
