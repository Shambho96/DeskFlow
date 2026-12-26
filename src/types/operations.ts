export type BookingSource =
  | 'WALKIN'
  | 'DIRECT'
  | 'WHATSAPP'
  | 'WEBSITE'
  | 'BOOKING_COM'
  | 'MMT'
  | 'GOIBIBO'
  | 'AGODA'
  | 'AIRBNB'
  | 'OTHER';

export type ReservationStatus =
  | 'RESERVED'
  | 'WAITLISTED'
  | 'CHECKED_IN'
  | 'CHECKED_OUT'
  | 'CANCELLED'
  | 'NO_SHOW';

export type PaymentMethod =
  | 'CASH'
  | 'CREDIT_CARD'
  | 'DEBIT_CARD'
  | 'UPI_QR'
  | 'BANK_TRANSFER';

/** Single source of truth for manually recorded payment methods (matches backend PaymentMethodEnum). */
export const PAYMENT_METHOD_OPTIONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI_QR', label: 'UPI' },
  { value: 'CREDIT_CARD', label: 'Credit Card' },
  { value: 'DEBIT_CARD', label: 'Debit Card' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
];

export const paymentMethodLabel = (m?: string) =>
  PAYMENT_METHOD_OPTIONS.find(o => o.value === m)?.label || m || '';

export const TERMINAL_STATUSES: ReservationStatus[] = ['CHECKED_OUT', 'CANCELLED', 'NO_SHOW'];
export const isTerminalStatus = (s?: string) => TERMINAL_STATUSES.includes(s as ReservationStatus);

export interface GuestRecord {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  email?: string;
  idType?: string;
  idNumber?: string;
  vipStatus?: string;
  nationality?: string;
  bookingSource?: BookingSource;
  specialRequests?: string[];
  dateOfBirth?: string;
  city?: string;
  state?: string;
  purposeOfVisit?: string;
  isBlacklisted?: boolean;
  blacklistReason?: string;
}

export interface ReservationRecord {
  id: number;
  reservationCode: string;
  roomId?: number;
  roomNumber?: string;
  categoryId: number;
  categoryName: string;
  checkInDate: string;
  checkOutDate: string;
  checkInTime?: string;
  checkOutTime?: string;
  isHourlyBooking?: boolean;
  bookedHours?: number;
  actualCheckInTime?: string;
  actualCheckOutTime?: string;
  eta?: string;
  status: ReservationStatus;
  bookingSource: BookingSource;
  purposeOfVisit?: string;
  adultsCount: number;
  childrenCount: number;
  specialRequests?: string[];
  reservationNotes?: string;
  ratePerNight: number;
  totalRoomCharges: number;
  taxAmount: number;
  grandTotal: number;
  paidAmount: number;
  balanceDue: number;
  guest: GuestRecord;
  isOverstay?: boolean;
  cancellationReason?: string;
  cancelledAt?: string;
  cancellationFee?: number;
  refundAmount?: number;
  refundStatus?: string;
  cancellationPolicyApplied?: string;
  registrationToken?: string;
  posOrderToken?: string;
  registrationCompletedAt?: string;
  isProfileComplete?: boolean;
  mealPlanId?: number;
  mealChargesTotal?: number;
  isSharedBooking?: boolean;
  otaBookingRef?: string;
  otaCommissionPct?: number;
  isPrepaidByOta?: boolean;
  guestNameSnapshot?: string;
}

export interface OperationsBoardRoom {
  id: number;
  roomNumber: string;
  floorId: number;
  floorNumber?: number | null;
  floorName?: string | null;
  buildingId?: number;
  categoryName: string;
  effectivePrice: number;
  computedStatus: 'AVAILABLE' | 'RESERVED' | 'OCCUPIED' | 'OOO';
  roomStatus?: 'AVAILABLE' | 'OCCUPIED' | 'CLEANING' | 'MAINTENANCE';
  activeReservation?: ReservationRecord;
  activeReservations?: ReservationRecord[];
  isSharedRoom?: boolean;
  bedCapacity?: number;
  activeOccupancyCount?: number;
}

export interface OccupancySummary {
  totalRooms: number;
  availableRooms: number;
  reservedRooms: number;
  occupiedRooms: number;
  oooRooms: number;
  bookedCount: number;
  occupancyPercentage: number;
  cleaningRooms?: number;
}

export interface OperationsBoardPayload {
  date: string;
  summary: OccupancySummary;
  buildings: Array<{
    id: number;
    name: string;
    code?: string;
    buildingType: string;
    displayOrder: number;
    isActive: boolean;
  }>;
  rooms: OperationsBoardRoom[];
  filteredTotalCount?: number;
}

export interface OperationsKanbanPayload {
  arrivals: ReservationRecord[];
  inHouse: ReservationRecord[];
  departures: ReservationRecord[];
  settled: ReservationRecord[];
}

export interface OperationsTapeChartPayload {
  startDate: string;
  daysCount: number;
  rooms: OperationsBoardRoom[];
  reservations: ReservationRecord[];
}

export interface HousekeepingTaskRecord {
  id: number;
  roomId: number;
  roomNumber: string;
  taskType: string;
  priority: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'INSPECTED';
  notes?: string;
  startedAt?: string;
  completedAt?: string;
  roomStatus?: string | null;
  hasArrivalToday?: boolean;
  arrivalGuestName?: string | null;
}

export interface HousekeepingBoardPayload {
  dirtyCount: number;
  cleanCount: number;
  occupiedCount: number;
  oooCount: number;
  tasks: HousekeepingTaskRecord[];
}

export interface FolioLineItemRecord {
  id: number;
  chargeCategory: string;
  description: string;
  unitPrice: number;
  quantity: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  postedAt: string;
}

export interface FolioPaymentRecord {
  id: number;
  amount: number;
  paymentMethod: string;
  transactionRef?: string;
  status: string;
  receiptNumber?: string;
  paymentDate: string;
  transactionType?: string;
  depositStatus?: string;
}

export interface GuestFolioRecord {
  id: number;
  folioNumber: string;
  reservationId: number;
  status: 'OPEN' | 'SETTLED' | 'VOID';
  subtotal: number;
  taxTotal: number;
  grandTotal: number;
  paidAmount: number;
  balanceDue: number;
  refundDue: number;
  discountAmount?: number;
  discountReason?: string;
  companyName?: string;
  companyGstin?: string;
  folioType?: string;
  lineItems: FolioLineItemRecord[];
  payments: FolioPaymentRecord[];
}

export interface CreateReservationInput {
  categoryId: number;
  checkInDate: string;
  checkOutDate: string;
  checkInTime?: string;
  checkOutTime?: string;
  roomId?: number;
  guestFirstName: string;
  guestLastName: string;
  guestPhone: string;
  guestEmail?: string;
  idType?: string;
  idNumber?: string;
  specialRequests?: string[];
  reservationNotes?: string;
  bookingSource?: BookingSource;
  adultsCount?: number;
  childrenCount?: number;
  ratePerNight?: number;
  advancePayment?: number;
  paymentMethod?: PaymentMethod;
  transactionRef?: string;
  eta?: string;
  idempotencyKey?: string;
  purposeOfVisit?: string;
  dateOfBirth?: string;
  city?: string;
  state?: string;
  instantCheckIn?: boolean;
  blacklistOverrideReason?: string;
  mealPlanId?: number;
  isSharedBooking?: boolean;
  isWaitlisted?: boolean;
  otaBookingRef?: string;
  otaCommissionPct?: number;
  isPrepaidByOta?: boolean;
}

export interface SettlePaymentInput {
  folioId: number;
  amount: number;
  paymentMethod: PaymentMethod;
  idempotencyKey?: string;
}

export interface CancelReservationInput {
  reservationId: number;
  reason: string;
  retainedAmount?: number;
}

export interface MarkNoShowInput {
  reservationId: number;
  reason?: string;
  retainedAmount?: number;
}

export interface AvailableRoom {
  roomId: number;
  roomNumber: string;
  categoryId?: number | null;
  categoryName: string;
  floorId: number;
  roomStatus: string;
  effectivePrice: number;
  isAvailable: boolean;
  isReady: boolean;
  reason: string;
  isSharedRoom?: boolean;
  bedCapacity?: number;
  activeOccupancyCount?: number;
}

export interface RoomChangeQuote {
  reservationId: number;
  targetRoomId: number;
  targetRoomNumber: string;
  currentCategoryId: number;
  currentCategoryName: string;
  targetCategoryId: number;
  targetCategoryName: string;
  categoryChanged: boolean;
  nights: number;
  currentRate: number;
  newRate: number;
  currentTotal: number;
  newTotal: number;
  difference: number;
  requiresConfirmation: boolean;
}

export interface ReservationAuditEntry {
  id: number;
  action: string;
  notes?: string;
  oldState?: Record<string, unknown> | null;
  newState?: Record<string, unknown> | null;
  performedByName?: string;
  createdAt: string;
}

export interface CategoryAvailability {
  categoryId: number;
  categoryName: string;
  basePrice: number;
  hourlyRate?: number;
  totalRooms: number;
  bookedCount: number;
  availableCount: number;
}

export interface ReservationsPagePayload {
  items: ReservationRecord[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  allCount: number;
  unassignedCount: number;
  arrivingTodayCount: number;
  checkedInCount: number;
  overstayCount: number;
}

export interface UpdateReservationInput {
  reservationId: number;
  categoryId?: number;
  roomId?: number;
  clearRoom?: boolean;
  checkInDate?: string;
  checkOutDate?: string;
  checkInTime?: string;
  checkOutTime?: string;
  guestFirstName?: string;
  guestLastName?: string;
  guestPhone?: string;
  guestEmail?: string;
  idType?: string;
  idNumber?: string;
  dateOfBirth?: string;
  city?: string;
  state?: string;
  purposeOfVisit?: string;
  bookingSource?: BookingSource;
  adultsCount?: number;
  childrenCount?: number;
  isSharedBooking?: boolean;
  eta?: string;
  ratePerNight?: number;
  specialRequests?: string[];
  reservationNotes?: string;
  confirmPriceChange?: boolean;
  blacklistOverrideReason?: string;
}

export interface MaintenanceTicketRecord {
  id: number;
  roomId: number;
  roomNumber: string;
  issueTitle: string;
  description?: string;
  severity: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  blockedFromDate?: string;
  blockedToDate?: string;
  resolvedAt?: string;
}

export interface ReservationGuestRecord {
  id: number;
  reservationId: number;
  guestId?: number;
  fullName: string;
  phone?: string;
  idType?: string;
  idNumber?: string;
  nationality?: string;
  isPrimary: boolean;
  notes?: string;
}

export interface NightAuditRecord {
  id: number;
  auditDate: string;
  status: string;
  occupiedRooms: number;
  totalRooms: number;
  occupancyPct: number;
  roomRevenue: number;
  posRevenue?: number;
  taxRevenue?: number;
  paymentsCollected?: number;
  paymentBreakdown?: Record<string, number> | null;
  adr: number;
  revpar: number;
  noShowsMarked: number;
  overstaysExtended: number;
  notes?: string;
  completedAt?: string;
}

export interface NightAuditPreview {
  auditDate: string;
  isClosed: boolean;
  totalRooms: number;
  occupiedRooms: number;
  occupancyPct: number;
  roomRevenue: number;
  posRevenue?: number;
  taxRevenue?: number;
  adr: number;
  revpar: number;
  openPosCount: number;
  cashCollected?: number;
  cardCollected?: number;
  upiCollected?: number;
  bankTransferCollected?: number;
  refundsIssued?: number;
  totalPayments?: number;
  noShowCandidates: Array<{
    id: number;
    reservationCode: string;
    roomNumber?: string;
    balanceDue: number;
    paidAmount?: number;
    checkInDate?: string;
    guest: { id: number; fullName: string };
  }>;
  overstays: Array<{
    id: number;
    reservationCode: string;
    roomNumber?: string;
    balanceDue: number;
    checkOutDate?: string;
    guest: { id: number; fullName: string };
  }>;
  pendingFolioBalances?: Array<{
    id: number;
    reservationCode: string;
    roomNumber?: string;
    status: string;
    grandTotal: number;
    paidAmount: number;
    balanceDue: number;
    checkOutDate?: string;
    guest: { id: number; fullName: string };
  }>;
}
