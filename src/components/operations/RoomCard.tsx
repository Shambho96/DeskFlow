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

  // Rich PMS Status Palette: visible outer border + 4px left status border
  const isOverstay = Boolean(isOccupied && res?.isOverstay);
  const statusTheme = isCleaning
    ? {
        border: 'border-orange-400/70 border-l-4 border-l-orange-600 dark:border-orange-500/55 dark:border-l-orange-500 hover:border-orange-500',
        bg: 'bg-orange-100/90 dark:bg-orange-950/45',
        badgeBg: 'bg-orange-500/20 text-orange-800 dark:text-orange-200 border-orange-500/40',
        badgeText: 'CLEANING'
      }
    : isAvailable
    ? {
        border: 'border-emerald-400/70 border-l-4 border-l-emerald-600 dark:border-emerald-500/55 dark:border-l-emerald-500 hover:border-emerald-500',
        bg: 'bg-emerald-100/85 dark:bg-emerald-950/40',
        badgeBg: 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border-emerald-500/40',
        badgeText: 'AVAILABLE'
      }
    : isReserved
      ? {
          border: 'border-amber-400/70 border-l-4 border-l-amber-600 dark:border-amber-500/55 dark:border-l-amber-500 hover:border-amber-500',
          bg: 'bg-amber-100/90 dark:bg-amber-950/45',
          badgeBg: 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-500/40',
          badgeText: 'RESERVED'
        }
      : isOverstay
        ? {
            border: 'border-rose-400/75 border-l-4 border-l-rose-600 dark:border-rose-500/60 dark:border-l-rose-500 hover:border-rose-500',
            bg: 'bg-rose-100/90 dark:bg-rose-950/50',
            badgeBg: 'bg-rose-600 text-white border-rose-600',
            badgeText: 'OCCUPIED'
          }
      : isOccupied
        ? {
            border: 'border-[var(--primary)]/50 border-l-4 border-l-[var(--primary)] hover:border-[var(--primary)]',
            bg: 'bg-[var(--primary)]/15 dark:bg-[var(--primary)]/20',
            badgeBg: 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]',
            badgeText: 'OCCUPIED'
          }
        : {
            border: 'border-rose-400/60 border-l-4 border-l-rose-500 dark:border-rose-500/50',
            bg: 'bg-rose-100/70 dark:bg-rose-950/35',
            badgeBg: 'bg-rose-500/20 text-rose-800 dark:text-rose-200 border-rose-500/40',
            badgeText: 'MAINTENANCE'
          };

  // MINI SIZE CARD
  if (cardSize === 'mini') {
    return (
      <div
        className={cn(
          'group relative flex flex-col justify-between p-2.5 rounded-xl border transition-all duration-150 hover:shadow-sm select-none overflow-hidden min-w-0',
          statusTheme.bg,
          statusTheme.border
        )}
      >
        {/* Row 1: Room # + Price (never overflows) */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <span className="font-extrabold text-xs tracking-tight text-[var(--foreground)] truncate min-w-0">
            {room.roomNumber}
          </span>
          <span className="text-[10px] font-bold text-[var(--muted-foreground)] shrink-0 tabular-nums">
            {formatCurrency(room.effectivePrice)}
          </span>
        </div>

        {/* Row 2: Status + Overstay badges */}
        <div className="flex items-center flex-wrap gap-1 mt-1 min-w-0">
          <span className={cn('px-1.5 py-0.5 text-[9px] font-bold rounded-md uppercase border leading-none', statusTheme.badgeBg)}>
            {statusTheme.badgeText}
          </span>
          {room.isSharedRoom && (
            <span className="px-1.5 py-0.5 text-[9px] font-bold rounded-md bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30 leading-none">
              Shared {room.activeOccupancyCount ?? (res ? 1 : 0)}/{room.bedCapacity ?? 1}
            </span>
          )}
          {res?.isOverstay && (
            <span className="px-1.5 py-0.5 text-[8px] font-bold rounded-md bg-rose-600 text-white uppercase leading-none">
              OVERSTAY
            </span>
          )}
        </div>

        <div className="my-1.5 min-h-[24px] min-w-0">
          {res ? (
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[var(--foreground)] truncate flex items-center gap-1 min-w-0">
                <User className="w-3 h-3 shrink-0 text-[var(--muted-foreground)]" />
                <span className="truncate">{res.guest.fullName}</span>
              </p>
              {res.balanceDue > 0 && (
                <p className="text-[9px] font-bold text-[var(--destructive)] truncate tabular-nums">
                  Due: {formatCurrency(res.balanceDue)}
                </p>
              )}
            </div>
          ) : (
            <p className="text-[10px] text-[var(--muted-foreground)] truncate">
              {room.categoryName}
            </p>
          )}
        </div>

        {/* Action button row */}
        <div className="flex items-center justify-end gap-1 pt-1 border-t border-[var(--border)]/60">
          {isAvailable && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onQuickBook(room.roomNumber)}
                className="h-6 px-2 text-[10px] font-bold text-[var(--primary)] border-[var(--primary)]/30 hover:bg-[var(--primary)]/10 gap-1 flex-1 justify-center cursor-pointer"
              >
                <Plus className="w-2.5 h-2.5" /> Book
              </Button>
              {onMarkCleaning && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onMarkCleaning(room)}
                  className="h-6 px-1.5 text-[10px] border-amber-500/40 text-amber-700 dark:text-amber-400 hover:bg-amber-500/15 cursor-pointer"
                  title="Send Room back to Cleaning Process"
                >
                  <Sparkles className="w-2.5 h-2.5" />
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
                className="h-6 px-1.5 text-[10px]"
                title="View Folio"
              >
                <FileText className="w-2.5 h-2.5" />
              </Button>
              <Button
                size="sm"
                onClick={() => onCheckIn(res.id)}
                className="h-6 px-2 text-[10px] font-bold bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] gap-1 flex-1 justify-center"
              >
                <Key className="w-2.5 h-2.5" /> Check-In
              </Button>
            </>
          )}
          {isCleaning && (
            <span className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold w-full text-center py-0.5">
              Cleaning Pending
            </span>
          )}
          {isOccupied && res && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onOpenFolio(res)}
                className="h-6 px-1.5 text-[10px] cursor-pointer"
                title="View Folio"
              >
                <FileText className="w-2.5 h-2.5" />
              </Button>
              <Button
                size="sm"
                onClick={() => onCheckOut(res.id)}
                className="h-6 px-2 text-[10px] font-bold bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] gap-1 flex-1 justify-center cursor-pointer"
              >
                <LogOut className="w-2.5 h-2.5" /> Check-Out
              </Button>
            </>
          )}
          {isOOO && (
            <span className="text-[10px] text-[var(--muted-foreground)] italic w-full text-center py-0.5">
              Out of Order
            </span>
          )}
        </div>
      </div>
    );
  }

  // COMPACT SIZE CARD (Default)
  return (
    <div
      className={cn(
        'group relative flex flex-col justify-between p-3.5 rounded-2xl border transition-all duration-150 hover:shadow-md overflow-hidden min-w-0',
        statusTheme.bg,
        statusTheme.border
      )}
    >
      {/* Top row: Room Number, Status Badge & Price */}
      <div className="flex items-start justify-between gap-2 min-w-0">
        <div className="flex items-center flex-wrap gap-1.5 min-w-0">
          <span className="font-black text-sm tracking-tight text-[var(--foreground)] truncate">
            Room {room.roomNumber}
          </span>
          <span className={cn('px-2 py-0.5 text-[10px] font-bold rounded-full uppercase border tracking-wider shrink-0', statusTheme.badgeBg)}>
            {statusTheme.badgeText}
          </span>
          {room.isSharedRoom && (
            <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30 tracking-wider shrink-0">
              Shared {room.activeOccupancyCount ?? (res ? 1 : 0)}/{room.bedCapacity ?? 1}
            </span>
          )}
          {res?.isOverstay && (
            <span className="px-2 py-0.5 text-[9px] font-bold rounded-full bg-rose-600 text-white uppercase tracking-wider shrink-0">
              OVERSTAY
            </span>
          )}
        </div>
        <div className="text-right shrink-0 tabular-nums">
          <p className="text-xs font-extrabold text-[var(--foreground)]">
            {formatCurrency(room.effectivePrice)}
          </p>
          <p className="text-[9px] text-[var(--muted-foreground)]">/night</p>
        </div>
      </div>

      <p className="text-[11px] font-medium text-[var(--muted-foreground)] mt-0.5">
        {room.categoryName}
      </p>

      {/* Middle row: Guest info or vacant state */}
      <div className="my-3 p-2.5 rounded-xl bg-[var(--muted)]/50 border border-[var(--border)]/70 min-h-[64px] flex flex-col justify-center">
        {res ? (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--foreground)] flex items-center gap-1.5 truncate">
                <User className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                <span className="truncate">{res.guest.fullName}</span>
              </span>
              <span className={cn('px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0', sourceBadge.className)}>
                {sourceBadge.label}
              </span>
            </div>

            <div className="flex items-center justify-between text-[10px] text-[var(--muted-foreground)] pt-0.5">
              <span>
                {res.checkInDate} → {res.checkOutDate} ({diffNights(res.checkInDate, res.checkOutDate)}N)
              </span>
              {res.balanceDue > 0 ? (
                <span className="font-bold text-[var(--destructive)]">
                  Due: {formatCurrency(res.balanceDue)}
                </span>
              ) : (
                <span className="font-semibold text-[var(--primary)]">
                  Fully Paid
                </span>
              )}
            </div>
          </div>
        ) : isCleaning ? (
          <div className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-400">
            <span className="flex items-center gap-1.5 font-semibold">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              Turnover Cleaning in Housekeeping
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span className="flex items-center gap-1.5 italic">
              <Sparkles className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
              Clean &amp; Ready for Guest
            </span>
          </div>
        )}
      </div>

      {/* Bottom Action Footer */}
      <div className="flex items-center gap-2 pt-2 border-t border-[var(--border)]/50">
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
                className="h-8 px-2.5 text-xs font-bold border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 gap-1 rounded-xl cursor-pointer shrink-0"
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
                className="h-8 px-2 text-xs font-bold border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 rounded-xl cursor-pointer shrink-0"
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
          <div className="w-full flex items-center justify-center gap-1.5 text-xs text-amber-700 dark:text-amber-400 py-1 font-semibold">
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
