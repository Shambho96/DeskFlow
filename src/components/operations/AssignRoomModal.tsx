import React, { useMemo, useState } from 'react';
import { X, BedDouble, Check, Sparkles, AlertCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { ReservationRecord } from '../../types/operations';
import type { BackendRoom } from '../../types/hotel';

interface AssignRoomModalProps {
  isOpen: boolean;
  mode: 'ASSIGN' | 'CHECK_IN';
  reservation: ReservationRecord | null;
  allRooms: BackendRoom[];
  existingReservations: ReservationRecord[];
  onClose: () => void;
  onConfirm: (reservationId: number, roomId: number, mode: 'ASSIGN' | 'CHECK_IN') => Promise<void>;
}

export const AssignRoomModal: React.FC<AssignRoomModalProps> = ({
  isOpen,
  mode,
  reservation,
  allRooms,
  existingReservations,
  onClose,
  onConfirm,
}) => {
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const roomOptions = useMemo(() => {
    if (!reservation) return [];
    return allRooms
      .filter(r => r.isActive !== false)
      .map(room => {
        const isMaintenance = room.status === 'MAINTENANCE';
        const conflict = existingReservations.find(other => {
          if (other.id === reservation.id) return false;
          if (other.roomId !== room.id) return false;
          if (other.status === 'CANCELLED' || other.status === 'CHECKED_OUT') return false;
          return !(
            other.checkOutDate <= reservation.checkInDate ||
            other.checkInDate >= reservation.checkOutDate
          );
        });
        const isAvailable = !isMaintenance && !conflict;
        const isCategoryMatch = room.categoryId === reservation.categoryId;
        const isClean = room.status === 'AVAILABLE';
        return {
          room,
          isAvailable,
          isCategoryMatch,
          isClean,
          reason: isMaintenance
            ? 'Maintenance'
            : conflict
            ? `Booked (${conflict.reservationCode})`
            : room.status === 'CLEANING'
            ? 'Needs Cleaning'
            : 'Ready',
        };
      })
      .sort((a, b) => {
        if (a.isCategoryMatch !== b.isCategoryMatch) return a.isCategoryMatch ? -1 : 1;
        if (a.isAvailable !== b.isAvailable) return a.isAvailable ? -1 : 1;
        if (a.isClean !== b.isClean) return a.isClean ? -1 : 1;
        return a.room.roomNumber.localeCompare(b.room.roomNumber, undefined, { numeric: true });
      });
  }, [allRooms, existingReservations, reservation]);

  if (!isOpen || !reservation) return null;

  const bestAutoRoom = roomOptions.find(o => o.isCategoryMatch && o.isAvailable && o.isClean) ||
    roomOptions.find(o => o.isCategoryMatch && o.isAvailable);

  const handleSubmit = async (targetRoomId?: number) => {
    const roomId = targetRoomId ?? selectedRoomId;
    if (!roomId) {
      setErrorMsg('Please select an available room.');
      return;
    }
    try {
      setSubmitting(true);
      setErrorMsg(null);
      await onConfirm(reservation.id, roomId, mode);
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
              <span>{mode === 'CHECK_IN' ? 'Assign Room & Check In' : 'Assign Physical Room'}</span>
            </h3>
            <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
              {reservation.guest.fullName} · {reservation.categoryName} · {reservation.checkInDate} → {reservation.checkOutDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] cursor-pointer"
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

          {bestAutoRoom && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(bestAutoRoom.room.id)}
              className="w-full p-3 rounded-xl border border-[var(--primary)]/40 bg-[var(--primary)]/10 hover:bg-[var(--primary)]/15 flex items-center justify-between cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--primary)]" />
                <div className="text-left">
                  <div className="font-bold text-[var(--foreground)]">
                    Auto-Pick Best Room: Room {bestAutoRoom.room.roomNumber}
                  </div>
                  <div className="text-[10px] text-[var(--muted-foreground)]">
                    {bestAutoRoom.room.categoryName || reservation.categoryName} · {bestAutoRoom.reason}
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[var(--primary)] text-white font-bold text-[11px]">
                {mode === 'CHECK_IN' ? 'Assign & Check In' : 'Assign'}
              </span>
            </button>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {roomOptions.map(opt => {
              const selected = selectedRoomId === opt.room.id;
              return (
                <button
                  key={opt.room.id}
                  type="button"
                  disabled={!opt.isAvailable || submitting}
                  onClick={() => setSelectedRoomId(opt.room.id)}
                  className={cn(
                    'p-2.5 rounded-xl border text-left transition-all',
                    selected
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)] ring-2 ring-[var(--primary)]/30'
                      : opt.isAvailable
                      ? opt.isCategoryMatch
                        ? 'bg-[var(--primary)]/8 border-[var(--primary)]/30 hover:bg-[var(--primary)]/15 cursor-pointer'
                        : 'bg-[var(--background)] border-[var(--border)] hover:bg-[var(--muted)]/60 cursor-pointer'
                      : 'bg-[var(--muted)]/40 border-[var(--border)] opacity-50 cursor-not-allowed'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Room {opt.room.roomNumber}</span>
                    {selected && <Check className="w-3.5 h-3.5" />}
                  </div>
                  <div className={cn('text-[10px] mt-0.5', selected ? 'text-white/85' : 'text-[var(--muted-foreground)]')}>
                    {opt.room.categoryName || 'Room'}
                  </div>
                  <div className={cn('text-[10px] font-semibold mt-1', selected ? 'text-white' : opt.isAvailable ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500')}>
                    {opt.reason}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--border)] bg-[var(--muted)]/40 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!selectedRoomId || submitting}
            onClick={() => handleSubmit()}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--primary)] text-white hover:opacity-90 disabled:opacity-45 cursor-pointer"
          >
            {submitting
              ? 'Saving...'
              : mode === 'CHECK_IN'
              ? 'Confirm Check-In'
              : 'Assign Room'}
          </button>
        </div>
      </div>
    </div>
  );
};
