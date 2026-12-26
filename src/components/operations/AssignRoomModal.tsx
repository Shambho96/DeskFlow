import React, { useMemo, useState } from 'react';
import { X, BedDouble, Check, Sparkles, AlertCircle, AlertTriangle, ShieldAlert } from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';
import { useAvailableRooms } from '../../hooks/useOperations';
import type { AvailableRoom, ReservationRecord, RoomChangeQuote } from '../../types/operations';

interface AssignRoomModalProps {
  isOpen: boolean;
  mode: 'ASSIGN' | 'CHECK_IN';
  reservation: ReservationRecord | null;
  onClose: () => void;
  onFetchQuote?: (reservationId: number, newRoomId: number) => Promise<RoomChangeQuote>;
  onConfirm: (
    reservationId: number,
    roomId: number,
    mode: 'ASSIGN' | 'CHECK_IN',
    options?: { confirmPriceChange?: boolean; blacklistOverrideReason?: string }
  ) => Promise<void>;
}

export const AssignRoomModal: React.FC<AssignRoomModalProps> = ({
  isOpen,
  mode,
  reservation,
  onClose,
  onFetchQuote,
  onConfirm,
}) => {
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingQuote, setPendingQuote] = useState<RoomChangeQuote | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [blacklistOverrideReason, setBlacklistOverrideReason] = useState('');

  // Authoritative backend room availability across the full stay (BUG-03)
  const { rooms: backendRooms, isLoading: isRoomsLoading } = useAvailableRooms(
    reservation?.checkInDate ?? '',
    reservation?.checkOutDate ?? '',
    mode === 'CHECK_IN' ? reservation?.categoryId : undefined,
    reservation?.id,
    Boolean(isOpen && reservation),
    Boolean(reservation?.isSharedBooking),
    reservation?.checkInTime,
    reservation?.checkOutTime
  );

  const resetKey = `${isOpen ? '1' : '0'}:${reservation?.id ?? ''}:${mode}`;
  const [prevResetKey, setPrevResetKey] = useState<string>(resetKey);
  if (resetKey !== prevResetKey) {
    setPrevResetKey(resetKey);
    if (isOpen) {
      setSelectedRoomId(null);
      setErrorMsg(null);
      setPendingQuote(null);
      setBlacklistOverrideReason('');
    }
  }

  const requiresReadyRoom = mode === 'CHECK_IN' || reservation?.status === 'CHECKED_IN';

  const roomOptions = useMemo(() => {
    if (!reservation) return [];
    return backendRooms
      .map((room: AvailableRoom) => {
        const isCategoryMatch = room.categoryId === reservation.categoryId;
        const canSelect = room.isAvailable && (!requiresReadyRoom || room.isReady);
        return {
          room,
          isCategoryMatch,
          canSelect,
          displayReason: !room.isAvailable
            ? room.reason
            : requiresReadyRoom && !room.isReady
              ? room.reason || 'Not Ready'
              : room.isReady
                ? 'Ready'
                : room.reason || 'Available (Future)',
        };
      })
      .sort((a, b) => {
        if (a.isCategoryMatch !== b.isCategoryMatch) return a.isCategoryMatch ? -1 : 1;
        if (a.canSelect !== b.canSelect) return a.canSelect ? -1 : 1;
        if (a.room.isReady !== b.room.isReady) return a.room.isReady ? -1 : 1;
        return a.room.roomNumber.localeCompare(b.room.roomNumber, undefined, { numeric: true });
      });
  }, [backendRooms, reservation, requiresReadyRoom]);

  if (!isOpen || !reservation) return null;

  const bestAutoRoom =
    roomOptions.find(o => o.isCategoryMatch && o.canSelect && o.room.isReady) ||
    roomOptions.find(o => o.isCategoryMatch && o.canSelect);

  const handleSelectRoom = async (roomId: number) => {
    setSelectedRoomId(roomId);
    setErrorMsg(null);
    setPendingQuote(null);

    const picked = roomOptions.find(o => o.room.roomId === roomId);
    if (
      mode === 'ASSIGN' &&
      picked &&
      !picked.isCategoryMatch &&
      onFetchQuote
    ) {
      setLoadingQuote(true);
      try {
        const quote = await onFetchQuote(reservation.id, roomId);
        if (quote.requiresConfirmation) {
          setPendingQuote(quote);
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'Could not calculate price impact for category change.');
      } finally {
        setLoadingQuote(false);
      }
    }
  };

  const handleSubmit = async (targetRoomId?: number, confirmPriceChange: boolean = false) => {
    const roomId = targetRoomId ?? selectedRoomId;
    if (!roomId) {
      setErrorMsg('Please select an available room.');
      return;
    }

    if (mode === 'CHECK_IN' && reservation.guest.isBlacklisted && !blacklistOverrideReason.trim()) {
      setErrorMsg('Guest is blacklisted. Enter an authorized override reason to check in.');
      return;
    }

    const picked = roomOptions.find(o => o.room.roomId === roomId);
    if (
      mode === 'ASSIGN' &&
      picked &&
      !picked.isCategoryMatch &&
      !confirmPriceChange
    ) {
      if (!pendingQuote && onFetchQuote) {
        await handleSelectRoom(roomId);
        return;
      }
      setErrorMsg('Please confirm the room category & price change below before applying.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg(null);
      await onConfirm(reservation.id, roomId, mode, {
        confirmPriceChange,
        blacklistOverrideReason: blacklistOverrideReason.trim() || undefined,
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to assign room.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden text-left">
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[var(--foreground)] flex items-center gap-2">
              <BedDouble className="w-4 h-4 text-[var(--primary)]" />
              <span>{mode === 'CHECK_IN' ? 'Assign Room & Check In' : 'Assign / Move Physical Room'}</span>
            </h3>
            <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
              {reservation.guest.fullName} · {reservation.categoryName} · {reservation.checkInDate} →{' '}
              {reservation.checkOutDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] shadow-2xs hover:bg-[var(--muted)] hover:border-[var(--foreground)]/30 transition-colors cursor-pointer shrink-0"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {mode === 'CHECK_IN' && reservation.guest.isBlacklisted && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 space-y-2">
              <div className="flex items-start gap-2 text-rose-700 dark:text-rose-300 font-bold">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p>Blacklisted Guest Check-In Override Required</p>
                  {reservation.guest.blacklistReason && (
                    <p className="font-normal text-[11px]">{reservation.guest.blacklistReason}</p>
                  )}
                </div>
              </div>
              <input
                type="text"
                value={blacklistOverrideReason}
                onChange={e => setBlacklistOverrideReason(e.target.value)}
                placeholder="Enter authorized Owner/Manager override reason..."
                className="w-full rounded-lg border border-rose-500/40 bg-[var(--background)] px-2.5 py-1.5 text-xs"
              />
            </div>
          )}

          {bestAutoRoom && !pendingQuote && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(bestAutoRoom.room.roomId, false)}
              className="w-full p-3 rounded-xl border border-[var(--primary)]/40 bg-[var(--primary)]/10 hover:bg-[var(--primary)]/15 flex items-center justify-between cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--primary)]" />
                <div className="text-left">
                  <div className="font-bold text-[var(--foreground)]">
                    Auto-Pick Best Room: Room {bestAutoRoom.room.roomNumber}
                  </div>
                  <div className="text-[10px] text-[var(--muted-foreground)]">
                    {bestAutoRoom.room.categoryName} · {formatCurrency(bestAutoRoom.room.effectivePrice)}/N ·{' '}
                    {bestAutoRoom.displayReason}
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[var(--primary)] text-white font-bold text-[11px]">
                {mode === 'CHECK_IN' ? 'Assign & Check In' : 'Assign'}
              </span>
            </button>
          )}

          {isRoomsLoading ? (
            <div className="p-6 text-center text-[var(--muted-foreground)]">
              Checking authoritative backend room availability...
            </div>
          ) : roomOptions.length === 0 ? (
            <div className="p-6 text-center text-[var(--muted-foreground)] border border-dashed border-[var(--border)] rounded-xl">
              No rooms found for this property.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {roomOptions.map(opt => {
                const selected = selectedRoomId === opt.room.roomId;
                return (
                  <button
                    key={opt.room.roomId}
                    type="button"
                    disabled={!opt.canSelect || submitting}
                    onClick={() => void handleSelectRoom(opt.room.roomId)}
                    className={cn(
                      'p-2.5 rounded-xl border text-left transition-all',
                      selected
                        ? 'bg-[var(--primary)] text-white border-[var(--primary)] ring-2 ring-[var(--primary)]/30'
                        : opt.canSelect
                          ? opt.isCategoryMatch
                            ? 'bg-[var(--primary)]/8 border-[var(--primary)]/30 hover:bg-[var(--primary)]/15 cursor-pointer'
                            : 'bg-[var(--background)] border-[var(--border)] hover:bg-[var(--muted)]/60 cursor-pointer'
                          : 'bg-[var(--muted)]/40 border-[var(--border)] opacity-50 cursor-not-allowed'
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold">Room {opt.room.roomNumber}</span>
                      {selected ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <span className="text-[10px] font-semibold">
                          {formatCurrency(opt.room.effectivePrice)}
                        </span>
                      )}
                    </div>
                    <div
                      className={cn(
                        'text-[10px] mt-0.5 truncate',
                        selected ? 'text-white/85' : 'text-[var(--muted-foreground)]'
                      )}
                    >
                      {opt.room.categoryName}
                      {!opt.isCategoryMatch && ' (Diff. Cat.)'}
                    </div>
                    <div
                      className={cn(
                        'text-[10px] font-semibold mt-1 truncate',
                        selected
                          ? 'text-white'
                          : opt.canSelect
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-500'
                      )}
                    >
                      {opt.displayReason}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Category Upgrade / Downgrade Price Confirmation Card (Policy 2) */}
          {loadingQuote && (
            <div className="p-3 rounded-xl bg-[var(--muted)]/50 border border-[var(--border)] text-center text-[var(--muted-foreground)]">
              Calculating room category price difference...
            </div>
          )}

          {pendingQuote && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Confirm Room Category Change (Room {pendingQuote.targetRoomNumber})</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-[var(--muted-foreground)]">Current Category:</span>{' '}
                  <strong>{pendingQuote.currentCategoryName}</strong>
                </div>
                <div>
                  <span className="text-[var(--muted-foreground)]">New Category:</span>{' '}
                  <strong>{pendingQuote.targetCategoryName}</strong>
                </div>
                <div>
                  <span className="text-[var(--muted-foreground)]">Current Rate:</span>{' '}
                  <strong>{formatCurrency(pendingQuote.currentRate)}/night</strong>
                </div>
                <div>
                  <span className="text-[var(--muted-foreground)]">New Rate:</span>{' '}
                  <strong>{formatCurrency(pendingQuote.newRate)}/night</strong>
                </div>
                <div>
                  <span className="text-[var(--muted-foreground)]">Current Total ({pendingQuote.nights}N):</span>{' '}
                  <strong>{formatCurrency(pendingQuote.currentTotal)}</strong>
                </div>
                <div>
                  <span className="text-[var(--muted-foreground)]">New Total ({pendingQuote.nights}N):</span>{' '}
                  <strong>{formatCurrency(pendingQuote.newTotal)}</strong>
                </div>
              </div>
              <div className="font-bold text-[var(--foreground)] pt-1 border-t border-amber-500/25">
                Total Price Difference:{' '}
                <span className={pendingQuote.difference >= 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-600'}>
                  {pendingQuote.difference >= 0 ? '+' : ''}
                  {formatCurrency(pendingQuote.difference)}
                </span>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setPendingQuote(null);
                    setSelectedRoomId(null);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-semibold cursor-pointer"
                >
                  Keep Original Room &amp; Price
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmit(pendingQuote.targetRoomId, true)}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                >
                  {submitting ? 'Applying...' : 'Confirm Category & Price Change'}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--border)] bg-[var(--muted)]/40 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
          >
            Cancel
          </button>
          {!pendingQuote && (
            <button
              type="button"
              disabled={!selectedRoomId || submitting || loadingQuote}
              onClick={() => void handleSubmit(undefined, false)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--primary)] text-white hover:opacity-90 disabled:opacity-45 cursor-pointer"
            >
              {submitting
                ? 'Saving...'
                : mode === 'CHECK_IN'
                  ? 'Confirm Check-In'
                  : 'Assign Room'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
