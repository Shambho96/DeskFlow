import type { BookingSource } from '../../../types/operations';
import {
  calculateStayFinancialsExact,
  type StayFinancialCalculation,
  type TaxSlabRule,
} from '../../../lib/bookingValidation';

export const normalizeIdType = (val?: string): string => {
  if (!val) return 'Aadhaar';
  const lower = val.toLowerCase();
  if (lower.includes('aadhaar')) return 'Aadhaar';
  if (lower.includes('passport')) return 'Passport';
  if (lower.includes('driving')) return 'Driving License';
  if (lower.includes('voter')) return 'Voter ID';
  if (lower.includes('pan')) return 'PAN';
  return val;
};

export const normalizeBookingSource = (val?: string): BookingSource => {
  if (!val) return 'WALKIN';
  const upper = val.toUpperCase();
  if (
    [
      'WALKIN',
      'DIRECT',
      'WHATSAPP',
      'WEBSITE',
      'BOOKING_COM',
      'MMT',
      'GOIBIBO',
      'AGODA',
      'AIRBNB',
      'OTHER',
    ].includes(upper)
  ) {
    return upper as BookingSource;
  }
  return 'WALKIN';
};

export const generateReservationIdempotencyKey = (): string => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `idemp-res-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
};

export interface FoundGuestProfile {
  name: string;
  phone: string;
  email?: string;
  idType?: string;
  idNumber?: string;
  vipStatus?: string;
  bookingSource?: string;
  specialRequests?: string[];
  dateOfBirth?: string;
  city?: string;
  state?: string;
  purposeOfVisit?: string;
  isBlacklisted?: boolean;
  blacklistReason?: string;
}

export type StayFinancialSummary = StayFinancialCalculation;

export const calculateStayFinancials = (
  checkIn: string,
  checkOut: string,
  nightlyRate: number,
  taxRules?: TaxSlabRule[]
): StayFinancialSummary => calculateStayFinancialsExact(checkIn, checkOut, nightlyRate, taxRules);
