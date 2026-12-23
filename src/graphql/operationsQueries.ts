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
