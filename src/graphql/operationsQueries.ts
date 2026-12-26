const GUEST_CORE_FIELDS = `
  id
  firstName
  lastName
  fullName
  phone
  email
  idType
  idNumber
  vipStatus
  nationality
  dateOfBirth
  city
  state
  purposeOfVisit
  specialRequests
  isBlacklisted
  blacklistReason
`;

const RESERVATION_FULL_FIELDS = `
  id
  reservationCode
  roomId
  roomNumber
  categoryId
  categoryName
  checkInDate
  checkOutDate
  checkInTime
  checkOutTime
  isHourlyBooking
  bookedHours
  actualCheckInTime
  actualCheckOutTime
  eta
  status
  bookingSource
  purposeOfVisit
  adultsCount
  childrenCount
  specialRequests
  reservationNotes
  ratePerNight
  totalRoomCharges
  taxAmount
  grandTotal
  paidAmount
  balanceDue
  isOverstay
  cancellationReason
  cancelledAt
  cancellationFee
  refundAmount
  refundStatus
  cancellationPolicyApplied
  registrationToken
  posOrderToken
  registrationCompletedAt
  isProfileComplete
  mealPlanId
  mealChargesTotal
  isSharedBooking
  otaBookingRef
  otaCommissionPct
  isPrepaidByOta
  guestNameSnapshot
  guest {
    ${GUEST_CORE_FIELDS}
  }
`;

export const GET_OPERATIONS_BOARD = `
  query GetOperationsBoard(
    $dateStr: String!
    $buildingId: Int
    $floorId: Int
    $statusFilter: String
    $search: String
    $limit: Int
    $offset: Int
  ) {
    operationsBoard(
      dateStr: $dateStr
      buildingId: $buildingId
      floorId: $floorId
      statusFilter: $statusFilter
      search: $search
      limit: $limit
      offset: $offset
    ) {
      date
      filteredTotalCount
      summary {
        totalRooms
        availableRooms
        reservedRooms
        occupiedRooms
        oooRooms
        bookedCount
        occupancyPercentage
        cleaningRooms
      }
      buildings {
        id
        name
        code
        buildingType
        displayOrder
        isActive
      }
      rooms {
        id
        roomNumber
        floorId
        buildingId
        categoryName
        effectivePrice
        computedStatus
        roomStatus
        isSharedRoom
        bedCapacity
        activeOccupancyCount
        activeReservation {
          ${RESERVATION_FULL_FIELDS}
        }
        activeReservations {
          ${RESERVATION_FULL_FIELDS}
        }
      }
    }
  }
`;

export const GET_OPERATIONS_KANBAN = `
  query GetOperationsKanban($dateStr: String!) {
    operationsKanban(dateStr: $dateStr) {
      arrivals {
        ${RESERVATION_FULL_FIELDS}
      }
      inHouse {
        ${RESERVATION_FULL_FIELDS}
      }
      departures {
        ${RESERVATION_FULL_FIELDS}
      }
      settled {
        ${RESERVATION_FULL_FIELDS}
      }
    }
  }
`;

export const GET_OPERATIONS_TAPE_CHART = `
  query GetOperationsTapeChart($startDateStr: String!, $daysCount: Int!) {
    operationsTapeChart(startDateStr: $startDateStr, daysCount: $daysCount) {
      startDate
      daysCount
      rooms {
        id
        roomNumber
        floorId
        floorNumber
        floorName
        buildingId
        categoryName
        effectivePrice
        computedStatus
        roomStatus
      }
      reservations {
        id
        reservationCode
        roomId
        roomNumber
        categoryId
        categoryName
        checkInDate
        checkOutDate
        checkInTime
        checkOutTime
        isHourlyBooking
        bookedHours
        actualCheckInTime
        actualCheckOutTime
        eta
        status
        bookingSource
        adultsCount
        childrenCount
        ratePerNight
        totalRoomCharges
        taxAmount
        grandTotal
        paidAmount
        balanceDue
        isOverstay
        guest { id firstName lastName fullName phone isBlacklisted }
      }
    }
  }
`;

export const GET_HOUSEKEEPING_BOARD = `
  query GetHousekeepingBoard($floorId: Int, $statusFilter: String, $dateStr: String) {
    housekeepingBoard(floorId: $floorId, statusFilter: $statusFilter, dateStr: $dateStr) {
      dirtyCount
      cleanCount
      occupiedCount
      oooCount
      tasks {
        id
        roomId
        roomNumber
        taskType
        priority
        status
        notes
        startedAt
        completedAt
        roomStatus
        hasArrivalToday
        arrivalGuestName
      }
    }
  }
`;

export const GET_GUEST_FOLIO = `
  query GetGuestFolio($reservationId: Int!) {
    guestFolio(reservationId: $reservationId) {
      id
      folioNumber
      reservationId
      status
      subtotal
      taxTotal
      grandTotal
      paidAmount
      balanceDue
      refundDue
      discountAmount
      discountReason
      companyName
      companyGstin
      folioType
      lineItems {
        id
        chargeCategory
        description
        unitPrice
        quantity
        taxRate
        taxAmount
        totalAmount
        postedAt
      }
      payments {
        id
        amount
        paymentMethod
        transactionRef
        status
        receiptNumber
        paymentDate
      }
    }
  }
`;

export const LOOKUP_GUEST_BY_PHONE_QUERY = `
  query LookupGuestByPhone($phone: String!) {
    lookupGuestByPhone(phone: $phone) {
      ${GUEST_CORE_FIELDS}
      bookingSource
    }
  }
`;

export const GET_AVAILABLE_ROOMS = `
  query GetAvailableRooms(
    $checkInDate: String!
    $checkOutDate: String!
    $categoryId: Int
    $excludeReservationId: Int
    $isSharedBooking: Boolean
    $checkInTime: String
    $checkOutTime: String
  ) {
    availableRooms(
      checkInDate: $checkInDate
      checkOutDate: $checkOutDate
      categoryId: $categoryId
      excludeReservationId: $excludeReservationId
      isSharedBooking: $isSharedBooking
      checkInTime: $checkInTime
      checkOutTime: $checkOutTime
    ) {
      roomId
      roomNumber
      categoryId
      categoryName
      floorId
      roomStatus
      effectivePrice
      isAvailable
      isReady
      reason
      isSharedRoom
      bedCapacity
      activeOccupancyCount
    }
  }
`;

export const GET_ROOM_CHANGE_QUOTE = `
  query GetRoomChangeQuote($reservationId: Int!, $newRoomId: Int!) {
    roomChangeQuote(reservationId: $reservationId, newRoomId: $newRoomId) {
      reservationId
      targetRoomId
      targetRoomNumber
      currentCategoryId
      currentCategoryName
      targetCategoryId
      targetCategoryName
      categoryChanged
      nights
      currentRate
      newRate
      currentTotal
      newTotal
      difference
      requiresConfirmation
    }
  }
`;

export const GET_RESERVATION_HISTORY = `
  query GetReservationHistory($reservationId: Int!) {
    reservationHistory(reservationId: $reservationId) {
      id
      action
      notes
      oldState
      newState
      performedByUserId
      performedByName
      createdAt
    }
  }
`;

export const CREATE_RESERVATION_MUTATION = `
  mutation CreateReservation($input: CreateReservationInput!) {
    createReservation(input: $input) {
      ${RESERVATION_FULL_FIELDS}
    }
  }
`;

export const CHECK_IN_MUTATION = `
  mutation CheckInGuest(
    $reservationId: Int!
    $roomId: Int
    $blacklistOverrideReason: String
  ) {
    checkInGuest(
      reservationId: $reservationId
      roomId: $roomId
      blacklistOverrideReason: $blacklistOverrideReason
    ) {
      ${RESERVATION_FULL_FIELDS}
    }
  }
`;

export const CHECK_OUT_MUTATION = `
  mutation CheckOutGuest($reservationId: Int!) {
    checkOutGuest(reservationId: $reservationId) {
      ${RESERVATION_FULL_FIELDS}
    }
  }
`;

export const REVERT_CHECK_OUT_MUTATION = `
  mutation RevertCheckOut($reservationId: Int!, $reason: String) {
    revertCheckOut(reservationId: $reservationId, reason: $reason) {
      ${RESERVATION_FULL_FIELDS}
    }
  }
`;

export const SETTLE_FOLIO_PAYMENT_MUTATION = `
  mutation SettleFolioPayment($input: SettlePaymentInput!) {
    settleFolioPayment(input: $input) {
      id
      amount
      paymentMethod
      status
      receiptNumber
      paymentDate
    }
  }
`;

export const UPDATE_HOUSEKEEPING_TASK_MUTATION = `
  mutation UpdateHousekeepingTask($taskId: Int!, $status: String!, $notes: String) {
    updateHousekeepingTask(taskId: $taskId, status: $status, notes: $notes) {
      id
      status
      notes
      completedAt
    }
  }
`;

export const MARK_ROOM_FOR_CLEANING_MUTATION = `
  mutation MarkRoomForCleaning($roomId: Int!, $reason: String) {
    markRoomForCleaning(roomId: $roomId, reason: $reason) {
      id
      roomId
      roomNumber
      taskType
      priority
      status
      notes
    }
  }
`;

export const REASSIGN_ROOM_MUTATION = `
  mutation ReassignRoom(
    $reservationId: Int!
    $newRoomId: Int!
    $confirmPriceChange: Boolean
  ) {
    reassignRoom(
      reservationId: $reservationId
      newRoomId: $newRoomId
      confirmPriceChange: $confirmPriceChange
    ) {
      ${RESERVATION_FULL_FIELDS}
    }
  }
`;

export const CANCEL_RESERVATION_MUTATION = `
  mutation CancelReservation($input: CancelReservationInput!) {
    cancelReservation(input: $input) {
      ${RESERVATION_FULL_FIELDS}
    }
  }
`;

export const MARK_NO_SHOW_MUTATION = `
  mutation MarkNoShow($input: MarkNoShowInput!) {
    markNoShow(input: $input) {
      ${RESERVATION_FULL_FIELDS}
    }
  }
`;

export const GET_OPERATIONS_RESERVATIONS = `
  query GetOperationsReservations(
    $dateStr: String
    $statusFilter: String
    $bookingSource: String
    $unassignedOnly: Boolean
    $limit: Int
  ) {
    operationsReservations(
      dateStr: $dateStr
      statusFilter: $statusFilter
      bookingSource: $bookingSource
      unassignedOnly: $unassignedOnly
      limit: $limit
    ) {
      ${RESERVATION_FULL_FIELDS}
    }
  }
`;

export const GET_CATEGORY_AVAILABILITY = `
  query GetCategoryAvailability(
    $checkInDate: String!
    $checkOutDate: String!
    $checkInTime: String
    $checkOutTime: String
  ) {
    categoryAvailability(
      checkInDate: $checkInDate
      checkOutDate: $checkOutDate
      checkInTime: $checkInTime
      checkOutTime: $checkOutTime
    ) {
      categoryId
      categoryName
      basePrice
      hourlyRate
      totalRooms
      bookedCount
      availableCount
    }
  }
`;

export const GET_OPERATIONS_RESERVATIONS_PAGE = `
  query GetOperationsReservationsPage(
    $dateStr: String
    $statusFilter: String
    $bookingSource: String
    $search: String
    $page: Int
    $pageSize: Int
  ) {
    operationsReservationsPage(
      dateStr: $dateStr
      statusFilter: $statusFilter
      bookingSource: $bookingSource
      search: $search
      page: $page
      pageSize: $pageSize
    ) {
      totalCount
      page
      pageSize
      totalPages
      allCount
      unassignedCount
      arrivingTodayCount
      checkedInCount
      overstayCount
      items {
        ${RESERVATION_FULL_FIELDS}
      }
    }
  }
`;

export const UPDATE_RESERVATION_TAGS_NOTES_MUTATION = `
  mutation UpdateReservationTagsNotes(
    $reservationId: Int!
    $specialRequests: [String!]
    $reservationNotes: String
  ) {
    updateReservationTagsNotes(
      reservationId: $reservationId
      specialRequests: $specialRequests
      reservationNotes: $reservationNotes
    ) {
      id
      specialRequests
      reservationNotes
    }
  }
`;

export const UPDATE_RESERVATION_MUTATION = `
  mutation UpdateReservation($input: UpdateReservationInput!) {
    updateReservation(input: $input) {
      ${RESERVATION_FULL_FIELDS}
    }
  }
`;

export const GET_MAINTENANCE_TICKETS = `
  query GetMaintenanceTickets($status: String, $roomId: Int) {
    maintenanceTickets(status: $status, roomId: $roomId) {
      id
      roomId
      roomNumber
      issueTitle
      description
      severity
      status
      isRoomOoo
      blockedFromDate
      blockedToDate
    }
  }
`;

export const CREATE_MAINTENANCE_TICKET_MUTATION = `
  mutation CreateMaintenanceTicket(
    $roomId: Int!
    $issueTitle: String!
    $description: String
    $severity: String
    $blockedFromDate: String
    $blockedToDate: String
  ) {
    createMaintenanceTicket(
      roomId: $roomId
      issueTitle: $issueTitle
      description: $description
      severity: $severity
      blockedFromDate: $blockedFromDate
      blockedToDate: $blockedToDate
    ) {
      id
      roomId
      roomNumber
      issueTitle
      description
      severity
      status
      isRoomOoo
      blockedFromDate
      blockedToDate
    }
  }
`;

export const RESOLVE_MAINTENANCE_TICKET_MUTATION = `
  mutation ResolveMaintenanceTicket($ticketId: Int!, $resolutionStatus: String) {
    resolveMaintenanceTicket(ticketId: $ticketId, resolutionStatus: $resolutionStatus) {
      id
      roomId
      roomNumber
      status
      isRoomOoo
    }
  }
`;

export const PROMOTE_WAITLIST_RESERVATION_MUTATION = `
  mutation PromoteWaitlistReservation($reservationId: Int!, $roomId: Int) {
    promoteWaitlistReservation(reservationId: $reservationId, roomId: $roomId) {
      ${RESERVATION_FULL_FIELDS}
    }
  }
`;

export const GET_RESERVATION_GUESTS = `
  query GetReservationGuests($reservationId: Int!) {
    reservationGuests(reservationId: $reservationId) {
      id
      reservationId
      fullName
      phone
      idType
      idNumber
      nationality
      isPrimary
    }
  }
`;

export const ADD_RESERVATION_GUEST_MUTATION = `
  mutation AddReservationGuest(
    $reservationId: Int!
    $fullName: String!
    $phone: String
    $idType: String
    $idNumber: String
    $nationality: String
  ) {
    addReservationGuest(
      reservationId: $reservationId
      fullName: $fullName
      phone: $phone
      idType: $idType
      idNumber: $idNumber
      nationality: $nationality
    ) {
      id
      reservationId
      fullName
      phone
      idType
      idNumber
      nationality
      isPrimary
    }
  }
`;

export const REMOVE_RESERVATION_GUEST_MUTATION = `
  mutation RemoveReservationGuest($guestRecordId: Int!) {
    removeReservationGuest(guestRecordId: $guestRecordId)
  }
`;

export const APPLY_FOLIO_DISCOUNT_MUTATION = `
  mutation ApplyFolioDiscount(
    $folioId: Int!
    $discountType: String!
    $value: Float!
    $reason: String!
  ) {
    applyFolioDiscount(
      folioId: $folioId
      discountType: $discountType
      value: $value
      reason: $reason
    ) {
      id
      folioNumber
      reservationId
      status
      subtotal
      taxTotal
      grandTotal
      paidAmount
      balanceDue
      refundDue
      discountAmount
      discountReason
    }
  }
`;

export const RECORD_FOLIO_REFUND_MUTATION = `
  mutation RecordFolioRefund(
    $folioId: Int!
    $amount: Float!
    $paymentMethod: PaymentMethodEnum!
    $reason: String!
  ) {
    recordFolioRefund(
      folioId: $folioId
      amount: $amount
      paymentMethod: $paymentMethod
      reason: $reason
    ) {
      id
      amount
      paymentMethod
      transactionRef
      status
      receiptNumber
      paymentDate
    }
  }
`;

export const UPDATE_FOLIO_COMPANY_BILLING_MUTATION = `
  mutation UpdateFolioCompanyBilling(
    $folioId: Int!
    $folioType: String!
    $companyName: String
    $companyGstin: String
  ) {
    updateFolioCompanyBilling(
      folioId: $folioId
      folioType: $folioType
      companyName: $companyName
      companyGstin: $companyGstin
    ) {
      id
      companyName
      companyGstin
      folioType
    }
  }
`;

export const GET_NIGHT_AUDIT_PREVIEW = `
  query GetNightAuditPreview($auditDate: String!) {
    nightAuditPreview(auditDate: $auditDate) {
      auditDate
      isClosed
      totalRooms
      occupiedRooms
      occupancyPct
      roomRevenue
      posRevenue
      taxRevenue
      adr
      revpar
      openPosCount
      cashCollected
      cardCollected
      upiCollected
      bankTransferCollected
      refundsIssued
      totalPayments
      noShowCandidates {
        id
        reservationCode
        roomNumber
        balanceDue
        paidAmount
        checkInDate
        guest { id fullName }
      }
      overstays {
        id
        reservationCode
        roomNumber
        balanceDue
        checkOutDate
        guest { id fullName }
      }
      pendingFolioBalances {
        id
        reservationCode
        roomNumber
        status
        grandTotal
        paidAmount
        balanceDue
        checkOutDate
        guest { id fullName }
      }
    }
  }
`;

export const GET_NIGHT_AUDIT_HISTORY = `
  query GetNightAuditHistory($limit: Int) {
    nightAuditHistory(limit: $limit) {
      id
      auditDate
      status
      occupiedRooms
      totalRooms
      occupancyPct
      roomRevenue
      posRevenue
      taxRevenue
      paymentsCollected
      paymentBreakdown
      adr
      revpar
      noShowsMarked
      overstaysExtended
      notes
      completedAt
    }
  }
`;

export const RUN_NIGHT_AUDIT_MUTATION = `
  mutation RunNightAudit(
    $auditDate: String!
    $markNoShowIds: [Int!]
    $extendOverstayIds: [Int!]
    $notes: String
    $voidNoShowBalance: Boolean
  ) {
    runNightAudit(
      auditDate: $auditDate
      markNoShowIds: $markNoShowIds
      extendOverstayIds: $extendOverstayIds
      notes: $notes
      voidNoShowBalance: $voidNoShowBalance
    ) {
      id
      auditDate
      status
      occupiedRooms
      totalRooms
      occupancyPct
      roomRevenue
      posRevenue
      taxRevenue
      paymentsCollected
      paymentBreakdown
      adr
      revpar
      noShowsMarked
      overstaysExtended
      notes
      completedAt
    }
  }
`;

const GROUP_BOOKING_FIELDS = `
  id
  groupCode
  groupName
  status
  notes
  leaderName
  leaderPhone
  checkInDate
  checkOutDate
  roomCount
  grandTotal
  paidAmount
  balanceDue
  reservations {
    id
    reservationCode
    roomNumber
    categoryName
    status
    checkInDate
    checkOutDate
    grandTotal
    paidAmount
    balanceDue
    guest { id fullName }
  }
`;

export const GET_GROUP_BOOKINGS = `
  query GetGroupBookings {
    groupBookings {
      ${GROUP_BOOKING_FIELDS}
    }
  }
`;

export const CREATE_GROUP_BOOKING_MUTATION = `
  mutation CreateGroupBooking(
    $groupName: String!
    $leaderFirstName: String!
    $leaderLastName: String
    $leaderPhone: String!
    $checkInDate: String!
    $checkOutDate: String!
    $rooms: [GroupRoomInput!]!
    $advancePayment: Float
    $paymentMethod: PaymentMethodEnum
    $notes: String
    $instantCheckIn: Boolean
  ) {
    createGroupBooking(
      groupName: $groupName
      leaderFirstName: $leaderFirstName
      leaderLastName: $leaderLastName
      leaderPhone: $leaderPhone
      checkInDate: $checkInDate
      checkOutDate: $checkOutDate
      rooms: $rooms
      advancePayment: $advancePayment
      paymentMethod: $paymentMethod
      notes: $notes
      instantCheckIn: $instantCheckIn
    ) {
      ${GROUP_BOOKING_FIELDS}
    }
  }
`;

export const GROUP_BULK_CHECK_IN_MUTATION = `
  mutation GroupBulkCheckIn($groupId: Int!) {
    groupBulkCheckIn(groupId: $groupId) {
      ${GROUP_BOOKING_FIELDS}
    }
  }
`;

export const GROUP_BULK_CHECK_OUT_MUTATION = `
  mutation GroupBulkCheckOut($groupId: Int!) {
    groupBulkCheckOut(groupId: $groupId) {
      ${GROUP_BOOKING_FIELDS}
    }
  }
`;

export const SETTLE_GROUP_PAYMENT_MUTATION = `
  mutation SettleGroupPayment($groupId: Int!, $amount: Float!, $paymentMethod: PaymentMethodEnum) {
    settleGroupPayment(groupId: $groupId, amount: $amount, paymentMethod: $paymentMethod) {
      ${GROUP_BOOKING_FIELDS}
    }
  }
`;

export const CANCEL_GROUP_BOOKING_MUTATION = `
  mutation CancelGroupBooking($groupId: Int!, $reason: String!) {
    cancelGroupBooking(groupId: $groupId, reason: $reason) {
      ${GROUP_BOOKING_FIELDS}
    }
  }
`;

export const CHECK_DUPLICATE_BOOKINGS_QUERY = `
  query CheckDuplicateBookings($phone: String!, $checkInDate: String!, $checkOutDate: String!) {
    checkDuplicateBookings(phone: $phone, checkInDate: $checkInDate, checkOutDate: $checkOutDate) {
      id
      reservationCode
      status
      roomNumber
      categoryName
      checkInDate
      checkOutDate
    }
  }
`;

export const GET_CATEGORY_RATE_OVERRIDES = `
  query GetCategoryRateOverrides($fromDate: String!, $toDate: String!, $categoryId: Int) {
    categoryRateOverrides(fromDate: $fromDate, toDate: $toDate, categoryId: $categoryId) {
      id
      categoryId
      rateDate
      rate
    }
  }
`;

export const UPSERT_CATEGORY_RATE_OVERRIDES_MUTATION = `
  mutation UpsertCategoryRateOverrides(
    $categoryId: Int!
    $fromDate: String!
    $toDate: String!
    $rate: Float!
    $daysOfWeek: [Int!]
  ) {
    upsertCategoryRateOverrides(
      categoryId: $categoryId
      fromDate: $fromDate
      toDate: $toDate
      rate: $rate
      daysOfWeek: $daysOfWeek
    ) {
      id
      categoryId
      rateDate
      rate
    }
  }
`;

export const DELETE_CATEGORY_RATE_OVERRIDES_MUTATION = `
  mutation DeleteCategoryRateOverrides(
    $categoryId: Int!
    $fromDate: String!
    $toDate: String!
    $daysOfWeek: [Int!]
  ) {
    deleteCategoryRateOverrides(
      categoryId: $categoryId
      fromDate: $fromDate
      toDate: $toDate
      daysOfWeek: $daysOfWeek
    )
  }
`;
