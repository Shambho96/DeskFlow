/**
 * Shared pure booking helpers (dates, 2-decimal ROUND_HALF_UP GST math matching backend,
 * mandatory non-placeholder phone validation, manual payment validation).
 * Kept dependency-free so both React components and Node unit tests can import it directly.
 */

const PLACEHOLDER_NATIONAL = new Set([
  '9900000000',
  '0000000000',
  '1234567890',
  '9999999999',
  '9876543210',
]);

/** Local YYYY-MM-DD formatting without UTC timezone shift (RISK-04). */
export function formatLocalDate(d: Date): string {
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const dy = String(d.getDate()).padStart(2, '0');
  return `${yr}-${mo}-${dy}`;
}

export function getTodayIsoDate(): string {
  return formatLocalDate(new Date());
}

/** Parse YYYY-MM-DD as local midnight so `new Date("YYYY-MM-DD")` never shifts days in UTC-X zones. */
export function parseLocalIsoDate(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) {
    return new Date(NaN);
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** Add `days` to a YYYY-MM-DD date string safely in local calendar arithmetic. */
export function addDaysToIsoDate(iso: string, days: number): string {
  const dt = parseLocalIsoDate(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  dt.setDate(dt.getDate() + days);
  return formatLocalDate(dt);
}

/** Exact calendar night count between YYYY-MM-DD strings (minimum 1 if valid & checkOut > checkIn). */
export function diffNights(checkIn: string, checkOut: string): number {
  const start = parseLocalIsoDate(checkIn);
  const end = parseLocalIsoDate(checkOut);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  const msPerDay = 1000 * 60 * 60 * 24;
  // Round to handle DST transitions cleanly
  const nights = Math.round((end.getTime() - start.getTime()) / msPerDay);
  return Math.max(1, nights);
}

/** Exact 2-decimal ROUND_HALF_UP matching backend `Decimal.quantize(Decimal("0.01"), ROUND_HALF_UP)` (BUG-15). */
export function roundMoneyHalfUp(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  const abs = Math.abs(value);
  // Add tiny epsilon to avoid binary float boundary underflow like 1.005 -> 1.0049999999999999
  return (sign * Math.floor(abs * 100 + 0.5 + 1e-9)) / 100;
}

export interface StayFinancialCalculation {
  nights: number;
  nightlyRate: number;
  subtotal: number;
  gstRate: number;
  gstTax: number;
  grandTotal: number;
  isHourly?: boolean;
  bookedHours?: number;
  hourlyRate?: number;
}

export function computeBookedHours(
  checkIn: string,
  checkOut: string,
  checkInTime: string,
  checkOutTime: string
): number {
  const start = parseLocalIsoDate(checkIn);
  const end = parseLocalIsoDate(checkOut);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  const [inH = 12, inM = 0] = checkInTime.split(':').map(Number);
  const [outH = 11, outM = 0] = checkOutTime.split(':').map(Number);
  const startDt = new Date(start.getFullYear(), start.getMonth(), start.getDate(), inH, inM, 0, 0);
  const endDt = new Date(end.getFullYear(), end.getMonth(), end.getDate(), outH, outM, 0, 0);
  const diffMs = Math.max(0, endDt.getTime() - startDt.getTime());
  return Math.max(1, Math.ceil(diffMs / 3_600_000));
}

export interface TaxSlabRule {
  chargeCategory: string;
  minAmount?: number | null;
  maxAmount?: number | null;
  gstRate: number;
  isActive?: boolean;
}

export function resolveRoomGstFraction(nightlyRate: number, taxRules?: TaxSlabRule[]): number {
  if (taxRules && taxRules.length > 0) {
    const roomRules = taxRules.filter(
      r => r.isActive !== false && r.chargeCategory.toUpperCase() === 'ROOM_CHARGE'
    );
    for (const r of roomRules) {
      const minOk = r.minAmount == null || nightlyRate >= r.minAmount;
      const maxOk = r.maxAmount == null || nightlyRate <= r.maxAmount;
      if (minOk && maxOk) return r.gstRate / 100;
    }
    if (roomRules.length > 0) return roomRules[0].gstRate / 100;
  }
  return nightlyRate > 7500 ? 0.18 : 0.05;
}

export function calculateStayFinancialsExact(
  checkIn: string,
  checkOut: string,
  nightlyRate: number,
  taxRules?: TaxSlabRule[],
  options?: {
    checkInTime?: string;
    checkOutTime?: string;
    hourlyRate?: number | null;
    isTaxInclusive?: boolean;
  }
): StayFinancialCalculation {
  const isHourly = Boolean(checkIn && checkOut && checkIn === checkOut);
  const isTaxInclusive = Boolean(options?.isTaxInclusive);
  const rate = roundMoneyHalfUp(Math.max(0, nightlyRate));
  if (isHourly) {
    const bookedHours = computeBookedHours(
      checkIn,
      checkOut,
      options?.checkInTime || '10:00',
      options?.checkOutTime || '16:00'
    );
    const resolvedHourlyRate =
      options?.hourlyRate != null && options.hourlyRate > 0
        ? roundMoneyHalfUp(options.hourlyRate)
        : roundMoneyHalfUp(rate / 12);
    const gross = roundMoneyHalfUp(resolvedHourlyRate * bookedHours);
    const slabBasis = Math.max(resolvedHourlyRate, gross);
    const gstRate = resolveRoomGstFraction(slabBasis, taxRules);
    const subtotal =
      isTaxInclusive && gstRate > 0
        ? roundMoneyHalfUp((gross * 100) / (100 + gstRate * 100))
        : gross;
    const gstTax = isTaxInclusive ? roundMoneyHalfUp(gross - subtotal) : roundMoneyHalfUp(subtotal * gstRate);
    const grandTotal = isTaxInclusive ? gross : roundMoneyHalfUp(subtotal + gstTax);
    return {
      nights: 0,
      nightlyRate: rate,
      subtotal,
      gstRate,
      gstTax,
      grandTotal,
      isHourly: true,
      bookedHours,
      hourlyRate: resolvedHourlyRate,
    };
  }
  const nights = diffNights(checkIn, checkOut);
  const gross = roundMoneyHalfUp(rate * nights);
  const gstRate = resolveRoomGstFraction(rate, taxRules);
  const subtotal =
    isTaxInclusive && gstRate > 0
      ? roundMoneyHalfUp((gross * 100) / (100 + gstRate * 100))
      : gross;
  const gstTax = isTaxInclusive ? roundMoneyHalfUp(gross - subtotal) : roundMoneyHalfUp(subtotal * gstRate);
  const grandTotal = isTaxInclusive ? gross : roundMoneyHalfUp(subtotal + gstTax);
  return {
    nights,
    nightlyRate: rate,
    subtotal,
    gstRate,
    gstTax,
    grandTotal,
    isHourly: false,
    bookedHours: 0,
  };
}

export interface DynamicStayBreakdown extends StayFinancialCalculation {
  nightlyBreakdown: Array<{ date: string; rate: number; isOverride: boolean }>;
  hasOverrides: boolean;
}

/** Exact per-night pricing matching backend `resolve_nightly_rates` + `compute_nightly_room_charges`. */
export function calculateDynamicStayFinancials(
  checkIn: string,
  checkOut: string,
  baseNightlyRate: number,
  overrides: Array<{ rateDate: string; rate: number }>,
  taxRules?: TaxSlabRule[],
  options?: {
    extraPaxFee?: number;
    isTaxInclusive?: boolean;
  }
): DynamicStayBreakdown {
  const nights = diffNights(checkIn, checkOut);
  const extraPax = roundMoneyHalfUp(Math.max(0, options?.extraPaxFee ?? 0));
  const base = roundMoneyHalfUp(Math.max(0, baseNightlyRate));
  const isTaxInclusive = Boolean(options?.isTaxInclusive);
  const overrideMap = new Map<string, number>();
  for (const ov of overrides) {
    overrideMap.set(ov.rateDate, roundMoneyHalfUp(Math.max(0, ov.rate)));
  }

  const nightlyBreakdown: Array<{ date: string; rate: number; isOverride: boolean }> = [];
  let rawSum = 0;
  let totalSub = 0;
  let totalTax = 0;
  let totalGrand = 0;
  let hasOverrides = false;
  const seenRates = new Set<number>();

  for (let i = 0; i < nights; i++) {
    const stayDate = addDaysToIsoDate(checkIn, i);
    const isOv = overrideMap.has(stayDate);
    if (isOv) hasOverrides = true;
    const dayRate = roundMoneyHalfUp((isOv ? overrideMap.get(stayDate)! : base) + extraPax);
    nightlyBreakdown.push({ date: stayDate, rate: dayRate, isOverride: isOv });
    rawSum = roundMoneyHalfUp(rawSum + dayRate);

    const frac = resolveRoomGstFraction(dayRate, taxRules);
    seenRates.add(frac);
    const sub =
      isTaxInclusive && frac > 0
        ? roundMoneyHalfUp((dayRate * 100) / (100 + frac * 100))
        : dayRate;
    const tax = isTaxInclusive ? roundMoneyHalfUp(dayRate - sub) : roundMoneyHalfUp(sub * frac);
    const grand = isTaxInclusive ? dayRate : roundMoneyHalfUp(sub + tax);
    totalSub = roundMoneyHalfUp(totalSub + sub);
    totalTax = roundMoneyHalfUp(totalTax + tax);
    totalGrand = roundMoneyHalfUp(totalGrand + grand);
  }

  const avgRate = nights > 0 ? roundMoneyHalfUp(rawSum / nights) : base;
  const gstRate =
    seenRates.size === 1
      ? Array.from(seenRates)[0]
      : totalSub > 0
        ? Number((totalTax / totalSub).toFixed(4))
        : 0;

  return {
    nights,
    nightlyRate: avgRate,
    subtotal: totalSub,
    gstRate,
    gstTax: totalTax,
    grandTotal: totalGrand,
    isHourly: false,
    bookedHours: 0,
    nightlyBreakdown,
    hasOverrides,
  };
}

/**
 * Policy 4 / BUG-16: Mandatory, structurally valid, non-placeholder phone number check.
 * Returns null if valid, or a human-readable error message.
 */
export function validateGuestPhoneError(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return 'Guest phone number is required.';
  }
  if (!/^\+?[0-9][0-9 ()-]{5,22}$/.test(trimmed)) {
    return 'Enter a valid guest phone number.';
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) {
    return 'Phone number must contain 8 to 15 digits.';
  }
  const uniqueAll = new Set(digits.split(''));
  const last10 = digits.slice(-10);
  const uniqueLast10 = new Set(last10.split(''));
  if (uniqueAll.size === 1 || uniqueLast10.size === 1 || PLACEHOLDER_NATIONAL.has(last10)) {
    return 'Placeholder phone numbers are not allowed. Enter the guest\'s real phone number.';
  }
  return null;
}

/** Manual payment bounds validation (prevents <= 0 and overpayment). */
export function validateManualPaymentAmount(amount: number, balanceDue: number): string | null {
  if (!Number.isFinite(amount) || amount <= 0) {
    return 'Payment amount must be greater than ₹0.';
  }
  const roundedAmount = roundMoneyHalfUp(amount);
  const roundedBalance = roundMoneyHalfUp(balanceDue);
  if (roundedAmount > roundedBalance) {
    return `Payment amount (₹${roundedAmount.toFixed(2)}) cannot exceed remaining balance due (₹${roundedBalance.toFixed(2)}).`;
  }
  return null;
}

/** Advance deposit validation during booking creation (0 <= advance <= grandTotal). */
export function validateAdvanceDeposit(deposit: number, grandTotal: number): string | null {
  if (!Number.isFinite(deposit) || deposit < 0) {
    return 'Advance deposit cannot be negative.';
  }
  if (roundMoneyHalfUp(deposit) > roundMoneyHalfUp(grandTotal)) {
    return `Advance deposit cannot exceed the grand total (₹${roundMoneyHalfUp(grandTotal).toFixed(2)}).`;
  }
  return null;
}
