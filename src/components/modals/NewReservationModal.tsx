import React, { useEffect, useRef, useState } from 'react';
import type { CountryCode } from 'libphonenumber-js';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Key,
  AlertCircle,
  Check,
  User,
  Calendar,
  BedDouble,
} from 'lucide-react';
import { useRooms } from '../../hooks/useRooms';
import {
  useOperations,
  useCategoryAvailability,
  useAvailableRooms,
  useCategoryRateOverrides,
  checkDuplicateBookings,
} from '../../hooks/useOperations';
import { useHotelPreferences } from '../../hooks/useHotelPreferences';
import { useTaxRules } from '../../hooks/useTaxRules';
import { calculateMealPlanPreview, useMealPlans } from '../../hooks/useMealPlans';
import { useBookingPolicy } from '../../hooks/useBookingPolicy';
import { useModal } from '../../context/ModalContext';
import { getPhoneInputParts, normalizePhoneNumber } from '../../lib/phone';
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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/Dialog';
import type { BookingSource, PaymentMethod } from '../../types/operations';
import {
  normalizeIdType,
  normalizeBookingSource,
  generateReservationIdempotencyKey,
  type FoundGuestProfile,
} from './reservation/reservationTypes';
import { Step1GuestProfile } from './reservation/Step1GuestProfile';
import { Step2StayRoomSelect } from './reservation/Step2StayRoomSelect';
import {
  Step3BillingSettle,
  type PriceChangeConfirmationSummary,
} from './reservation/Step3BillingSettle';

export const NewReservationModal: React.FC = () => {
  const {
    isNewReservationOpen,
    closeNewReservation,
    prefillReservation,
    editingReservation,
  } = useModal();
  const { categories } = useRooms(isNewReservationOpen);

  const [todayStr] = useState(() => getTodayIsoDate());
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [duplicateWarnings, setDuplicateWarnings] = useState<
    Array<{
      id: number;
      reservationCode: string;
      status: string;
      categoryName: string;
      checkInDate: string;
      checkOutDate: string;
    }>
  >([]);

  // Dates & Room
  const { policy: bookingPolicy } = useBookingPolicy(isNewReservationOpen);
  const [checkIn, setCheckIn] = useState(todayStr);
  const [checkOut, setCheckOut] = useState(() => addDaysToIsoDate(todayStr, 1));
  const [checkInTime, setCheckInTime] = useState(() => bookingPolicy.defaultCheckInTime || '12:00');
  const [checkOutTime, setCheckOutTime] = useState(() => bookingPolicy.defaultCheckOutTime || '11:00');
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);

  const activeCategories = categories.filter(c => c.isActive !== false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(() => activeCategories[0]?.id || 1);
  const [selectedRoomNumber, setSelectedRoomNumber] = useState<string>('');
  const [bookingMode, setBookingMode] = useState<'RESERVED' | 'INSTANT_CHECK_IN'>('RESERVED');
  const [assignAtCheckIn, setAssignAtCheckIn] = useState<boolean>(true);
  const [isSharedBooking, setIsSharedBooking] = useState<boolean>(false);
  const [reservationNotes, setReservationNotes] = useState<string>('');

  // Guest Details
  const [phone, setPhone] = useState('');
  const [phoneCountry, setPhoneCountry] = useState<CountryCode>('IN');
  const [phoneError, setPhoneError] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [idType, setIdType] = useState('Aadhaar');
  const [idNumber, setIdNumber] = useState('');
  const [bookingSource, setBookingSource] = useState<BookingSource>('WALKIN');
  const [specialRequests, setSpecialRequests] = useState<string[]>([]);
  const [purposeOfVisit, setPurposeOfVisit] = useState<string>('LEISURE');
  const [dateOfBirth, setDateOfBirth] = useState<string>('');
  const [city, setCity] = useState<string>('');
  const [stateRegion, setStateRegion] = useState<string>('');
  const [blacklistOverrideReason, setBlacklistOverrideReason] = useState<string>('');
  const [confirmPriceChange, setConfirmPriceChange] = useState<boolean>(false);

  // CRM Guest Lookup
  const [searchStatus, setSearchStatus] = useState<'idle' | 'searching' | 'found' | 'not_found'>('idle');
  const [foundGuest, setFoundGuest] = useState<FoundGuestProfile | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lookupSeqRef = useRef<number>(0);

  // Stable Idempotency Key per submission attempt (BUG-12)
  const idempotencyKeyRef = useRef<string>(generateReservationIdempotencyKey());

  // Step 3 Billing & Settlement
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [paidDeposit, setPaidDeposit] = useState<number>(0);

  // Authoritative Backend Availability (BUG-02) — fetch only once Room Selection step is active or prefilled/editing
  const needsAvailability = Boolean(
    isNewReservationOpen && (step >= 2 || prefillReservation?.roomNumber || editingReservation)
  );
  const { availability: categoryAvailability } = useCategoryAvailability(
    checkIn,
    checkOut,
    needsAvailability,
    checkInTime,
    checkOutTime
  );
  const { rooms: availableRooms, isLoading: isAvailableRoomsLoading } = useAvailableRooms(
    checkIn,
    checkOut,
    undefined,
    editingReservation?.id,
    needsAvailability,
    isSharedBooking,
    checkInTime,
    checkOutTime
  );
  const { createReservation, updateReservation, lookupGuestByPhone } = useOperations(
    checkIn,
    undefined,
    undefined,
    false
  );
  const { activeSpecialRequests, activeGuestTags } = useHotelPreferences(isNewReservationOpen);
  const { taxRules, taxSettings } = useTaxRules(isNewReservationOpen);
  const { mealPlans, rules: mealPlanRules } = useMealPlans(isNewReservationOpen);
  const [selectedMealPlanId, setSelectedMealPlanId] = useState<number | null>(null);
  const [customTagInput, setCustomTagInput] = useState('');

  // Keep selectedCategoryId valid once categories finish loading (render-time sync, zero cascading effect)
  if (
    activeCategories.length > 0 &&
    activeCategories[0]?.id != null &&
    !editingReservation &&
    !activeCategories.some(c => c.id === selectedCategoryId) &&
    selectedCategoryId !== activeCategories[0].id
  ) {
    setSelectedCategoryId(activeCategories[0].id);
  }

  const handleAddCustomTag = () => {
    const trimmed = customTagInput.trim();
    if (trimmed && !specialRequests.includes(trimmed)) {
      setSpecialRequests(prev => [...prev, trimmed]);
      setCustomTagInput('');
    }
  };

  const [prevSyncState, setPrevSyncState] = useState({
    prefillReservation,
    editingReservation,
    isNewReservationOpen,
    policyIn: bookingPolicy.defaultCheckInTime,
    policyOut: bookingPolicy.defaultCheckOutTime,
  });

  useEffect(() => {
    if (isNewReservationOpen) {
      idempotencyKeyRef.current = generateReservationIdempotencyKey();
    }
  }, [isNewReservationOpen, prefillReservation, editingReservation]);

  if (
    prevSyncState.prefillReservation !== prefillReservation ||
    prevSyncState.editingReservation !== editingReservation ||
    prevSyncState.isNewReservationOpen !== isNewReservationOpen ||
    (isNewReservationOpen &&
      !editingReservation &&
      (prevSyncState.policyIn !== bookingPolicy.defaultCheckInTime ||
        prevSyncState.policyOut !== bookingPolicy.defaultCheckOutTime))
  ) {
    const policyOnlyChanged =
      prevSyncState.prefillReservation === prefillReservation &&
      prevSyncState.editingReservation === editingReservation &&
      prevSyncState.isNewReservationOpen === isNewReservationOpen;
    setPrevSyncState({
      prefillReservation,
      editingReservation,
      isNewReservationOpen,
      policyIn: bookingPolicy.defaultCheckInTime,
      policyOut: bookingPolicy.defaultCheckOutTime,
    });

    if (policyOnlyChanged) {
      if (checkInTime === '12:00' && bookingPolicy.defaultCheckInTime) {
        setCheckInTime(bookingPolicy.defaultCheckInTime);
      }
      if (checkOutTime === '11:00' && bookingPolicy.defaultCheckOutTime) {
        setCheckOutTime(bookingPolicy.defaultCheckOutTime);
      }
    } else if (isNewReservationOpen) {
      setBookingMode('RESERVED');
      setConfirmPriceChange(false);
      setBlacklistOverrideReason('');
      setErrorMessage(null);
      setPhoneError('');
      if (!editingReservation) {
        setCheckInTime(bookingPolicy.defaultCheckInTime || '12:00');
        setCheckOutTime(bookingPolicy.defaultCheckOutTime || '11:00');
      }
    }

    if (prefillReservation && isNewReservationOpen) {
      if (prefillReservation.roomNumber) {
        setSelectedRoomNumber(prefillReservation.roomNumber);
        setAssignAtCheckIn(false);
      } else {
        setSelectedRoomNumber('');
        setAssignAtCheckIn(true);
      }
      if (prefillReservation.checkIn) setCheckIn(prefillReservation.checkIn);
      if (prefillReservation.checkOut) setCheckOut(prefillReservation.checkOut);
      if (prefillReservation.guestName) {
        const parts = prefillReservation.guestName.split(' ');
        setFirstName(parts[0] || '');
        setLastName(parts.slice(1).join(' ') || 'Guest');
      }
      if (prefillReservation.phone) {
        const phoneParts = getPhoneInputParts(prefillReservation.phone);
        setPhone(phoneParts.value);
        setPhoneCountry(phoneParts.country);
      }
    }

    if (editingReservation && isNewReservationOpen) {
      setStep(1);
      setSearchStatus('idle');
      setFoundGuest(null);

      const phoneParts = getPhoneInputParts(editingReservation.guest.phone || '');
      setPhone(phoneParts.value);
      setPhoneCountry(phoneParts.country);
      setFirstName(editingReservation.guest.firstName || '');
      setLastName(editingReservation.guest.lastName || '');
      setEmail(editingReservation.guest.email || '');
      if (editingReservation.guest.idType) {
        setIdType(normalizeIdType(editingReservation.guest.idType));
      }
      setIdNumber(editingReservation.guest.idNumber || '');
      setDateOfBirth(
        editingReservation.guest.dateOfBirth
          ? String(editingReservation.guest.dateOfBirth).slice(0, 10)
          : ''
      );
      setCity(editingReservation.guest.city || '');
      setStateRegion(editingReservation.guest.state || '');
      setPurposeOfVisit(
        editingReservation.purposeOfVisit || editingReservation.guest.purposeOfVisit || ''
      );
      setBookingSource(normalizeBookingSource(editingReservation.bookingSource));
      setSpecialRequests(
        editingReservation.specialRequests?.length
          ? editingReservation.specialRequests
          : editingReservation.guest.specialRequests ?? []
      );
      setReservationNotes(editingReservation.reservationNotes || '');
      setCheckIn(editingReservation.checkInDate);
      setCheckOut(editingReservation.checkOutDate);
      setCheckInTime(editingReservation.checkInTime || bookingPolicy.defaultCheckInTime || '12:00');
      setCheckOutTime(editingReservation.checkOutTime || bookingPolicy.defaultCheckOutTime || '11:00');
      setSelectedCategoryId(editingReservation.categoryId);
      if (editingReservation.roomNumber) {
        setSelectedRoomNumber(editingReservation.roomNumber);
        setAssignAtCheckIn(false);
      } else {
        setSelectedRoomNumber('');
        setAssignAtCheckIn(true);
      }
      setAdults(editingReservation.adultsCount || 1);
      setChildren(editingReservation.childrenCount || 0);
      setIsSharedBooking(Boolean(editingReservation.isSharedBooking));
      setPaidDeposit(0);
    }
  }

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  // If prefilled with a roomNumber, sync category to that room's actual category once loaded (render-time sync)
  if (isNewReservationOpen && !editingReservation && !assignAtCheckIn && selectedRoomNumber) {
    const matched = availableRooms.find(r => r.roomNumber === selectedRoomNumber);
    if (
      matched?.categoryId &&
      matched.categoryId !== selectedCategoryId &&
      activeCategories.some(c => c.id === matched.categoryId)
    ) {
      setSelectedCategoryId(matched.categoryId);
    }
  }

  const selectedCategory = activeCategories.find(c => c.id === selectedCategoryId) || activeCategories[0];
  const matchedAvailRoom = !assignAtCheckIn && selectedRoomNumber
    ? availableRooms.find(r => r.roomNumber === selectedRoomNumber)
    : undefined;

  // Rate resolution (BUG-07 + BUG-08 + Dynamic Rate Calendar MISSING-03):
  // - Edit mode with SAME category -> preserve negotiated ratePerNight from editingReservation
  // - New booking OR category changed -> honor Room.custom_price (effectivePrice) if pre-assigned, else category basePrice
  // - Overnight stays also apply date-range CategoryRateOverride + extra adult/child charges
  const categoryChangedInEdit = Boolean(
    editingReservation && selectedCategory && selectedCategory.id !== editingReservation.categoryId
  );
  const lastStayNight =
    checkIn && checkOut && checkOut > checkIn ? addDaysToIsoDate(checkOut, -1) : checkIn;
  const shouldFetchDynamicRates = Boolean(
    isNewReservationOpen &&
      selectedCategory?.id &&
      checkIn &&
      checkOut &&
      checkOut > checkIn &&
      (!editingReservation || categoryChangedInEdit)
  );
  const { overrides: stayRateOverrides } = useCategoryRateOverrides(
    checkIn,
    lastStayNight,
    selectedCategory?.id,
    shouldFetchDynamicRates
  );

  const baseNightlyRate = editingReservation && !categoryChangedInEdit
    ? editingReservation.ratePerNight
    : (matchedAvailRoom?.effectivePrice ?? selectedCategory?.basePrice ?? 2500);

  const baseAdultsIncluded = selectedCategory?.baseAdults ?? 2;
  const extraPaxFee =
    !editingReservation || categoryChangedInEdit
      ? Math.max(0, adults - baseAdultsIncluded) * (selectedCategory?.extraAdultCharge ?? 0) +
        Math.max(0, children) * (selectedCategory?.extraChildCharge ?? 0)
      : 0;

  const matchedAvailCategory = categoryAvailability.find(c => c.categoryId === selectedCategoryId);
  const resolvedHourlyRate = matchedAvailCategory?.hourlyRate ?? null;
  const isTaxInclusive = Boolean(taxSettings?.isTaxInclusive);

  const editPricingUnchanged = Boolean(
    editingReservation &&
      !categoryChangedInEdit &&
      checkIn === editingReservation.checkInDate &&
      checkOut === editingReservation.checkOutDate
  );

  const isSameDayCheck = Boolean(checkIn && checkOut && checkIn === checkOut);
  const dynamicFinancials =
    !isSameDayCheck && (!editingReservation || categoryChangedInEdit)
      ? calculateDynamicStayFinancials(
          checkIn,
          checkOut,
          baseNightlyRate,
          stayRateOverrides,
          taxRules,
          { extraPaxFee, isTaxInclusive }
        )
      : null;

  const computedFinancials =
    dynamicFinancials ??
    calculateStayFinancialsExact(checkIn, checkOut, baseNightlyRate, taxRules, {
      checkInTime,
      checkOutTime,
      hourlyRate: resolvedHourlyRate,
      isTaxInclusive,
    });
  const nightlyRate = computedFinancials.nightlyRate;
  const nights = computedFinancials.nights;
  const isHourly = Boolean(computedFinancials.isHourly);
  const bookedHours = computedFinancials.bookedHours ?? 0;
  const effectiveHourlyRate = computedFinancials.hourlyRate ?? 0;
  const subtotal =
    editPricingUnchanged && editingReservation
      ? editingReservation.totalRoomCharges
      : computedFinancials.subtotal;
  const gstTax =
    editPricingUnchanged && editingReservation
      ? editingReservation.taxAmount
      : computedFinancials.gstTax;
  const gstRate =
    editPricingUnchanged && editingReservation && editingReservation.totalRoomCharges > 0
      ? Number((editingReservation.taxAmount / editingReservation.totalRoomCharges).toFixed(4))
      : computedFinancials.gstRate;
  const roomGrandTotal =
    editPricingUnchanged && editingReservation
      ? editingReservation.grandTotal
      : computedFinancials.grandTotal;
  const mealPreview = calculateMealPlanPreview({
    mealPlanId: editingReservation ? null : selectedMealPlanId,
    mealPlans,
    rules: mealPlanRules,
    checkIn,
    nights,
    adults,
    children,
    nightlyRate,
    taxRules,
    isTaxInclusive,
  });
  const grandTotal = Number((roomGrandTotal + mealPreview.total).toFixed(2));
  const selectedMealPlan = mealPlans.find(p => p.id === selectedMealPlanId);

  const priceChangeSummary: PriceChangeConfirmationSummary | null =
    editingReservation && categoryChangedInEdit && selectedCategory
      ? {
          oldCategoryName: editingReservation.categoryName,
          newCategoryName: selectedCategory.name,
          oldRate: editingReservation.ratePerNight,
          newRate: nightlyRate,
          oldTotal: editingReservation.grandTotal,
          newTotal: grandTotal,
          difference: Number((grandTotal - editingReservation.grandTotal).toFixed(2)),
        }
      : null;

  const isCheckInLocked = editingReservation?.status === 'CHECKED_IN';

  const handleCheckInChange = (newDate: string) => {
    if (isCheckInLocked) return;
    setCheckIn(newDate);
    const inD = parseLocalIsoDate(newDate);
    const outD = parseLocalIsoDate(checkOut);
    if (!Number.isNaN(inD.getTime()) && (Number.isNaN(outD.getTime()) || outD < inD)) {
      setCheckOut(addDaysToIsoDate(newDate, 1));
    }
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
  };

  const setStayNights = (n: number) => {
    setCheckOut(addDaysToIsoDate(checkIn, n));
    if (checkInTime === '10:00' && checkOutTime === '16:00') {
      setCheckInTime(bookingPolicy.defaultCheckInTime || '12:00');
      setCheckOutTime(bookingPolicy.defaultCheckOutTime || '11:00');
    }
  };

  const handleSelectSameDayHourly = () => {
    setCheckOut(checkIn);
    if (checkOutTime <= checkInTime) {
      setCheckInTime('10:00');
      setCheckOutTime('16:00');
    }
  };

  // Complete form reset (BUG-18)
  const resetForm = () => {
    const freshToday = getTodayIsoDate();
    setStep(1);
    setCheckIn(freshToday);
    setCheckOut(addDaysToIsoDate(freshToday, 1));
    setCheckInTime(bookingPolicy.defaultCheckInTime || '12:00');
    setCheckOutTime(bookingPolicy.defaultCheckOutTime || '11:00');
    setAdults(2);
    setChildren(0);
    setSelectedCategoryId(activeCategories[0]?.id || 1);
    setSelectedRoomNumber('');
    setBookingMode('RESERVED');
    setAssignAtCheckIn(true);
    setIsSharedBooking(false);
    setPhone('');
    setPhoneCountry('IN');
    setPhoneError('');
    setFirstName('');
    setLastName('');
    setEmail('');
    setIdType('Aadhaar');
    setIdNumber('');
    setSpecialRequests([]);
    setReservationNotes('');
    setBookingSource('WALKIN');
    setPurposeOfVisit('LEISURE');
    setDateOfBirth('');
    setCity('');
    setStateRegion('');
    setBlacklistOverrideReason('');
    setConfirmPriceChange(false);
    setPaymentMethod('CASH');
    setPaidDeposit(0);
    setSelectedMealPlanId(null);
    setCustomTagInput('');
    setSearchStatus('idle');
    setFoundGuest(null);
    setErrorMessage(null);
    idempotencyKeyRef.current = generateReservationIdempotencyKey();
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    lookupSeqRef.current += 1;
  };

  const handlePhoneChange = (val: string, country: CountryCode) => {
    setPhone(val);
    setPhoneCountry(country);
    setPhoneError('');

    if (foundGuest) {
      setFoundGuest(null);
      setBlacklistOverrideReason('');
      setFirstName('');
      setLastName('');
      setEmail('');
      setIdType('Aadhaar');
      setIdNumber('');
      setSpecialRequests([]);
      setBookingSource('WALKIN');
      setPurposeOfVisit('LEISURE');
      setDateOfBirth('');
      setCity('');
      setStateRegion('');
    }

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    lookupSeqRef.current += 1;
    const seq = ++lookupSeqRef.current;

    const rawDigits = val.replace(/\D/g, '');
    if (rawDigits.length < 7) {
      setSearchStatus('idle');
      return;
    }

    setSearchStatus('searching');

    debounceTimerRef.current = setTimeout(async () => {
      try {
        const cleanDigits = val.replace(/\D/g, '');
        const normalized = normalizePhoneNumber(val, country) || val;

        let guest = await lookupGuestByPhone(normalized);
        if (seq !== lookupSeqRef.current) return;
        if (!guest && normalized !== cleanDigits) {
          guest = await lookupGuestByPhone(cleanDigits);
          if (seq !== lookupSeqRef.current) return;
        }

        if (guest) {
          const guestName = guest.fullName || `${guest.firstName} ${guest.lastName}`.trim();
          setFoundGuest({
            name: guestName,
            phone: guest.phone,
            email: guest.email,
            idType: guest.idType,
            idNumber: guest.idNumber,
            vipStatus: guest.vipStatus,
            bookingSource: guest.bookingSource,
            specialRequests: Array.isArray(guest.specialRequests) ? guest.specialRequests : [],
            dateOfBirth: guest.dateOfBirth,
            city: guest.city,
            state: guest.state,
            purposeOfVisit: guest.purposeOfVisit,
            isBlacklisted: Boolean(guest.isBlacklisted),
            blacklistReason: guest.blacklistReason,
          });
          setSearchStatus('found');
          if (guest.firstName) setFirstName(guest.firstName);
          if (guest.lastName) setLastName(guest.lastName);
          if (guest.email) setEmail(guest.email);
          if (guest.idType) setIdType(normalizeIdType(guest.idType));
          if (guest.idNumber !== undefined && guest.idNumber !== null) {
            setIdNumber(String(guest.idNumber));
          }
          if (guest.bookingSource) setBookingSource(normalizeBookingSource(guest.bookingSource));
          if (Array.isArray(guest.specialRequests) && guest.specialRequests.length > 0) {
            setSpecialRequests(guest.specialRequests);
          }
          if (guest.dateOfBirth) setDateOfBirth(String(guest.dateOfBirth).slice(0, 10));
          if (guest.city) setCity(guest.city);
          if (guest.state) setStateRegion(guest.state);
          if (guest.purposeOfVisit) setPurposeOfVisit(guest.purposeOfVisit);
        } else {
          setFoundGuest(null);
          setSearchStatus('not_found');
        }
      } catch (err) {
        console.warn('Guest lookup error:', err);
        setFoundGuest(null);
        setSearchStatus('not_found');
      }
    }, 400);
  };

  const toggleSpecialRequest = (tag: string) => {
    setSpecialRequests(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const validateStep1 = (): string | null => {
    // Policy 4: Mandatory, valid, non-placeholder phone
    if (!phone.trim()) {
      setPhoneError('Guest phone number is required.');
      return 'Guest phone number is required.';
    }
    const normalized = normalizePhoneNumber(phone, phoneCountry);
    const phoneErr = validateGuestPhoneError(normalized || phone);
    if (!normalized || phoneErr) {
      const msg = phoneErr || 'Enter a valid phone number for the selected country.';
      setPhoneError(msg);
      return msg;
    }
    if (!firstName.trim()) {
      return 'Guest first name is required.';
    }
    const blacklisted = Boolean(foundGuest?.isBlacklisted || editingReservation?.guest.isBlacklisted);
    if (blacklisted && !blacklistOverrideReason.trim()) {
      return 'Guest is blacklisted. Please enter an authorized management override reason to proceed.';
    }
    return null;
  };

  const validateStep2 = (): string | null => {
    if (!selectedCategory) return 'Please select a room category.';
    if (!editingReservation && checkIn < todayStr) {
      return 'Check-in date cannot be in the past.';
    }
    if (checkOut < checkIn) return 'Check-out date cannot be before check-in date.';
    if (checkOut === checkIn && checkOutTime <= checkInTime) {
      return 'For same-day hourly bookings, check-out time must be after check-in time.';
    }
    if (adults < 1 || children < 0) return 'At least 1 adult is required and children cannot be negative.';
    if (adults > selectedCategory.maxAdults || children > selectedCategory.maxChildren) {
      return `${selectedCategory.name} allows at most ${selectedCategory.maxAdults} adult(s) and ${selectedCategory.maxChildren} child(ren).`;
    }
    if (editingReservation?.status === 'CHECKED_IN' && assignAtCheckIn) {
      return 'A checked-in reservation must have a physical room assigned.';
    }
    if (!assignAtCheckIn && selectedRoomNumber) {
      const rm = availableRooms.find(r => r.roomNumber === selectedRoomNumber);
      const isCleaningReservable = Boolean(
        rm && rm.roomStatus === 'CLEANING' && rm.reason === 'Needs cleaning'
      );
      if (rm) {
        if (!editingReservation && bookingMode === 'INSTANT_CHECK_IN') {
          if (!rm.isAvailable || !rm.isReady) {
            return `Room ${selectedRoomNumber} is not clean/ready for Instant Check-In (${rm.reason}).`;
          }
        } else if (!rm.isAvailable && !isCleaningReservable) {
          return `Room ${selectedRoomNumber} is unavailable (${rm.reason}) for ${checkIn} to ${checkOut}.`;
        }
      }
    }
    return null;
  };

  const handleNextStep = () => {
    setErrorMessage(null);
    if (step === 1) {
      const err = validateStep1();
      if (err) {
        setErrorMessage(err);
        return;
      }
      setStep(2);
    } else if (step === 2) {
      const err = validateStep2();
      if (err) {
        setErrorMessage(err);
        return;
      }
      setStep(3);
    }
  };

  const handleFinish = async (isInstantCheckIn: boolean, asWaitlist = false) => {
    setErrorMessage(null);

    const err1 = validateStep1();
    if (err1) {
      setErrorMessage(err1);
      setStep(1);
      return;
    }
    const err2 = validateStep2();
    if (err2) {
      setErrorMessage(err2);
      setStep(2);
      return;
    }

    const normalizedPhone = normalizePhoneNumber(phone, phoneCountry);
    if (!normalizedPhone) {
      setPhoneError('Enter a valid guest phone number.');
      setErrorMessage('Enter a valid guest phone number.');
      setStep(1);
      return;
    }

    if (editingReservation && priceChangeSummary && !confirmPriceChange) {
      setErrorMessage('Please confirm the room category & tariff change before saving.');
      return;
    }

    if (!editingReservation) {
      const advErr = validateAdvanceDeposit(paidDeposit, grandTotal);
      if (advErr) {
        setErrorMessage(advErr);
        return;
      }
    }

    const roomId = !assignAtCheckIn ? matchedAvailRoom?.roomId : undefined;

    if (isInstantCheckIn && roomId && matchedAvailRoom && !matchedAvailRoom.isReady) {
      setErrorMessage(
        `Room ${matchedAvailRoom.roomNumber} is not ready for immediate check-in (${matchedAvailRoom.reason}). Choose a ready room or leave unassigned.`
      );
      setStep(2);
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingReservation) {
        await updateReservation({
          reservationId: editingReservation.id,
          categoryId: selectedCategory.id,
          roomId: roomId || undefined,
          clearRoom:
            assignAtCheckIn &&
            Boolean(editingReservation.roomId) &&
            editingReservation.status === 'RESERVED',
          checkInDate: isCheckInLocked ? undefined : checkIn,
          checkOutDate: checkOut,
          checkInTime,
          checkOutTime,
          guestFirstName: firstName.trim(),
          guestLastName: lastName.trim() || 'Guest',
          guestPhone: normalizedPhone,
          guestEmail: email || undefined,
          idType,
          idNumber: idNumber || undefined,
          dateOfBirth: dateOfBirth || undefined,
          city: city.trim() || undefined,
          state: stateRegion.trim() || undefined,
          purposeOfVisit: purposeOfVisit || undefined,
          bookingSource,
          adultsCount: adults,
          childrenCount: children,
          isSharedBooking,
          // Preserve negotiated rate when category is unchanged; let backend apply dynamic rates when category changes
          ratePerNight: categoryChangedInEdit && isHourly ? effectiveHourlyRate : undefined,
          confirmPriceChange: categoryChangedInEdit ? confirmPriceChange : undefined,
          specialRequests,
          reservationNotes: reservationNotes.trim(),
          blacklistOverrideReason: blacklistOverrideReason.trim() || undefined,
        });
        resetForm();
        closeNewReservation();
        return;
      }

      // Single atomic backend call for both Reserve and Instant Check-In (BUG-12)
      await createReservation({
        categoryId: selectedCategory.id,
        checkInDate: checkIn,
        checkOutDate: checkOut,
        checkInTime,
        checkOutTime,
        roomId: asWaitlist ? undefined : (roomId || undefined),
        guestFirstName: firstName.trim(),
        guestLastName: lastName.trim() || 'Guest',
        guestPhone: normalizedPhone,
        guestEmail: email || undefined,
        idType,
        idNumber: idNumber || undefined,
        specialRequests,
        reservationNotes: reservationNotes.trim() || undefined,
        bookingSource,
        adultsCount: adults,
        childrenCount: children,
        isSharedBooking,
        // Let backend resolve dynamic date-range rates & extra pax fees authoritatively for overnight stays
        ratePerNight: isHourly ? effectiveHourlyRate : undefined,
        advancePayment: asWaitlist ? 0 : paidDeposit,
        paymentMethod,
        idempotencyKey: idempotencyKeyRef.current,
        purposeOfVisit: purposeOfVisit || undefined,
        dateOfBirth: dateOfBirth || undefined,
        city: city.trim() || undefined,
        state: stateRegion.trim() || undefined,
        instantCheckIn: asWaitlist ? false : isInstantCheckIn,
        isWaitlisted: asWaitlist,
        blacklistOverrideReason: blacklistOverrideReason.trim() || undefined,
        mealPlanId: selectedMealPlanId ?? undefined,
      });

      resetForm();
      closeNewReservation();
    } catch (err: any) {
      console.error('Reservation submission failed:', err);
      // Fresh idempotency key for a modified retry after a validation/business error
      idempotencyKeyRef.current = generateReservationIdempotencyKey();
      setErrorMessage(err?.message || 'Failed to save reservation. Please verify details and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    const normalized =
      isNewReservationOpen && !editingReservation && checkIn && checkOut
        ? normalizePhoneNumber(phone, phoneCountry)
        : null;
    const timer = setTimeout(() => {
      if (!normalized) {
        setDuplicateWarnings([]);
        return;
      }
      void checkDuplicateBookings(normalized, checkIn, checkOut)
        .then(res => setDuplicateWarnings(res))
        .catch(() => setDuplicateWarnings([]));
    }, 450);
    return () => clearTimeout(timer);
  }, [isNewReservationOpen, editingReservation, phone, phoneCountry, checkIn, checkOut]);

  return (
    <Dialog
      open={isNewReservationOpen}
      onOpenChange={open => {
        if (!open) {
          resetForm();
          closeNewReservation();
        }
      }}
    >
      <DialogContent
        className="w-[96vw] sm:max-w-5xl xl:max-w-6xl bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] p-0 overflow-hidden shadow-2xl rounded-2xl gap-0"
        onPointerDownOutside={e => e.preventDefault()}
        onInteractOutside={e => e.preventDefault()}
        onEscapeKeyDown={e => e.preventDefault()}
      >
        {/* Stepper Header */}
        <div className="px-6 py-4 bg-[var(--muted)]/40 border-b border-[var(--border)]">
          <DialogHeader className="pr-12">
            <DialogTitle className="flex items-center justify-between gap-3 text-base sm:text-lg font-bold tracking-tight">
              <span className="flex items-center gap-2.5 min-w-0 truncate">
                <span className="w-8 h-8 rounded-xl bg-[var(--primary)]/12 border border-[var(--primary)]/25 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4 text-[var(--primary)]" />
                </span>
                <span className="truncate">
                  {editingReservation
                    ? `Edit Reservation · ${editingReservation.reservationCode}`
                    : 'Create Direct Booking'}
                </span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full border border-[var(--border)] bg-[var(--background)] text-[11px] font-mono font-semibold text-[var(--muted-foreground)] shrink-0 tabular-nums">
                Step {step} of 3
              </span>
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-3 gap-2.5 mt-3.5">
            {[
              { num: 1 as const, label: 'Guest Profile' },
              { num: 2 as const, label: 'Stay & Room' },
              { num: 3 as const, label: 'Billing & Settle' },
            ].map(s => {
              const isCurrent = step === s.num;
              const isCompleted = step > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  disabled={!isCompleted}
                  onClick={() => {
                    if (isCompleted) {
                      setErrorMessage(null);
                      setStep(s.num);
                    }
                  }}
                  className={cn(
                    'flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all text-left',
                    isCurrent
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)] shadow-xs'
                      : isCompleted
                        ? 'bg-[var(--primary)]/10 text-[var(--primary)] border-[var(--primary)]/30 hover:bg-[var(--primary)]/15 cursor-pointer'
                        : 'bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)] cursor-default'
                  )}
                >
                  <span
                    className={cn(
                      'w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 tabular-nums',
                      isCurrent
                        ? 'bg-white/20 text-white'
                        : isCompleted
                          ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                          : 'bg-[var(--muted)] text-[var(--muted-foreground)]'
                    )}
                  >
                    {isCompleted ? <Check className="w-3 h-3" /> : s.num}
                  </span>
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Duplicate Booking Warning (MISSING-15) */}
        {!editingReservation && duplicateWarnings.length > 0 && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              Possible duplicate: {duplicateWarnings.map(d => `${d.reservationCode} (${d.categoryName}, ${d.checkInDate}→${d.checkOutDate})`).join(', ')} already exists for this phone.
            </span>
          </div>
        )}

        {/* Error notification banner */}
        {errorMessage && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-[var(--destructive)]/15 border border-[var(--destructive)]/30 text-[var(--destructive)] text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Two-Column Body: Active Step Form + Live Booking Summary Rail */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] max-h-[70vh] overflow-hidden">
          <div className="p-6 space-y-5 overflow-y-auto overscroll-contain">
          {step === 1 && (
            <Step1GuestProfile
              phone={phone}
              phoneCountry={phoneCountry}
              phoneError={phoneError}
              onPhoneChange={handlePhoneChange}
              searchStatus={searchStatus}
              foundGuest={foundGuest}
              bookingSource={bookingSource}
              setBookingSource={setBookingSource}
              firstName={firstName}
              setFirstName={setFirstName}
              lastName={lastName}
              setLastName={setLastName}
              email={email}
              setEmail={setEmail}
              idType={idType}
              setIdType={setIdType}
              idNumber={idNumber}
              setIdNumber={setIdNumber}
              purposeOfVisit={purposeOfVisit}
              setPurposeOfVisit={setPurposeOfVisit}
              dateOfBirth={dateOfBirth}
              setDateOfBirth={setDateOfBirth}
              city={city}
              setCity={setCity}
              stateRegion={stateRegion}
              setStateRegion={setStateRegion}
              specialRequests={specialRequests}
              toggleSpecialRequest={toggleSpecialRequest}
              activeGuestTags={activeGuestTags}
              activeSpecialRequests={activeSpecialRequests}
              customTagInput={customTagInput}
              setCustomTagInput={setCustomTagInput}
              handleAddCustomTag={handleAddCustomTag}
              isBlacklistedGuest={Boolean(editingReservation?.guest.isBlacklisted)}
              blacklistReason={editingReservation?.guest.blacklistReason}
              blacklistOverrideReason={blacklistOverrideReason}
              setBlacklistOverrideReason={setBlacklistOverrideReason}
            />
          )}

          {step === 2 && (
            <Step2StayRoomSelect
              checkIn={checkIn}
              checkOut={checkOut}
              checkInTime={checkInTime}
              checkOutTime={checkOutTime}
              nights={nights}
              isHourly={isHourly}
              bookedHours={bookedHours}
              turnoverBufferMinutes={bookingPolicy.turnoverBufferMinutes}
              isCheckInLocked={isCheckInLocked}
              onCheckInChange={handleCheckInChange}
              onCheckOutChange={handleCheckOutChange}
              onCheckInTimeChange={setCheckInTime}
              onCheckOutTimeChange={setCheckOutTime}
              onSetStayNights={setStayNights}
              onSelectSameDayHourly={handleSelectSameDayHourly}
              adults={adults}
              setAdults={setAdults}
              childrenCount={children}
              setChildren={setChildren}
              activeCategories={activeCategories}
              selectedCategoryId={selectedCategoryId}
              onSelectCategoryId={id => {
                setSelectedCategoryId(id);
                setConfirmPriceChange(false);
                // If currently selected room doesn't belong to new category, clear room pick
                const currentRoom = selectedRoomNumber
                  ? availableRooms.find(r => r.roomNumber === selectedRoomNumber)
                  : undefined;
                if (currentRoom && currentRoom.categoryId !== id) {
                  setSelectedRoomNumber('');
                }
              }}
              categoryAvailability={categoryAvailability}
              assignAtCheckIn={assignAtCheckIn}
              onToggleAssignAtCheckIn={setAssignAtCheckIn}
              bookingMode={editingReservation ? undefined : bookingMode}
              onBookingModeChange={
                editingReservation
                  ? undefined
                  : nextMode => {
                      setBookingMode(nextMode);
                      setErrorMessage(null);
                      if (nextMode === 'INSTANT_CHECK_IN' && selectedRoomNumber) {
                        const rm = availableRooms.find(r => r.roomNumber === selectedRoomNumber);
                        if (rm && (!rm.isAvailable || !rm.isReady)) {
                          setSelectedRoomNumber('');
                        }
                      }
                    }
              }
              isSharedBooking={isSharedBooking}
              onToggleSharedBooking={val => {
                setIsSharedBooking(val);
                setSelectedRoomNumber('');
              }}
              reservationNotes={reservationNotes}
              onReservationNotesChange={setReservationNotes}
              availableRooms={availableRooms}
              isRoomsLoading={isAvailableRoomsLoading}
              selectedRoomNumber={selectedRoomNumber}
              onSelectRoomNumber={(num, catId) => {
                setSelectedRoomNumber(num);
                if (catId && catId !== selectedCategoryId) {
                  setSelectedCategoryId(catId);
                  setConfirmPriceChange(false);
                }
              }}
              mealPlans={editingReservation ? [] : mealPlans}
              selectedMealPlanId={editingReservation ? null : selectedMealPlanId}
              onSelectMealPlanId={setSelectedMealPlanId}
            />
          )}

          {step === 3 && (
            <Step3BillingSettle
              isEditMode={Boolean(editingReservation)}
              existingPaidAmount={editingReservation?.paidAmount ?? 0}
              categoryName={selectedCategory?.name}
              nights={nights}
              isHourlyBooking={isHourly}
              bookedHours={bookedHours}
              hourlyRate={effectiveHourlyRate}
              checkInTime={checkInTime}
              checkOutTime={checkOutTime}
              selectedRoomNumber={selectedRoomNumber}
              isSharedBooking={isSharedBooking}
              bookingSource={bookingSource}
              purposeOfVisit={purposeOfVisit}
              city={city}
              stateRegion={stateRegion}
              nightlyRate={nightlyRate}
              subtotal={subtotal}
              gstRatePct={Math.round(gstRate * 100)}
              gstTax={gstTax}
              mealPlanName={selectedMealPlan?.code}
              mealPlanSubtotal={mealPreview.subtotal}
              mealPlanTax={mealPreview.tax}
              grandTotal={grandTotal}
              specialRequests={specialRequests}
              paymentMethod={paymentMethod}
              setPaymentMethod={setPaymentMethod}
              paidDeposit={paidDeposit}
              setPaidDeposit={setPaidDeposit}
              priceChangeSummary={priceChangeSummary}
              confirmPriceChange={confirmPriceChange}
              setConfirmPriceChange={setConfirmPriceChange}
            />
          )}
          </div>

          {/* Live Booking Summary Rail */}
          <aside className="hidden lg:flex flex-col justify-between p-5 bg-[var(--muted)]/25 border-l border-[var(--border)] overflow-y-auto overscroll-contain text-left">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Booking Summary
                </span>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)]">
                  {bookingSource}
                </span>
              </div>

              {/* Guest block */}
              <div className="p-3 rounded-xl bg-[var(--background)] border border-[var(--border)] space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                  <User className="w-3 h-3 text-[var(--primary)] shrink-0" />
                  <span>Guest</span>
                </div>
                <div className="text-xs font-bold text-[var(--foreground)] truncate">
                  {[firstName, lastName].filter(Boolean).join(' ') || 'Guest name pending'}
                </div>
                <div className="text-[11px] font-mono text-[var(--muted-foreground)] truncate">
                  {phone || 'Phone pending'}
                </div>
              </div>

              {/* Stay & Room block */}
              <div className="p-3 rounded-xl bg-[var(--background)] border border-[var(--border)] space-y-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                    <Calendar className="w-3 h-3 text-[var(--primary)] shrink-0" />
                    <span>Stay</span>
                  </div>
                  <div className="text-xs font-semibold text-[var(--foreground)] tabular-nums">
                    {checkIn} → {checkOut}
                  </div>
                  <div className="text-[11px] text-[var(--muted-foreground)] tabular-nums">
                    {isHourly
                      ? `${bookedHours} Hr${bookedHours > 1 ? 's' : ''} (Same-Day)`
                      : `${nights} Night${nights > 1 ? 's' : ''}`}{' '}
                    · {adults} Adult{adults > 1 ? 's' : ''}
                    {children > 0 ? `, ${children} Child${children > 1 ? 'ren' : ''}` : ''}
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border)]/60 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                    <BedDouble className="w-3 h-3 text-[var(--primary)] shrink-0" />
                    <span>Room</span>
                  </div>
                  <div className="text-xs font-semibold text-[var(--foreground)] truncate">
                    {selectedCategory?.name || 'Category'}
                  </div>
                  <div className="text-[11px] font-medium text-[var(--primary)]">
                    {selectedRoomNumber
                      ? `Room ${selectedRoomNumber}`
                      : assignAtCheckIn
                        ? 'Assign at Check-in'
                        : 'Select room on Step 2'}
                  </div>
                </div>
              </div>
            </div>

            {/* Live Pricing */}
            <div className="mt-4 pt-4 border-t border-[var(--border)] space-y-1.5 text-xs tabular-nums">
              <div className="flex items-center justify-between text-[var(--muted-foreground)]">
                <span>
                  {isHourly
                    ? `${bookedHours}h × ${formatCurrency(effectiveHourlyRate)}/hr`
                    : `${nights}N × ${formatCurrency(nightlyRate)}`}
                </span>
                <span className="font-medium text-[var(--foreground)]">{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-[var(--muted-foreground)]">
                <span>GST ({Math.round(gstRate * 100)}%)</span>
                <span className="font-medium text-[var(--foreground)]">{formatCurrency(gstTax)}</span>
              </div>
              {selectedMealPlan && (
                <div className="flex items-center justify-between text-[var(--muted-foreground)]">
                  <span>Meal ({selectedMealPlan.code})</span>
                  <span className="font-medium text-[var(--foreground)]">
                    {formatCurrency(mealPreview.total)}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between">
                <span className="font-bold text-[var(--foreground)]">Estimated Total</span>
                <span className="text-base font-black text-[var(--foreground)]">
                  {formatCurrency(grandTotal)}
                </span>
              </div>
              {(paidDeposit > 0 || (editingReservation?.paidAmount ?? 0) > 0) && (
                <div className="flex items-center justify-between text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  <span>Paid / Deposit</span>
                  <span>
                    {formatCurrency((editingReservation?.paidAmount ?? 0) + paidDeposit)}
                  </span>
                </div>
              )}
            </div>
          </aside>
        </div>

        {/* Stepper Footer Buttons */}
        <div className="px-6 py-3.5 bg-[var(--muted)]/40 border-t border-[var(--border)] flex items-center justify-between gap-3">
          {step > 1 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setErrorMessage(null);
                setStep((step - 1) as 1 | 2);
              }}
              disabled={isSubmitting}
              className="gap-1 rounded-xl cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                resetForm();
                closeNewReservation();
              }}
              disabled={isSubmitting}
              className="cursor-pointer"
            >
              Cancel
            </Button>
          )}

          <div className="flex gap-2">
            {step < 3 ? (
              <Button
                size="sm"
                className="bg-[var(--primary)] text-white gap-1 rounded-xl font-bold cursor-pointer"
                onClick={handleNextStep}
              >
                Continue <ChevronRight className="w-4 h-4" />
              </Button>
            ) : editingReservation ? (
              <Button
                size="sm"
                className="bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] gap-1.5 font-bold rounded-xl shadow-md cursor-pointer"
                onClick={() => handleFinish(false)}
                disabled={isSubmitting || Boolean(priceChangeSummary && !confirmPriceChange)}
              >
                <Key className="w-4 h-4" /> {isSubmitting ? 'Saving...' : 'Save Changes'}
              </Button>
            ) : (
              bookingMode === 'RESERVED' ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleFinish(false, true)}
                    disabled={isSubmitting}
                    className="rounded-xl font-semibold border-indigo-500/40 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 cursor-pointer"
                    title="Save to waitlist without assigning a room (for sold-out dates)"
                  >
                    Add to Waitlist
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleFinish(false, false)}
                    disabled={isSubmitting}
                    className="bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] rounded-xl font-bold shadow-md cursor-pointer"
                  >
                    {isSubmitting ? 'Saving...' : 'Save as Reserved'}
                  </Button>
                </>
              ) : (
                <Button
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 font-bold rounded-xl shadow-md cursor-pointer"
                  onClick={() => handleFinish(true, false)}
                  disabled={isSubmitting}
                >
                  <Key className="w-4 h-4" /> {isSubmitting ? 'Processing...' : 'Instant Check-In'}
                </Button>
              )
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
