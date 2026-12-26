import React, { useEffect, useRef, useState } from 'react';
import type { CountryCode } from 'libphonenumber-js';
import {
  Zap,
  Key,
  AlertCircle,
  Loader2,
  UserCheck,
  BedDouble,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
} from 'lucide-react';
import { useRooms } from '../../hooks/useRooms';
import {
  useOperations,
  useCategoryAvailability,
  useAvailableRooms,
  useCategoryRateOverrides,
} from '../../hooks/useOperations';
import { useBookingPolicy } from '../../hooks/useBookingPolicy';
import { useTaxRules } from '../../hooks/useTaxRules';
import { calculateMealPlanPreview, useMealPlans } from '../../hooks/useMealPlans';
import { normalizePhoneNumber } from '../../lib/phone';
import {
  addDaysToIsoDate,
  calculateDynamicStayFinancials,
  calculateStayFinancialsExact,
  getTodayIsoDate,
  parseLocalIsoDate,
  validateAdvanceDeposit,
  validateGuestPhoneError,
} from '../../lib/bookingValidation';
import { cn, formatCurrency } from '../../lib/utils';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { DatePicker } from '../ui/DatePicker';
import { TimePicker } from '../ui/TimePicker';
import { PhoneNumberInput } from '../ui/PhoneNumberInput';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/Dialog';
import {
  generateReservationIdempotencyKey,
} from './reservation/reservationTypes';
import type { ReservationRecord } from '../../types/operations';

interface InstantBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultDate?: string;
  onSuccess?: (reservation: ReservationRecord) => void;
}

export const InstantBookingModal: React.FC<InstantBookingModalProps> = ({
  isOpen,
  onClose,
  defaultDate,
  onSuccess,
}) => {
  const { categories } = useRooms(isOpen);
  const activeCategories = categories.filter(c => c.isActive !== false);

  const { policy: bookingPolicy } = useBookingPolicy(isOpen);
  const [todayStr] = useState(() => getTodayIsoDate());
  const [checkIn, setCheckIn] = useState(() => defaultDate || todayStr);
  const [checkOut, setCheckOut] = useState(() =>
    addDaysToIsoDate(defaultDate || todayStr, 1)
  );
  const [checkInTime, setCheckInTime] = useState(() => bookingPolicy.defaultCheckInTime || '12:00');
  const [checkOutTime, setCheckOutTime] = useState(() => bookingPolicy.defaultCheckOutTime || '11:00');
  const [adults, setAdults] = useState(2);

  const [phone, setPhone] = useState('');
  const [phoneCountry, setPhoneCountry] = useState<CountryCode>('IN');
  const [phoneError, setPhoneError] = useState('');
  const [fullName, setFullName] = useState('');
  const [searchStatus, setSearchStatus] = useState<'idle' | 'searching' | 'found' | 'not_found'>('idle');
  const [foundGuestName, setFoundGuestName] = useState<string | null>(null);
  const [foundGuestBlacklisted, setFoundGuestBlacklisted] = useState<boolean>(false);
  const [foundGuestBlacklistReason, setFoundGuestBlacklistReason] = useState<string | null>(null);
  const [blacklistOverrideReason, setBlacklistOverrideReason] = useState<string>('');
  const autoFilledNameRef = useRef<string | null>(null);

  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(
    () => activeCategories[0]?.id || 1
  );
  const [bookingMode, setBookingMode] = useState<'RESERVED' | 'INSTANT_CHECK_IN'>('INSTANT_CHECK_IN');
  const [selectedRoomNumber, setSelectedRoomNumber] = useState<string>('');
  const [assignAtCheckIn, setAssignAtCheckIn] = useState<boolean>(false);
  const [advanceDeposit, setAdvanceDeposit] = useState<number>(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdBooking, setCreatedBooking] = useState<ReservationRecord | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lookupSeqRef = useRef<number>(0);
  const idempotencyKeyRef = useRef<string>(generateReservationIdempotencyKey());

  const { availability: categoryAvailability } = useCategoryAvailability(
    checkIn,
    checkOut,
    isOpen,
    checkInTime,
    checkOutTime
  );
  const { rooms: availableRooms, isLoading: isRoomsLoading } = useAvailableRooms(
    checkIn,
    checkOut,
    undefined,
    undefined,
    isOpen,
    false,
    checkInTime,
    checkOutTime
  );
  const { createReservation, lookupGuestByPhone } = useOperations(
    checkIn,
    undefined,
    undefined,
    false
  );
  const { taxRules, taxSettings } = useTaxRules(isOpen);
  const { mealPlans, rules: mealPlanRules } = useMealPlans(isOpen);
  const [selectedMealPlanId, setSelectedMealPlanId] = useState<number | null>(null);

  // Sync valid category once loaded
  if (
    activeCategories.length > 0 &&
    !activeCategories.some(c => c.id === selectedCategoryId) &&
    activeCategories[0]?.id != null
  ) {
    setSelectedCategoryId(activeCategories[0].id);
  }

  const [prevSync, setPrevSync] = useState({
    isOpen,
    defaultDate,
    policyIn: bookingPolicy.defaultCheckInTime,
    policyOut: bookingPolicy.defaultCheckOutTime,
  });
  if (
    prevSync.isOpen !== isOpen ||
    prevSync.defaultDate !== defaultDate ||
    (isOpen &&
      (prevSync.policyIn !== bookingPolicy.defaultCheckInTime ||
        prevSync.policyOut !== bookingPolicy.defaultCheckOutTime))
  ) {
    const openingOrDateChanged = prevSync.isOpen !== isOpen || prevSync.defaultDate !== defaultDate;
    setPrevSync({
      isOpen,
      defaultDate,
      policyIn: bookingPolicy.defaultCheckInTime,
      policyOut: bookingPolicy.defaultCheckOutTime,
    });
    if (isOpen) {
      if (openingOrDateChanged) {
        const baseDate = defaultDate || getTodayIsoDate();
        setCheckIn(baseDate);
        setCheckOut(addDaysToIsoDate(baseDate, 1));
        setBookingMode('INSTANT_CHECK_IN');
        setErrorMessage(null);
        setPhoneError('');
      }
      if (openingOrDateChanged || checkInTime === '12:00') {
        setCheckInTime(bookingPolicy.defaultCheckInTime || '12:00');
      }
      if (openingOrDateChanged || checkOutTime === '11:00') {
        setCheckOutTime(bookingPolicy.defaultCheckOutTime || '11:00');
      }
    }
  }

  useEffect(() => {
    if (isOpen) {
      idempotencyKeyRef.current = generateReservationIdempotencyKey();
    }
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [isOpen]);

  const resetForm = () => {
    const baseDate = defaultDate || getTodayIsoDate();
    setCheckIn(baseDate);
    setCheckOut(addDaysToIsoDate(baseDate, 1));
    setCheckInTime(bookingPolicy.defaultCheckInTime || '12:00');
    setCheckOutTime(bookingPolicy.defaultCheckOutTime || '11:00');
    setAdults(2);
    setPhone('');
    setPhoneCountry('IN');
    setPhoneError('');
    setFullName('');
    setSearchStatus('idle');
    setFoundGuestName(null);
    setFoundGuestBlacklisted(false);
    setFoundGuestBlacklistReason(null);
    setBlacklistOverrideReason('');
    autoFilledNameRef.current = null;
    setSelectedRoomNumber('');
    setBookingMode('INSTANT_CHECK_IN');
    setAssignAtCheckIn(false);
    setAdvanceDeposit(0);
    setSelectedMealPlanId(null);
    setErrorMessage(null);
    setCreatedBooking(null);
    setCopiedLink(false);
  };

  const handlePhoneChange = (val: string, country: CountryCode) => {
    setPhone(val);
    setPhoneCountry(country);
    setPhoneError('');
    setErrorMessage(null);

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    const digits = val.replace(/\D/g, '');
    if (digits.length < 7) {
      setSearchStatus('idle');
      setFoundGuestName(null);
      setFoundGuestBlacklisted(false);
      setFoundGuestBlacklistReason(null);
      setBlacklistOverrideReason('');
      return;
    }

    setSearchStatus('searching');
    const currentSeq = ++lookupSeqRef.current;
    debounceTimerRef.current = setTimeout(async () => {
      try {
        const normalized = normalizePhoneNumber(val, country);
        const guest = await lookupGuestByPhone(normalized || val);
        if (currentSeq !== lookupSeqRef.current) return;
        if (guest) {
          setSearchStatus('found');
          const name = [guest.firstName, guest.lastName].filter(Boolean).join(' ').trim() || guest.fullName || '';
          setFoundGuestName(name || null);
          setFoundGuestBlacklisted(Boolean(guest.isBlacklisted));
          setFoundGuestBlacklistReason(guest.blacklistReason || null);
          if (name && (!fullName.trim() || fullName.trim() === autoFilledNameRef.current)) {
            setFullName(name);
            autoFilledNameRef.current = name;
          }
        } else {
          setSearchStatus('not_found');
          setFoundGuestName(null);
          setFoundGuestBlacklisted(false);
          setFoundGuestBlacklistReason(null);
          setBlacklistOverrideReason('');
          if (autoFilledNameRef.current && fullName.trim() === autoFilledNameRef.current) {
            setFullName('');
            autoFilledNameRef.current = null;
          }
        }
      } catch {
        if (currentSeq === lookupSeqRef.current) {
          setSearchStatus('idle');
        }
      }
    }, 350);
  };

  const handleCheckInChange = (newDate: string) => {
    setCheckIn(newDate);
    const inD = parseLocalIsoDate(newDate);
    const outD = parseLocalIsoDate(checkOut);
    if (!Number.isNaN(inD.getTime()) && (Number.isNaN(outD.getTime()) || outD < inD)) {
      setCheckOut(addDaysToIsoDate(newDate, 1));
    }
    setSelectedRoomNumber('');
  };

  const handleCheckOutChange = (newDate: string) => {
    const inD = parseLocalIsoDate(checkIn);
    const outD = parseLocalIsoDate(newDate);
    if (!Number.isNaN(inD.getTime()) && (Number.isNaN(outD.getTime()) || outD < inD)) {
      setCheckOut(checkIn);
    } else {
      setCheckOut(newDate);
    }
    if (newDate === checkIn && checkOutTime <= checkInTime) {
      setCheckInTime('10:00');
      setCheckOutTime('16:00');
    }
    setSelectedRoomNumber('');
  };

  const setStayNights = (n: number) => {
    setCheckOut(addDaysToIsoDate(checkIn, n));
    if (checkInTime === '10:00' && checkOutTime === '16:00') {
      setCheckInTime(bookingPolicy.defaultCheckInTime || '12:00');
      setCheckOutTime(bookingPolicy.defaultCheckOutTime || '11:00');
    }
    setSelectedRoomNumber('');
  };

  const selectedCategory = activeCategories.find(c => c.id === selectedCategoryId) || activeCategories[0];
  const matchedSelectedRoom = !assignAtCheckIn && selectedRoomNumber
    ? availableRooms.find(r => r.roomNumber === selectedRoomNumber)
    : undefined;
  const lastStayNight =
    checkIn && checkOut && checkOut > checkIn ? addDaysToIsoDate(checkOut, -1) : checkIn;
  const { overrides: instantRateOverrides } = useCategoryRateOverrides(
    checkIn,
    lastStayNight,
    selectedCategory?.id,
    Boolean(isOpen && selectedCategory?.id && checkIn && checkOut && checkOut > checkIn)
  );
  const baseNightlyRate = matchedSelectedRoom?.effectivePrice ?? selectedCategory?.basePrice ?? 0;
  const extraPaxFee =
    Math.max(0, adults - (selectedCategory?.baseAdults ?? 2)) * (selectedCategory?.extraAdultCharge ?? 0);
  const matchedAvailCategory = categoryAvailability.find(c => c.categoryId === selectedCategory?.id);
  const isTaxInclusive = Boolean(taxSettings?.isTaxInclusive);
  const isSameDayInstant = Boolean(checkIn && checkOut && checkIn === checkOut);
  const {
    nights,
    nightlyRate,
    gstTax,
    grandTotal: roomGrandTotal,
    isHourly = false,
    bookedHours = 0,
    hourlyRate: effectiveHourlyRate = 0,
  } = !isSameDayInstant
    ? calculateDynamicStayFinancials(
        checkIn,
        checkOut,
        baseNightlyRate,
        instantRateOverrides,
        taxRules,
        { extraPaxFee, isTaxInclusive }
      )
    : calculateStayFinancialsExact(checkIn, checkOut, baseNightlyRate, taxRules, {
        checkInTime,
        checkOutTime,
        hourlyRate: matchedAvailCategory?.hourlyRate ?? null,
        isTaxInclusive,
      });
  const mealPreview = calculateMealPlanPreview({
    mealPlanId: selectedMealPlanId,
    mealPlans,
    rules: mealPlanRules,
    checkIn,
    nights,
    adults,
    children: 0,
    nightlyRate,
    taxRules,
    isTaxInclusive,
  });
  const grandTotal = Number((roomGrandTotal + mealPreview.total).toFixed(2));

  const categoryRooms = availableRooms.filter(r => r.categoryId === selectedCategory?.id);
  const isCleaningReservable = (r: (typeof availableRooms)[number]) =>
    r.roomStatus === 'CLEANING' && r.reason === 'Needs cleaning';
  const isRoomSelectable = (r: (typeof availableRooms)[number], mode: 'RESERVED' | 'INSTANT_CHECK_IN') =>
    mode === 'INSTANT_CHECK_IN' ? r.isAvailable && r.isReady : r.isAvailable || isCleaningReservable(r);
  const visibleCategoryRooms = categoryRooms.filter(r => isRoomSelectable(r, bookingMode));

  const handleBookingModeChange = (nextMode: 'RESERVED' | 'INSTANT_CHECK_IN') => {
    setBookingMode(nextMode);
    setErrorMessage(null);
    if (nextMode === 'INSTANT_CHECK_IN') {
      setAssignAtCheckIn(false);
      if (selectedRoomNumber) {
        const picked = categoryRooms.find(r => r.roomNumber === selectedRoomNumber);
        if (picked && !isRoomSelectable(picked, 'INSTANT_CHECK_IN')) {
          setSelectedRoomNumber('');
        }
      }
    }
  };

  const handleSubmit = async (isInstantCheckIn: boolean) => {
    setErrorMessage(null);
    const normalizedPhone = normalizePhoneNumber(phone, phoneCountry);
    const pErr = validateGuestPhoneError(normalizedPhone || phone);
    if (!normalizedPhone || pErr) {
      setPhoneError(pErr || 'Enter a valid phone number for the selected country.');
      return;
    }

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setErrorMessage('Please enter the guest name.');
      return;
    }

    if (!selectedCategory) {
      setErrorMessage('Please select a room category.');
      return;
    }

    if (checkOut < checkIn) {
      setErrorMessage('Check-out date cannot be before check-in date.');
      return;
    }

    if (checkOut === checkIn && checkOutTime <= checkInTime) {
      setErrorMessage('For same-day bookings, check-out time must be after check-in time.');
      return;
    }

    const matchedRoom = !assignAtCheckIn && selectedRoomNumber
      ? availableRooms.find(r => r.roomNumber === selectedRoomNumber)
      : undefined;

    if (!assignAtCheckIn && !matchedRoom) {
      setErrorMessage('Select an available room or choose "Assign at Check-in".');
      return;
    }

    if (matchedRoom && !isRoomSelectable(matchedRoom, isInstantCheckIn ? 'INSTANT_CHECK_IN' : 'RESERVED')) {
      setErrorMessage(`Room ${matchedRoom.roomNumber} is not available (${matchedRoom.reason}).`);
      return;
    }

    if (isInstantCheckIn && assignAtCheckIn) {
      setErrorMessage('Please select a specific ready room for Instant Check-In.');
      return;
    }

    const advErr = validateAdvanceDeposit(advanceDeposit, grandTotal);
    if (advErr) {
      setErrorMessage(advErr);
      return;
    }

    const nameParts = trimmedName.split(/\s+/);
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(' ') || 'Guest';

    setIsSubmitting(true);
    try {
      const created = await createReservation({
        categoryId: selectedCategory.id,
        checkInDate: checkIn,
        checkOutDate: checkOut,
        checkInTime,
        checkOutTime,
        roomId: matchedRoom?.roomId,
        guestFirstName: firstName,
        guestLastName: lastName,
        guestPhone: normalizedPhone,
        bookingSource: 'WALKIN',
        adultsCount: adults,
        childrenCount: 0,
        // Let backend resolve dynamic date-range rates & extra pax fees authoritatively for overnight stays
        ratePerNight: isHourly ? effectiveHourlyRate : undefined,
        advancePayment: advanceDeposit,
        paymentMethod: 'CASH',
        idempotencyKey: idempotencyKeyRef.current,
        instantCheckIn: isInstantCheckIn,
        mealPlanId: selectedMealPlanId ?? undefined,
        blacklistOverrideReason: blacklistOverrideReason.trim() || undefined,
      });

      if (created?.registrationToken) {
        setCreatedBooking(created);
        onSuccess?.(created);
      } else {
        resetForm();
        if (onSuccess && created) {
          onSuccess(created);
        } else {
          onClose();
        }
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to create instant booking');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={open => {
        if (!open && !isSubmitting) {
          resetForm();
          onClose();
        }
      }}
    >
      <DialogContent
        className="w-[95vw] sm:max-w-2xl bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] p-0 overflow-hidden shadow-2xl rounded-2xl gap-0"
        onPointerDownOutside={e => e.preventDefault()}
        onInteractOutside={e => e.preventDefault()}
        onEscapeKeyDown={e => e.preventDefault()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[var(--muted)]/40 border-b border-[var(--border)]">
          <DialogHeader className="pr-12">
            <DialogTitle className="flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight">
              <span className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                <Zap className="w-4 h-4 text-amber-500" />
              </span>
              <span>Instant Booking</span>
              <span className="ml-auto px-2.5 py-0.5 rounded-full bg-[var(--background)] border border-[var(--border)] text-[10px] font-semibold text-[var(--muted-foreground)]">
                Quick Desk Entry · KYC Later
              </span>
            </DialogTitle>
          </DialogHeader>
        </div>

        {/* Error Banner */}
        {errorMessage && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-[var(--destructive)]/15 border border-[var(--destructive)]/30 text-[var(--destructive)] text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Body */}
        {createdBooking ? (
          <div className="p-6 space-y-4 text-center">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[var(--foreground)]">
                {createdBooking.status === 'CHECKED_IN' ? 'Guest Checked In!' : 'Instant Booking Saved!'}
              </h3>
              <p className="text-xs text-[var(--muted-foreground)]">
                <strong className="text-[var(--foreground)]">{createdBooking.guest.fullName}</strong> ·{' '}
                {createdBooking.reservationCode}
                {createdBooking.roomNumber ? ` · Room ${createdBooking.roomNumber}` : ''}
              </p>
            </div>

            {createdBooking.registrationToken && (
              <div className="p-4 rounded-xl bg-[var(--muted)]/40 border border-[var(--border)] space-y-3 text-left">
                <div className="text-xs font-bold text-[var(--foreground)]">
                  Share Guest Registration Form (Fill KYC Later)
                </div>
                <div className="text-[11px] font-mono bg-[var(--background)] border border-[var(--border)] rounded-lg px-2.5 py-2 truncate text-[var(--muted-foreground)]">
                  {`${window.location.origin}/guest-checkin/${createdBooking.registrationToken}`}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const url = `${window.location.origin}/guest-checkin/${createdBooking.registrationToken}`;
                      navigator.clipboard?.writeText(url);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2000);
                    }}
                    className="h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Link Copied' : 'Copy Registration Link'}</span>
                  </Button>
                  {createdBooking.guest.phone && (
                    <a
                      href={`https://wa.me/${createdBooking.guest.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
                        `Hi ${createdBooking.guest.firstName}, welcome! Please complete your check-in profile for ${createdBooking.reservationCode} when free: ${window.location.origin}/guest-checkin/${createdBooking.registrationToken}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Send via WhatsApp</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  resetForm();
                  onClose();
                }}
                className="h-9 px-4 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] font-bold text-xs cursor-pointer"
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
        <div className="p-6 space-y-5 max-h-[72vh] overflow-y-auto overscroll-contain text-left">
          {/* Row 1: Phone + Full Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1.5">
                Guest Phone <span className="text-rose-500">*</span>
              </label>
              <PhoneNumberInput
                value={phone}
                country={phoneCountry}
                onChange={handlePhoneChange}
                placeholder="98765 43210"
              />
              {phoneError && (
                <p className="mt-1 text-[10px] font-semibold text-[var(--destructive)]">
                  {phoneError}
                </p>
              )}
              {searchStatus === 'searching' && (
                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[var(--primary)] font-medium">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Looking up guest...</span>
                </div>
              )}
              {searchStatus === 'found' && foundGuestName && (
                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  <UserCheck className="w-3 h-3" />
                  <span>Returning guest: {foundGuestName}</span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--foreground)] mb-1.5">
                Guest Full Name <span className="text-rose-500">*</span>
              </label>
              <Input
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="h-9 text-xs rounded-xl bg-[var(--background)]"
              />
            </div>
          </div>

          {foundGuestBlacklisted && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-rose-700 dark:text-rose-300 space-y-2 text-xs">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Blacklisted Guest Alert</p>
                  <p className="text-[11px] opacity-90">
                    {foundGuestBlacklistReason
                      ? `Reason: ${foundGuestBlacklistReason}`
                      : 'This guest is flagged on the property blacklist.'}{' '}
                    Only a Manager/Owner can proceed by providing an override reason below.
                  </p>
                </div>
              </div>
              <Input
                value={blacklistOverrideReason}
                onChange={e => setBlacklistOverrideReason(e.target.value)}
                placeholder="Manager override reason (required to book blacklisted guest)..."
                className="h-8 text-xs rounded-lg bg-[var(--background)] border-rose-500/40 text-[var(--foreground)]"
              />
            </div>
          )}

          {/* Row 2: Dates + Quick Nights + Adults */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                Check-in
              </label>
              <DatePicker
                variant="input"
                align="start"
                value={checkIn}
                onChange={handleCheckInChange}
                ariaLabel="Instant booking check-in date"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                Check-out ({isHourly ? `${bookedHours}h` : `${nights}N`})
              </label>
              <DatePicker
                variant="input"
                align="start"
                value={checkOut}
                min={checkIn || undefined}
                onChange={handleCheckOutChange}
                ariaLabel="Instant booking check-out date"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                Nights &amp; Adults
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3].map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setStayNights(n)}
                    className={cn(
                      'h-9 px-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer tabular-nums',
                      !isHourly && nights === n
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                        : 'bg-[var(--background)] border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]'
                    )}
                  >
                    {n}N
                  </button>
                ))}
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={adults}
                  onChange={e => setAdults(Math.max(1, Number(e.target.value) || 1))}
                  title="Adults"
                  className="h-9 w-16 text-xs text-center font-bold rounded-xl bg-[var(--background)] tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Row 2b: Check-in Time & Check-out Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1 flex items-center gap-1">
                <Clock className="w-3 h-3" /> Check-in Time
              </label>
              <TimePicker
                align="start"
                value={checkInTime}
                onChange={val => {
                  setCheckInTime(val);
                  setSelectedRoomNumber('');
                }}
                ariaLabel="Instant booking check-in time"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1 flex items-center gap-1">
                <Clock className="w-3 h-3" /> Check-out Time
              </label>
              <TimePicker
                align="start"
                value={checkOutTime}
                onChange={val => {
                  setCheckOutTime(val);
                  setSelectedRoomNumber('');
                }}
                ariaLabel="Instant booking check-out time"
              />
            </div>
          </div>

          {/* Booking Mode Toggle: Save as Reserved vs Instant Check-In */}
          <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--muted)]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <span className="block text-xs font-bold text-[var(--foreground)]">Booking Action</span>
              <span className="block text-[11px] text-[var(--muted-foreground)]">
                {bookingMode === 'INSTANT_CHECK_IN'
                  ? 'Showing only clean, ready rooms for immediate check-in.'
                  : 'Showing clean & under-cleaning rooms available to reserve.'}
              </span>
            </div>
            <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--background)] p-0.5 text-xs shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => handleBookingModeChange('RESERVED')}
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
                onClick={() => handleBookingModeChange('INSTANT_CHECK_IN')}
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

          {/* Row 3: Room Category */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[var(--foreground)]">
              Room Category
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {activeCategories.map(cat => {
                const avail = categoryAvailability.find(a => a.categoryId === cat.id);
                const modeRoomCount = availableRooms.filter(
                  r => r.categoryId === cat.id && isRoomSelectable(r, bookingMode)
                ).length;
                const displayLeft =
                  avail && !isRoomsLoading
                    ? bookingMode === 'INSTANT_CHECK_IN'
                      ? Math.min(avail.availableCount, modeRoomCount)
                      : modeRoomCount
                    : avail?.availableCount;
                const isSelected = selectedCategory?.id === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategoryId(cat.id);
                      setSelectedRoomNumber('');
                    }}
                    className={cn(
                      'p-2.5 rounded-xl border text-left transition-all cursor-pointer',
                      isSelected
                        ? 'bg-[var(--primary)]/10 border-[var(--primary)] ring-1 ring-[var(--primary)]'
                        : 'bg-[var(--background)] border-[var(--border)] hover:bg-[var(--muted)]/40'
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-[var(--foreground)] truncate">
                        {cat.name}
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums">
                      <span className="font-semibold text-[var(--primary)]">
                        {formatCurrency(cat.basePrice)}/N
                      </span>
                      {avail && displayLeft !== undefined && (
                        <span
                          className={cn(
                            'px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0',
                            displayLeft > 0
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          )}
                        >
                          {displayLeft > 0 ? `${displayLeft}/${avail.totalRooms} left` : 'Sold out'}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 4: Available Room Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[var(--foreground)]">
                Assign Room{' '}
                <span className="text-[11px] font-normal text-[var(--muted-foreground)]">
                  ({bookingMode === 'INSTANT_CHECK_IN' ? 'Clean rooms only' : 'Clean & under cleaning'})
                </span>
              </label>
              {bookingMode === 'RESERVED' && (
                <button
                  type="button"
                  onClick={() => {
                    setAssignAtCheckIn(prev => !prev);
                    if (!assignAtCheckIn) setSelectedRoomNumber('');
                  }}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer',
                    assignAtCheckIn
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-400'
                      : 'bg-[var(--background)] border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                  )}
                >
                  {assignAtCheckIn ? '✓ Assign at Check-in' : 'Assign at Check-in'}
                </button>
              )}
            </div>

            {!assignAtCheckIn && (
              isRoomsLoading ? (
                <div className="h-14 rounded-xl bg-[var(--muted)]/40 animate-pulse" />
              ) : visibleCategoryRooms.length === 0 ? (
                <div className="p-3 rounded-xl border border-dashed border-[var(--border)] text-xs text-[var(--muted-foreground)] text-center">
                  {bookingMode === 'INSTANT_CHECK_IN'
                    ? 'No clean, ready rooms in this category right now. Switch to "Save as Reserved" to select rooms under cleaning.'
                    : 'No clean or under-cleaning rooms available in this category for the selected dates.'}
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {visibleCategoryRooms.map(room => {
                    const isPicked = selectedRoomNumber === room.roomNumber;
                    const isCleaning = isCleaningReservable(room);
                    return (
                      <button
                        key={room.roomId}
                        type="button"
                        onClick={() => setSelectedRoomNumber(room.roomNumber)}
                        title={
                          isCleaning
                            ? `Room ${room.roomNumber} — Under cleaning (reservable; must be clean before check-in)`
                            : `Room ${room.roomNumber} — Clean & Ready`
                        }
                        className={cn(
                          'p-2 rounded-xl border text-center transition-all cursor-pointer',
                          isPicked
                            ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)] shadow-xs'
                            : isCleaning
                              ? 'bg-orange-500/10 border-orange-500/40 text-orange-800 dark:text-orange-300 hover:bg-orange-500/20'
                              : 'bg-[var(--background)] border-[var(--border)] hover:border-[var(--primary)]/50'
                        )}
                      >
                        <div className="flex items-center justify-center gap-1 text-xs font-bold">
                          <BedDouble className="w-3 h-3 shrink-0" />
                          <span>{room.roomNumber}</span>
                        </div>
                        <div className="text-[10px] opacity-85 truncate">
                          {isCleaning ? 'Cleaning' : 'Clean'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )
            )}
          </div>

          {/* Meal Plan (when configured) */}
          {mealPlans.length > 0 && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--foreground)]">
                Meal Plan
              </label>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedMealPlanId(null)}
                  className={cn(
                    'px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer',
                    selectedMealPlanId == null
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                      : 'bg-[var(--background)] border-[var(--border)] text-[var(--foreground)]'
                  )}
                >
                  Room Only
                </button>
                {mealPlans.map(mp => (
                  <button
                    key={mp.id}
                    type="button"
                    onClick={() => setSelectedMealPlanId(mp.id)}
                    className={cn(
                      'px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer',
                      selectedMealPlanId === mp.id
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                        : 'bg-[var(--background)] border-[var(--border)] text-[var(--foreground)]'
                    )}
                  >
                    {mp.code} · {mp.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Row 5: Live Summary + Optional Advance */}
          <div className="p-3.5 rounded-xl bg-[var(--muted)]/40 border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 text-xs tabular-nums">
              <div className="text-[var(--muted-foreground)]">
                {isHourly
                  ? `${bookedHours}h × ${formatCurrency(effectiveHourlyRate)}/hr`
                  : `${nights}N × ${formatCurrency(nightlyRate)}`}{' '}
                + GST {formatCurrency(gstTax)}
                {mealPreview.total > 0 ? ` + Meals ${formatCurrency(mealPreview.total)}` : ''}
              </div>
              <div className="text-sm font-black text-[var(--foreground)]">
                Total: {formatCurrency(grandTotal)}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-[var(--muted-foreground)] whitespace-nowrap">
                Advance (₹):
              </label>
              <Input
                type="number"
                min={0}
                max={grandTotal}
                value={advanceDeposit}
                onChange={e => setAdvanceDeposit(Math.max(0, Number(e.target.value) || 0))}
                className="h-8 w-28 text-xs font-bold rounded-lg bg-[var(--background)] tabular-nums"
              />
            </div>
          </div>
        </div>
        )}

        {/* Footer */}
        {!createdBooking && (
        <div className="px-6 py-3.5 bg-[var(--muted)]/40 border-t border-[var(--border)] flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isSubmitting}
            onClick={() => {
              resetForm();
              onClose();
            }}
            className="cursor-pointer"
          >
            Cancel
          </Button>

          <div className="flex items-center gap-2">
            {bookingMode === 'RESERVED' ? (
              <Button
                type="button"
                size="sm"
                disabled={isSubmitting}
                onClick={() => handleSubmit(false)}
                className="bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] rounded-xl font-bold shadow-md cursor-pointer"
              >
                {isSubmitting ? 'Saving...' : 'Save as Reserved'}
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                disabled={isSubmitting}
                onClick={() => handleSubmit(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 font-bold rounded-xl shadow-md cursor-pointer"
              >
                <Key className="w-4 h-4" />
                <span>{isSubmitting ? 'Processing...' : 'Instant Check-In'}</span>
              </Button>
            )}
          </div>
        </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
