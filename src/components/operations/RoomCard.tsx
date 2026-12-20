import React from 'react';
import {
  User,
  Key,
  LogOut,
  FileText,
  Plus,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';
import { diffNights } from '../../lib/bookingValidation';
import { getRoomStatusTheme, SHARED_ROOM_BADGE_CLASS } from '../../lib/roomStatusTheme';
import { Button } from '../ui/Button';
import { getBookingSourceBadge } from './bookingSourceBadge';
import type { OperationsBoardRoom, ReservationRecord } from '../../types/operations';

interface RoomCardProps {
  room: OperationsBoardRoom;
  cardSize?: 'compact' | 'mini';
  isToday?: boolean;
  onQuickBook: (roomNumber: string) => void;
  onCheckIn: (reservationId: number) => void;
  onCheckOut: (reservationId: number) => void;
  onOpenFolio: (reservation: ReservationRecord) => void;
  onMarkCleaning?: (room: OperationsBoardRoom) => void;
}

export const RoomCard: React.FC<RoomCardProps> = ({
  room,
  cardSize = 'compact',
  isToday = true,
  onQuickBook,
  onCheckIn,
  onCheckOut,
  onOpenFolio,
  onMarkCleaning
}) => {
  const isOOO = room.computedStatus === 'OOO' || room.roomStatus === 'MAINTENANCE';
  const isOccupied = !isOOO && room.computedStatus === 'OCCUPIED';
  const isReserved = !isOOO && !isOccupied && room.computedStatus === 'RESERVED';
  const isCleaning = isToday && !isOOO && !isOccupied && room.roomStatus === 'CLEANING';
  const isAvailable = !isOOO && !isOccupied && !isReserved && !isCleaning;
  const res = room.activeReservation;

  const sourceBadge = getBookingSourceBadge(res?.bookingSource);

  // Unified Theme-Token PMS Status Palette
  const isOverstay = Boolean(isOccupied && res?.isOverstay);
  const visualStatus = isCleaning
    ? 'CLEANING'
    : isAvailable
      ? 'AVAILABLE'
      : isReserved
        ? 'RESERVED'
        : isOverstay
          ? 'OVERSTAY'
          : isOccupied
            ? 'OCCUPIED'
            : 'MAINTENANCE';
  const statusTheme = getRoomStatusTheme(visualStatus);

  // MINI SIZE CARD (Clean screenshot-matched left-stripe style)
  if (cardSize === 'mini') {
    return (
      <div
        className={cn(
          'group relative flex flex-col justify-between px-3 py-2.5 rounded-xl border shadow-2xs transition-all duration-150 hover:shadow-sm select-none overflow-hidden min-w-0 min-h-[112px]',
          statusTheme.bg,
          statusTheme.border
        )}
      >
        <div className="space-y-0.5 min-w-0">
          {/* Line 1: Bold Room # + subtle price */}
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <span className="font-bold text-sm tracking-tight text-[var(--foreground)] truncate min-w-0 tabular-nums">
              {room.roomNumber}
            </span>
            <span className="text-[10px] font-medium text-[var(--muted-foreground)] shrink-0 tabular-nums">
              {formatCurrency(room.effectivePrice)}
            </span>
          </div>

          {/* Line 2: Category + shared bed meta */}
          <p className="text-[11px] text-[var(--muted-foreground)] truncate leading-snug">
            {room.categoryName}
            {room.isSharedRoom ? ` · ${room.activeOccupancyCount ?? (res ? 1 : 0)}/${room.bedCapacity ?? 1} beds` : ''}
          </p>

          {/* Line 3: Guest name (if occupied/reserved) */}
          {res && (
            <p className="text-[11px] font-semibold text-[var(--foreground)] truncate flex items-center gap-1 pt-0.5 min-w-0">
              <User className="w-3 h-3 shrink-0 text-[var(--muted-foreground)]" />
              <span className="truncate">
                {res.guest.fullName}
                {(room.activeReservations?.length ?? 0) > 1 && (
                  <span className="ml-1 text-[10px] font-semibold text-[var(--accent-foreground)]">
                    +{(room.activeReservations?.length ?? 1) - 1}
                  </span>
                )}
              </span>
            </p>
          )}
        </div>

        {/* Bottom row: Clean colored status text + compact action icon */}
        <div className="flex items-center justify-between gap-1.5 pt-2 mt-1">
          <span className={cn('text-[11px] font-bold truncate', statusTheme.accentText)}>
            {statusTheme.label}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {isAvailable && (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onQuickBook(room.roomNumber)}
                  className="h-6 px-2 text-[10px] font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/10 gap-0.5 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Book
                </Button>
                {onMarkCleaning && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onMarkCleaning(room)}
                    className="h-6 w-6 p-0 text-[var(--muted-foreground)] hover:text-[var(--chart-3)] hover:bg-[var(--chart-3)]/10 rounded-lg cursor-pointer"
                    title="Send Room back to Cleaning Process"
                  >
                    <Sparkles className="w-3 h-3" />
                  </Button>
                )}
              </>
            )}
            {isReserved && res && (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onOpenFolio(res)}
                  className="h-6 w-6 p-0 text-[var(--muted-foreground)] hover:text-[var(--foreground)] rounded-lg cursor-pointer"
                  title="View Folio"
                >
                  <FileText className="w-3 h-3" />
                </Button>
                <Button
                  size="sm"
                  onClick={() => onCheckIn(res.id)}
                  className="h-6 px-2 text-[10px] font-semibold bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] gap-1 rounded-lg cursor-pointer"
                >
                  <Key className="w-2.5 h-2.5" /> In
                </Button>
              </>
            )}
            {isOccupied && res && (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onOpenFolio(res)}
                  className="h-6 w-6 p-0 text-[var(--muted-foreground)] hover:text-[var(--foreground)] rounded-lg cursor-pointer"
                  title="View Folio"
                >
                  <FileText className="w-3 h-3" />
                </Button>
                <Button
                  size="sm"
                  onClick={() => onCheckOut(res.id)}
                  className="h-6 px-2 text-[10px] font-semibold bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] gap-1 rounded-lg cursor-pointer"
                >
                  <LogOut className="w-2.5 h-2.5" /> Out
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // COMPACT SIZE CARD (Clean screenshot-matched left-stripe style)
  return (
    <div
      className={cn(
        'group relative flex flex-col justify-between p-3.5 rounded-xl border shadow-2xs transition-all duration-150 hover:shadow-sm overflow-hidden min-w-0',
        statusTheme.bg,
        statusTheme.border
      )}
    >
      {/* Top row: Room Number, Clean Status Label & Price */}
      <div className="flex items-start justify-between gap-2 min-w-0">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center flex-wrap gap-2 min-w-0">
            <span className="font-bold text-base tracking-tight text-[var(--foreground)] truncate tabular-nums">
              {room.roomNumber}
            </span>
            {room.isSharedRoom && (
              <span className={cn('px-1.5 py-0.5 text-[10px] font-semibold rounded-md shrink-0', SHARED_ROOM_BADGE_CLASS)}>
                Shared {room.activeOccupancyCount ?? (res ? 1 : 0)}/{room.bedCapacity ?? 1}
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--muted-foreground)] truncate">
            {room.categoryName}
          </p>
        </div>
        <div className="text-right shrink-0 tabular-nums">
          <p className="text-xs font-semibold text-[var(--foreground)]">
            {formatCurrency(room.effectivePrice)}
          </p>
          <p className="text-[10px] text-[var(--muted-foreground)]">/night</p>
        </div>
      </div>

      {/* Middle row: Guest info or clean status text */}
      <div className="my-2.5 min-h-[38px] flex flex-col justify-center">
        {res ? (
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--foreground)] flex items-center gap-1.5 truncate">
                <User className="w-3.5 h-3.5 text-[var(--muted-foreground)] shrink-0" />
                <span className="truncate">{res.guest.fullName}</span>
              </span>
              <span className={cn('px-1.5 py-0.5 rounded text-[9px] font-semibold border shrink-0', sourceBadge.className)}>
                {sourceBadge.label}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[var(--muted-foreground)]">
              <span className="tabular-nums">
                {res.checkInDate} → {res.checkOutDate} ({diffNights(res.checkInDate, res.checkOutDate)}N)
              </span>
              {res.balanceDue > 0 ? (
                <span className="font-semibold text-[var(--destructive)] tabular-nums">
                  Due: {formatCurrency(res.balanceDue)}
                </span>
              ) : (
                <span className="font-medium text-[var(--chart-1)]">
                  Paid
                </span>
              )}
            </div>
            {(room.activeReservations?.length ?? 0) > 1 && (
              <div className="pt-1.5 mt-1.5 border-t border-[var(--border)]/60 space-y-1">
                {room.activeReservations!.slice(1).map(extra => (
                  <button
                    key={extra.id}
                    type="button"
                    onClick={() => onOpenFolio(extra)}
                    className="w-full flex items-center justify-between gap-2 text-[11px] px-1.5 py-1 rounded-md hover:bg-[var(--muted)]/60 transition-colors cursor-pointer text-left"
                  >
                    <span className="font-semibold text-[var(--foreground)] truncate flex items-center gap-1 min-w-0">
                      <User className="w-3 h-3 shrink-0 text-[var(--accent-foreground)]" />
                      <span className="truncate">{extra.guest.fullName}</span>
                    </span>
                    <span className="text-[10px] font-semibold text-[var(--accent-foreground)] shrink-0 tabular-nums">
                      {extra.status === 'CHECKED_IN' ? 'IN' : 'RES'}
                      {extra.balanceDue > 0 ? ` · ${formatCurrency(extra.balanceDue)}` : ''}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <span className={cn('text-xs font-bold', statusTheme.accentText)}>
            {isOOO ? 'Maintenance / Out of order' : isCleaning ? 'Cleaning required' : 'Available'}
          </span>
        )}
      </div>

      {/* Bottom Action Footer */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]/50">
        {res && (
          <span className={cn('text-xs font-bold shrink-0 mr-auto', statusTheme.accentText)}>
            {statusTheme.label}
          </span>
        )}
        {isAvailable && (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onQuickBook(room.roomNumber)}
              className="flex-1 h-8 text-xs font-bold border-[var(--primary)]/40 text-[var(--primary)] hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)] gap-1.5 rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Book Room
            </Button>
            {onMarkCleaning && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onMarkCleaning(room)}
                className="h-8 px-2.5 text-xs font-bold border-[var(--chart-3)]/45 bg-[var(--chart-3)]/10 text-[var(--chart-3)] hover:bg-[var(--chart-3)]/20 gap-1 rounded-xl cursor-pointer shrink-0"
                title="Revert room back to Housekeeping Cleaning process"
              >
                <Sparkles className="w-3.5 h-3.5" /> Clean
              </Button>
            )}
          </>
        )}

        {isReserved && res && (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onOpenFolio(res)}
              className="h-8 px-2.5 text-xs font-semibold gap-1 rounded-xl cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[var(--muted-foreground)]" /> Folio
            </Button>
            {onMarkCleaning && !isCleaning && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onMarkCleaning(room)}
                className="h-8 px-2 text-xs font-bold border-[var(--chart-3)]/45 bg-[var(--chart-3)]/10 text-[var(--chart-3)] hover:bg-[var(--chart-3)]/20 rounded-xl cursor-pointer shrink-0"
                title="Send room to Cleaning before Check-In"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => onCheckIn(res.id)}
              className="flex-1 h-8 text-xs font-bold bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] gap-1.5 rounded-xl shadow-xs cursor-pointer"
            >
              <Key className="w-3.5 h-3.5" /> Check-In
            </Button>
          </>
        )}

        {isCleaning && (
          <div className="w-full flex items-center justify-center gap-1.5 text-xs text-[var(--chart-3)] py-1 font-semibold">
            <Sparkles className="w-3.5 h-3.5" /> Awaiting Housekeeping Release
          </div>
        )}

        {isOccupied && res && (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onOpenFolio(res)}
              className="h-8 px-3 text-xs font-semibold gap-1 rounded-xl cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[var(--muted-foreground)]" /> Folio
            </Button>
            <Button
              size="sm"
              onClick={() => onCheckOut(res.id)}
              className="flex-1 h-8 text-xs font-bold bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] gap-1.5 rounded-xl shadow-xs cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Check-Out
            </Button>
          </>
        )}

        {isOOO && (
          <div className="w-full flex items-center justify-center gap-1.5 text-xs text-[var(--muted-foreground)] py-1 font-medium">
            <AlertCircle className="w-3.5 h-3.5 text-[var(--destructive)]" /> Maintenance Blocked
          </div>
        )}
      </div>
    </div>
  );
};
