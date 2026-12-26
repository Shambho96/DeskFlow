import React from 'react';
import { Clock, Key } from 'lucide-react';
import { cn, formatCurrency } from '../../../lib/utils';
import { getTodayIsoDate } from '../../../lib/bookingValidation';
import { Input } from '../../ui/Input';
import { DatePicker } from '../../ui/DatePicker';
import { TimePicker } from '../../ui/TimePicker';
import type { AvailableRoom, CategoryAvailability } from '../../../types/operations';
import type { MealPlanDto } from '../../../hooks/useMealPlans';

export interface RoomCategoryOption {
  id: number;
  name: string;
  code?: string | null;
  basePrice: number;
  hourlyRate?: number | null;
  maxAdults: number;
  maxChildren: number;
  amenities?: string[];
  isActive?: boolean;
}

interface Step2StayRoomSelectProps {
  checkIn: string;
  checkOut: string;
  checkInTime: string;
  checkOutTime: string;
  nights: number;
  isHourly?: boolean;
  bookedHours?: number;
  turnoverBufferMinutes?: number;
  isCheckInLocked?: boolean;
  onCheckInChange: (val: string) => void;
  onCheckOutChange: (val: string) => void;
  onCheckInTimeChange: (val: string) => void;
  onCheckOutTimeChange: (val: string) => void;
  onSetStayNights: (n: number) => void;
  onSelectSameDayHourly: () => void;
  adults: number;
  setAdults: (val: number) => void;
  childrenCount: number;
  setChildren: (val: number) => void;
  activeCategories: RoomCategoryOption[];
  selectedCategoryId: number;
  onSelectCategoryId: (id: number) => void;
  categoryAvailability?: CategoryAvailability[];
  assignAtCheckIn: boolean;
  onToggleAssignAtCheckIn: (val: boolean) => void;
  bookingMode?: 'RESERVED' | 'INSTANT_CHECK_IN';
  onBookingModeChange?: (mode: 'RESERVED' | 'INSTANT_CHECK_IN') => void;
  reservationNotes: string;
  onReservationNotesChange: (val: string) => void;
  availableRooms: AvailableRoom[];
  isRoomsLoading?: boolean;
  selectedRoomNumber: string;
  onSelectRoomNumber: (num: string, categoryId?: number) => void;
  mealPlans?: MealPlanDto[];
  selectedMealPlanId?: number | null;
  onSelectMealPlanId?: (id: number | null) => void;
  isSharedBooking?: boolean;
  onToggleSharedBooking?: (val: boolean) => void;
}

export const Step2StayRoomSelect: React.FC<Step2StayRoomSelectProps> = ({
  checkIn,
  checkOut,
  checkInTime,
  checkOutTime,
  nights,
  isHourly = false,
  bookedHours = 0,
  turnoverBufferMinutes = 30,
  isCheckInLocked = false,
  onCheckInChange,
  onCheckOutChange,
  onCheckInTimeChange,
  onCheckOutTimeChange,
  onSetStayNights,
  onSelectSameDayHourly,
  adults,
  setAdults,
  childrenCount,
  setChildren,
  activeCategories,
  selectedCategoryId,
  onSelectCategoryId,
  categoryAvailability = [],
  assignAtCheckIn,
  onToggleAssignAtCheckIn,
  bookingMode,
  onBookingModeChange,
  reservationNotes,
  onReservationNotesChange,
  availableRooms,
  isRoomsLoading = false,
  selectedRoomNumber,
  onSelectRoomNumber,
  mealPlans = [],
  selectedMealPlanId = null,
  onSelectMealPlanId,
  isSharedBooking = false,
  onToggleSharedBooking,
}) => {
  const selectedCategory = activeCategories.find(c => c.id === selectedCategoryId);
  const occupancyExceeded =
    Boolean(selectedCategory) &&
    (adults > (selectedCategory?.maxAdults ?? 99) || childrenCount > (selectedCategory?.maxChildren ?? 99));

  const isCleaningReservable = (r: AvailableRoom) =>
    r.roomStatus === 'CLEANING' && r.reason === 'Needs cleaning';
  const isSelectableForMode = (r: AvailableRoom) => {
    if (bookingMode === 'INSTANT_CHECK_IN') {
      return r.isAvailable && r.isReady;
    }
    if (bookingMode === 'RESERVED') {
      return r.isAvailable || isCleaningReservable(r);
    }
    return r.isAvailable || isCleaningReservable(r);
  };

  const categoryRooms = availableRooms.filter(
    r => r.categoryId === selectedCategoryId || r.roomNumber === selectedRoomNumber
  );
  const rawDisplayRooms = categoryRooms.length > 0 ? categoryRooms : availableRooms;
  const displayRooms = bookingMode ? rawDisplayRooms.filter(isSelectableForMode) : rawDisplayRooms;

  return (
    <div className="space-y-4 text-left">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
            Check-in Date {isCheckInLocked && <span className="text-[10px]">(Locked after check-in)</span>}
          </label>
          <DatePicker
            variant="input"
            align="start"
            value={checkIn}
            min={!isCheckInLocked ? getTodayIsoDate() : undefined}
            disabled={isCheckInLocked}
            onChange={onCheckInChange}
            ariaLabel="Check-in Date"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
            Check-out Date ({isHourly ? `${bookedHours} Hr${bookedHours > 1 ? 's' : ''} Same-Day` : `${nights} Night${nights > 1 ? 's' : ''}`})
          </label>
          <DatePicker
            variant="input"
            align="start"
            value={checkOut}
            min={checkIn || undefined}
            onChange={onCheckOutChange}
            ariaLabel="Check-out Date"
          />
        </div>
      </div>

      {/* Check-in / Check-out Time + Turnover Buffer info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1 flex items-center gap-1">
            <Clock className="w-3 h-3" /> Check-in Time
          </label>
          <TimePicker
            align="start"
            value={checkInTime}
            disabled={isCheckInLocked}
            onChange={onCheckInTimeChange}
            ariaLabel="Check-in Time"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1 flex items-center gap-1">
            <Clock className="w-3 h-3" /> Check-out Time
          </label>
          <TimePicker
            align="start"
            value={checkOutTime}
            onChange={onCheckOutTimeChange}
            ariaLabel="Check-out Time"
          />
        </div>
      </div>

      {isHourly && (
        <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] font-medium text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
          <span>
            Same-Day Hourly Stay ({bookedHours} hr{bookedHours > 1 ? 's' : ''}). Room becomes available again after{' '}
            <strong>{checkOutTime}</strong> + {turnoverBufferMinutes}m turnover buffer.
          </span>
        </div>
      )}

      {/* Quick Duration Pills */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[11px] font-semibold text-[var(--muted-foreground)] mr-1">Quick Stay:</span>
        <button
          type="button"
          onClick={onSelectSameDayHourly}
          className={cn(
            'px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer',
            isHourly
              ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
              : 'bg-[var(--muted)]/60 text-[var(--muted-foreground)] hover:text-[var(--foreground)] border-[var(--border)]'
          )}
        >
          Same-Day (Hourly)
        </button>
        {[1, 2, 3, 5, 7].map(n => (
          <button
            key={n}
            type="button"
            onClick={() => onSetStayNights(n)}
            className={cn(
              'px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer',
              !isHourly && nights === n
                ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-xs'
                : 'bg-[var(--muted)]/60 text-[var(--muted-foreground)] hover:text-[var(--foreground)] border-[var(--border)]'
            )}
          >
            {n} Night{n > 1 ? 's' : ''}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
            Adults Count {selectedCategory ? `(Max ${selectedCategory.maxAdults})` : ''}
          </label>
          <Input
            type="number"
            min={1}
            max={Math.max(selectedCategory?.maxAdults ?? 4, 1)}
            value={adults}
            onChange={e => setAdults(Math.max(1, Number(e.target.value) || 1))}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
            Children Count {selectedCategory ? `(Max ${selectedCategory.maxChildren})` : ''}
          </label>
          <Input
            type="number"
            min={0}
            max={Math.max(selectedCategory?.maxChildren ?? 3, 0)}
            value={childrenCount}
            onChange={e => setChildren(Math.max(0, Number(e.target.value) || 0))}
          />
        </div>
      </div>

      {occupancyExceeded && selectedCategory && (
        <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-xs font-semibold">
          Guest count ({adults}A / {childrenCount}C) exceeds {selectedCategory.name} capacity (max{' '}
          {selectedCategory.maxAdults}A / {selectedCategory.maxChildren}C). Please adjust guest count or select a larger category.
        </div>
      )}

      {/* Booking Mode Toggle: Save as Reserved vs Instant Check-In */}
      {bookingMode && onBookingModeChange && (
        <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--muted)]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <span className="block text-xs font-bold text-[var(--foreground)]">Booking Action</span>
            <span className="block text-[11px] text-[var(--muted-foreground)]">
              {bookingMode === 'INSTANT_CHECK_IN'
                ? 'Shows only clean, ready rooms for immediate check-in.'
                : 'Shows clean & under-cleaning rooms available to reserve.'}
            </span>
          </div>
          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--background)] p-0.5 text-xs shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onBookingModeChange('RESERVED')}
              className={cn(
                'px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer',
                bookingMode === 'RESERVED'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
            >
              Save as Reserved
            </button>
            <button
              type="button"
              onClick={() => onBookingModeChange('INSTANT_CHECK_IN')}
              className={cn(
                'px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer inline-flex items-center gap-1',
                bookingMode === 'INSTANT_CHECK_IN'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
            >
              <Key className="w-3 h-3" />
              <span>Instant Check-In</span>
            </button>
          </div>
        </div>
      )}

      {/* Room Category Cards (Strictly 1 room per reservation) */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold text-[var(--muted-foreground)]">
            Select Room Category (1 room per booking)
          </label>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {activeCategories.map(cat => {
            const catAvail = categoryAvailability.find(c => c.categoryId === cat.id);
            const modeRoomCount = availableRooms.filter(
              r => r.categoryId === cat.id && isSelectableForMode(r)
            ).length;
            const availCount =
              catAvail && !isRoomsLoading
                ? bookingMode === 'INSTANT_CHECK_IN'
                  ? Math.min(catAvail.availableCount, modeRoomCount)
                  : modeRoomCount
                : catAvail?.availableCount;
            const totalCount = catAvail?.totalRooms;
            const isSoldOut = availCount !== undefined && availCount <= 0;

            return (
              <div
                key={cat.id}
                onClick={() => onSelectCategoryId(cat.id)}
                className={cn(
                  'p-3 rounded-xl border cursor-pointer transition-all',
                  selectedCategoryId === cat.id
                    ? 'border-[var(--primary)] bg-[var(--primary)]/10 ring-1 ring-[var(--primary)]'
                    : 'border-[var(--border)] bg-[var(--card)] hover:bg-[var(--muted)]/50',
                  isSoldOut && 'opacity-65'
                )}
              >
                <div className="flex items-start justify-between gap-1">
                  <p className="text-xs font-bold text-[var(--foreground)]">{cat.name}</p>
                  {availCount !== undefined && (
                    <span
                      className={cn(
                        'px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0',
                        availCount > 0
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      )}
                    >
                      {availCount > 0 ? `${availCount}/${totalCount} left` : 'Sold out'}
                    </span>
                  )}
                </div>
                <p className="text-xs font-extrabold text-[var(--primary)] mt-1">
                  {formatCurrency(cat.basePrice)}{' '}
                  <span className="text-[10px] text-[var(--muted-foreground)] font-normal">/night</span>
                </p>
                <p className="text-[10px] text-[var(--muted-foreground)] mt-0.5">
                  Max: {cat.maxAdults}A {cat.maxChildren}C
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Room Sharing Preference */}
      {onToggleSharedBooking && (
        <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--muted)]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <span className="block text-xs font-bold text-[var(--foreground)]">
              Room Sharing Preference
            </span>
            <span className="block text-[11px] text-[var(--muted-foreground)]">
              {isSharedBooking
                ? 'Guest accepts a shared room (individual bed & separate bill)'
                : 'Private room only — locks the entire room for this guest'}
            </span>
          </div>
          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--muted)]/60 p-0.5 text-[11px] shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onToggleSharedBooking(false)}
              className={cn(
                'px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer',
                !isSharedBooking
                  ? 'bg-[var(--card)] text-[var(--foreground)] shadow-2xs'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
            >
              Private Room
            </button>
            <button
              type="button"
              onClick={() => onToggleSharedBooking(true)}
              className={cn(
                'px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer',
                isSharedBooking
                  ? 'bg-violet-600 text-white shadow-2xs'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
            >
              Shared Room OK
            </button>
          </div>
        </div>
      )}

      {/* Room Allotment Mode */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-[var(--muted-foreground)]">
            Room Allotment (
            {isHourly
              ? `${bookedHours} Hr${bookedHours > 1 ? 's' : ''}`
              : `${nights} Night${nights > 1 ? 's' : ''}`}
            : {checkIn} → {checkOut})
          </label>
          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--muted)]/60 p-0.5 text-[11px]">
            <button
              type="button"
              disabled={isCheckInLocked}
              onClick={() => {
                onToggleAssignAtCheckIn(true);
                onSelectRoomNumber('');
              }}
              className={cn(
                'px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                assignAtCheckIn
                  ? 'bg-[var(--card)] text-[var(--foreground)] shadow-2xs'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
            >
              Assign at Check-in
            </button>
            <button
              type="button"
              onClick={() => onToggleAssignAtCheckIn(false)}
              className={cn(
                'px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer',
                !assignAtCheckIn
                  ? 'bg-[var(--card)] text-[var(--foreground)] shadow-2xs'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
            >
              Pre-assign Room
            </button>
          </div>
        </div>

        {assignAtCheckIn ? (
          <div className="p-3 rounded-xl border border-dashed border-[var(--primary)]/40 bg-[var(--primary)]/5 text-xs text-[var(--foreground)]">
            <span className="font-bold text-[var(--primary)]">Category Pool Mode:</span> Reserves 1 room count in the selected category. Front desk will assign the exact clean room at check-in.
          </div>
        ) : isRoomsLoading ? (
          <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--muted)]/30 text-xs text-[var(--muted-foreground)] text-center">
            Checking live room availability for {checkIn} → {checkOut}...
          </div>
        ) : displayRooms.length === 0 ? (
          <div className="p-4 rounded-xl border border-dashed border-[var(--border)] bg-[var(--muted)]/20 text-xs text-[var(--muted-foreground)] text-center">
            {bookingMode === 'INSTANT_CHECK_IN'
              ? 'No clean, ready rooms in this category right now. Switch to "Save as Reserved" to select rooms under cleaning.'
              : 'No clean or under-cleaning rooms available in this category for these dates.'}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {displayRooms.map(rm => {
              const isSelected = selectedRoomNumber === rm.roomNumber;
              const isMatchCat = rm.categoryId === selectedCategoryId;
              const cap = rm.bedCapacity ?? 1;
              const used = rm.activeOccupancyCount ?? 0;
              const bedsLeft = Math.max(0, cap - used);
              const isCleaning = isCleaningReservable(rm);
              const canPick = isSelectableForMode(rm);

              return (
                <button
                  key={rm.roomId}
                  type="button"
                  disabled={!canPick}
                  onClick={() => {
                    if (canPick) onSelectRoomNumber(rm.roomNumber, rm.categoryId ?? undefined);
                  }}
                  className={cn(
                    'p-2.5 rounded-xl text-left border transition-all flex flex-col justify-between min-h-[64px]',
                    isSelected
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-sm ring-2 ring-[var(--primary)]/30'
                      : canPick
                        ? isCleaning
                          ? 'bg-orange-500/10 border-orange-500/40 text-[var(--foreground)] hover:bg-orange-500/20 cursor-pointer'
                          : isMatchCat
                            ? 'bg-[var(--primary)]/10 border-[var(--primary)]/40 text-[var(--foreground)] hover:bg-[var(--primary)]/20 cursor-pointer'
                            : 'bg-[var(--card)] border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]/50 cursor-pointer'
                        : 'bg-[var(--muted)]/40 border-[var(--border)] text-[var(--muted-foreground)] opacity-50 cursor-not-allowed'
                  )}
                >
                  <div className="flex items-center justify-between w-full gap-1">
                    <span className="text-xs font-bold">Room {rm.roomNumber}</span>
                    <span className="text-[10px] font-bold opacity-90">
                      {formatCurrency(rm.effectivePrice)}
                    </span>
                  </div>
                  <div className={cn('text-[9px] truncate flex items-center justify-between gap-1', isSelected ? 'text-white/80' : 'text-[var(--muted-foreground)]')}>
                    <span className="truncate">{rm.categoryName}</span>
                    {rm.isSharedRoom && (
                      <span className={cn(
                        'px-1.5 py-0.5 rounded font-bold shrink-0',
                        isSelected
                          ? 'bg-white/20 text-white'
                          : bedsLeft > 0
                            ? 'bg-violet-500/15 text-violet-600 dark:text-violet-300'
                            : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                      )}>
                        {bedsLeft}/{cap} left
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-semibold mt-1">
                    {canPick ? (
                      <span
                        className={
                          isSelected
                            ? 'text-white'
                            : isCleaning
                              ? 'text-orange-700 dark:text-orange-300'
                              : rm.isReady
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                        }
                      >
                        {isCleaning
                          ? `Cleaning · OK to reserve (${isHourly ? `${bookedHours}h` : `${nights}N`})`
                          : rm.isReady
                            ? rm.isSharedRoom
                              ? `✓ ${bedsLeft}/${cap} beds left (${isHourly ? `${bookedHours}h` : `${nights}N`})`
                              : `✓ Clean & Available (${isHourly ? `${bookedHours}h` : `${nights}N`})`
                            : `⚠ ${rm.reason}`}
                      </span>
                    ) : (
                      <span className="text-[var(--destructive)] truncate">✕ {rm.reason}</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Meal Plan Selector (only shown when outlet has configured meal plans) */}
      {mealPlans.length > 0 && onSelectMealPlanId && (
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[var(--muted-foreground)]">
            Meal Plan (Optional)
          </label>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onSelectMealPlanId(null)}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer',
                selectedMealPlanId == null
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                  : 'bg-[var(--background)] border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]/50'
              )}
            >
              Room Only
            </button>
            {mealPlans.map(mp => (
              <button
                key={mp.id}
                type="button"
                onClick={() => onSelectMealPlanId(mp.id)}
                className={cn(
                  'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer',
                  selectedMealPlanId === mp.id
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--background)] border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]/50'
                )}
              >
                {mp.code} · {mp.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Reservation Notes */}
      <div>
        <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
          Reservation Notes (Optional)
        </label>
        <textarea
          rows={2}
          value={reservationNotes}
          onChange={e => onReservationNotesChange(e.target.value)}
          placeholder="Arrival instructions, airport pickup, corporate billing note..."
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
        />
      </div>
    </div>
  );
};
