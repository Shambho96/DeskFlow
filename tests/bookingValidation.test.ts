import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  addDaysToIsoDate,
  calculateStayFinancialsExact,
  diffNights,
  parseLocalIsoDate,
  roundMoneyHalfUp,
  validateAdvanceDeposit,
  validateGuestPhoneError,
  validateManualPaymentAmount,
} from '../src/lib/bookingValidation.ts';
import {
  isTerminalStatus,
  PAYMENT_METHOD_OPTIONS,
  paymentMethodLabel,
} from '../src/types/operations.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(__dirname, '..', 'src');

describe('Date arithmetic without UTC shift (RISK-04)', () => {
  it('parses YYYY-MM-DD as local calendar date without shifting day', () => {
    const dt = parseLocalIsoDate('2026-12-05');
    assert.equal(dt.getFullYear(), 2026);
    assert.equal(dt.getMonth(), 11);
    assert.equal(dt.getDate(), 5);
  });

  it('handles month-end, year-end, and leap-year additions cleanly', () => {
    assert.equal(addDaysToIsoDate('2026-12-31', 1), '2027-01-01');
    assert.equal(addDaysToIsoDate('2028-02-28', 1), '2028-02-29');
    assert.equal(addDaysToIsoDate('2026-02-28', 1), '2026-03-01');
    assert.equal(addDaysToIsoDate('2026-03-01', 14), '2026-03-15');
  });

  it('computes exact night counts for short, multi-week, and DST-spanning stays', () => {
    assert.equal(diffNights('2026-05-01', '2026-05-02'), 1);
    assert.equal(diffNights('2026-05-01', '2026-05-15'), 14);
    assert.equal(diffNights('2026-03-07', '2026-03-10'), 3);
    assert.equal(diffNights('2026-10-31', '2026-11-03'), 3);
  });
});

describe('2-Decimal ROUND_HALF_UP GST pricing parity with backend (BUG-15)', () => {
  it('applies 12% GST below ₹7,500/night with 2-decimal precision', () => {
    const f = calculateStayFinancialsExact('2026-06-01', '2026-06-04', 2499.5);
    assert.equal(f.nights, 3);
    assert.equal(f.subtotal, 7498.5);
    assert.equal(f.gstRate, 0.12);
    assert.equal(f.gstTax, 899.82);
    assert.equal(f.grandTotal, 8398.32);
  });

  it('applies 18% GST at exactly ₹7,500/night and above', () => {
    const boundary = calculateStayFinancialsExact('2026-06-01', '2026-06-03', 7500);
    assert.equal(boundary.gstRate, 0.18);
    assert.equal(boundary.subtotal, 15000);
    assert.equal(boundary.gstTax, 2700);
    assert.equal(boundary.grandTotal, 17700);
  });

  it('rounds half-up at the third decimal place consistently', () => {
    assert.equal(roundMoneyHalfUp(100.005), 100.01);
    assert.equal(roundMoneyHalfUp(100.004), 100);
    assert.equal(roundMoneyHalfUp(3333.335), 3333.34);
  });
});

describe('Mandatory non-placeholder guest phone validation (Policy 4 / BUG-16)', () => {
  it('accepts valid real phone numbers', () => {
    assert.equal(validateGuestPhoneError('+919812345601'), null);
    assert.equal(validateGuestPhoneError('+14155552671'), null);
    assert.equal(validateGuestPhoneError('98123 45601'), null);
  });

  it('rejects empty, blank, null, and undefined phones', () => {
    assert.match(validateGuestPhoneError('') || '', /required/i);
    assert.match(validateGuestPhoneError('   ') || '', /required/i);
    assert.match(validateGuestPhoneError(null) || '', /required/i);
    assert.match(validateGuestPhoneError(undefined) || '', /required/i);
  });

  it('rejects structurally invalid or too-short/too-long phones', () => {
    assert.match(validateGuestPhoneError('abc123') || '', /valid/i);
    assert.match(validateGuestPhoneError('12345') || '', /valid|8 to 15/i);
    assert.match(validateGuestPhoneError('1234567') || '', /8 to 15/i);
    assert.match(validateGuestPhoneError('+919812345678901234') || '', /8 to 15/i);
  });

  it('rejects dummy and placeholder numbers including old +91 99000 00000 fallback', () => {
    for (const fake of [
      '+91 99000 00000',
      '0000000000',
      '+911111111111',
      '9999999999',
      '1234567890',
      '9876543210',
    ]) {
      assert.match(validateGuestPhoneError(fake) || '', /placeholder/i, `Expected ${fake} to be rejected`);
    }
  });
});

describe('Manual payment & advance deposit bounds validation (BUG-04 / BUG-10)', () => {
  it('accepts partial and exact remaining balance payments', () => {
    assert.equal(validateManualPaymentAmount(1500, 3360), null);
    assert.equal(validateManualPaymentAmount(3360, 3360), null);
    assert.equal(validateManualPaymentAmount(0.01, 0.01), null);
  });

  it('rejects zero, negative, NaN, and overpayments', () => {
    assert.match(validateManualPaymentAmount(0, 3360) || '', /greater than/i);
    assert.match(validateManualPaymentAmount(-50, 3360) || '', /greater than/i);
    assert.match(validateManualPaymentAmount(Number.NaN, 3360) || '', /greater than/i);
    assert.match(validateManualPaymentAmount(3360.01, 3360) || '', /cannot exceed/i);
  });

  it('validates advance deposits strictly within [0, grandTotal]', () => {
    assert.equal(validateAdvanceDeposit(0, 5000), null);
    assert.equal(validateAdvanceDeposit(2500, 5000), null);
    assert.equal(validateAdvanceDeposit(5000, 5000), null);
    assert.match(validateAdvanceDeposit(-1, 5000) || '', /negative/i);
    assert.match(validateAdvanceDeposit(5000.01, 5000) || '', /cannot exceed/i);
  });
});

describe('Manual payment methods & terminal reservation status guards (BUG-23)', () => {
  it('exposes strictly the 5 manual payment methods with readable labels', () => {
    const values = PAYMENT_METHOD_OPTIONS.map(o => o.value);
    assert.deepEqual(values, ['CASH', 'UPI_QR', 'CREDIT_CARD', 'DEBIT_CARD', 'BANK_TRANSFER']);
    assert.equal(paymentMethodLabel('UPI_QR'), 'UPI');
    assert.equal(paymentMethodLabel('DEBIT_CARD'), 'Debit Card');
    assert.equal(paymentMethodLabel('CASH'), 'Cash');
  });

  it('identifies CHECKED_OUT, CANCELLED, and NO_SHOW as terminal statuses', () => {
    assert.equal(isTerminalStatus('CHECKED_OUT'), true);
    assert.equal(isTerminalStatus('CANCELLED'), true);
    assert.equal(isTerminalStatus('NO_SHOW'), true);
    assert.equal(isTerminalStatus('RESERVED'), false);
    assert.equal(isTerminalStatus('CHECKED_IN'), false);
  });
});

describe('Frontend regression guards (no dummy phone, no gateway, no mock state)', () => {
  it('NewReservationModal removes dummy +91 99000 00000 fallback and uses useAvailableRooms (BUG-02 / Policy 4)', () => {
    const src = fs.readFileSync(path.join(SRC_ROOT, 'components', 'modals', 'NewReservationModal.tsx'), 'utf8');
    assert.equal(src.includes('99000 00000'), false);
    assert.equal(src.includes('useAvailableRooms'), true);
    assert.equal(src.includes('useHotel('), false);
    assert.equal(src.includes('instantCheckIn: isInstantCheckIn'), true);
  });

  it('FolioModal decouples Record Payment from Check Out and contains no payment gateway or transactionRef input (BUG-04)', () => {
    const src = fs.readFileSync(path.join(SRC_ROOT, 'components', 'modals', 'FolioModal.tsx'), 'utf8');
    assert.equal(src.includes('handleRecordPayment'), true);
    assert.equal(src.includes('handleCheckOut'), true);
    assert.equal(src.includes('transactionRef'), false);
    assert.equal(src.includes('useHotel('), false);
    assert.equal(/razorpay|stripe|paypal|cashfree|phonepe/i.test(src), false);
  });

  it('AssignRoomModal uses backend useAvailableRooms and roomChangeQuote confirmation (BUG-03 / Policy 2)', () => {
    const src = fs.readFileSync(path.join(SRC_ROOT, 'components', 'operations', 'AssignRoomModal.tsx'), 'utf8');
    assert.equal(src.includes('useAvailableRooms'), true);
    assert.equal(src.includes('confirmPriceChange'), true);
    assert.equal(src.includes('existingReservations'), false);
  });

  it('FastSearchModal queries live backend via useOperationsReservationsPage (BUG-19)', () => {
    const src = fs.readFileSync(path.join(SRC_ROOT, 'components', 'modals', 'FastSearchModal.tsx'), 'utf8');
    assert.equal(src.includes('useOperationsReservationsPage'), true);
    assert.equal(src.includes('useHotel('), false);
  });

  it('PublicBookingPage does not generate fake unpersisted confirmations (BUG-05)', () => {
    const src = fs.readFileSync(path.join(SRC_ROOT, 'pages', 'PublicBookingPage.tsx'), 'utf8');
    assert.equal(src.includes('addReservation'), false);
    assert.equal(src.includes('Online Self-Booking Unavailable'), true);
  });
});
