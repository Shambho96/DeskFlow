export const GET_LIVE_IN_HOUSE_FOR_POS = `
  query GetLiveInHouseForPos($dateStr: String!) {
    operationsKanban(dateStr: $dateStr) {
      inHouse {
        id
        roomNumber
        checkInDate
        checkOutDate
        specialRequests
        guest {
          fullName
          phone
          vipStatus
        }
      }
    }
  }
`;

export const GET_POS_MENU_QUERY = `
  query GetPosMenu {
    posMenu {
      categories {
        id
        name
        icon
        displayOrder
        isActive
      }
      items {
        id
        categoryId
        categoryName
        name
        description
        price
        taxRate
        itemType
        station
        prepTimeMinutes
        isAvailable
        imageUrl
        displayOrder
      }
    }
  }
`;

export const GET_POS_FLOOR_PLAN_QUERY = `
  query GetPosFloorPlan {
    posFloorPlan {
      floors {
        id
        outletId
        name
        description
        displayOrder
        isActive
      }
      tables {
        id
        outletId
        floorId
        sectionName
        tableNumber
        capacity
        status
        currentOrderId
        currentOrderNumber
        seatedGuests
        timeSeated
        activeTotal
        displayOrder
      }
    }
  }
`;

export const GET_POS_ORDERS_QUERY = `
  query GetPosOrders($includeSettled: Boolean) {
    posOrders(includeSettled: $includeSettled) {
      id
      orderNumber
      channel
      status
      createdAt
      tableId
      tableNumber
      reservationId
      roomNumber
      guestName
      guestPhone
      guestTags
      seatedGuests
      serverName
      subtotal
      taxAmount
      discountAmount
      grandTotal
      paymentStatus
      paymentMethod
      folioId
      settledAt
      guestReceivedAt
      notes
      items {
        id
        orderId
        menuItemId
        itemName
        quantity
        unitPrice
        taxRate
        totalAmount
        specialInstructions
        itemType
        station
        status
        kotNumber
      }
    }
  }
`;

export const GET_POS_ORDER_HISTORY_QUERY = `
  query GetPosOrderHistory(
    $fromDate: String
    $toDate: String
    $channel: String
    $status: String
    $paymentMethod: String
    $search: String
    $limit: Int!
    $offset: Int!
  ) {
    posOrderHistory(
      fromDate: $fromDate
      toDate: $toDate
      channel: $channel
      status: $status
      paymentMethod: $paymentMethod
      search: $search
      limit: $limit
      offset: $offset
    ) {
      totalCount
      hasMore
      summary {
        totalOrders
        totalRevenue
        roomFolioTotal
        directPaidTotal
        unpaidAmount
      }
      orders {
        id
        orderNumber
        channel
        status
        createdAt
        tableId
        tableNumber
        reservationId
        roomNumber
        guestName
        guestPhone
        guestTags
        seatedGuests
        serverName
        subtotal
        taxAmount
        discountAmount
        grandTotal
        paymentStatus
        paymentMethod
        folioId
        settledAt
        guestReceivedAt
        notes
        items {
          id
          orderId
          menuItemId
          itemName
          quantity
          unitPrice
          taxRate
          totalAmount
          specialInstructions
          itemType
          station
          status
          kotNumber
        }
      }
    }
  }
`;

export const GET_POS_KOTS_QUERY = `
  query GetPosKots($includeDispatched: Boolean) {
    posKots(includeDispatched: $includeDispatched) {
      id
      kotNumber
      orderId
      orderNumber
      orderChannel
      station
      status
      createdAt
      tableNumber
      roomNumber
      guestName
      guestTags
      notes
      dispatchedAt
      items {
        id
        orderId
        menuItemId
        itemName
        quantity
        unitPrice
        taxRate
        totalAmount
        specialInstructions
        itemType
        station
        status
        kotNumber
      }
    }
  }
`;

export const FIRE_POS_ORDER_MUTATION = `
  mutation FirePosOrder($input: FirePosOrderInput!) {
    firePosOrder(input: $input) {
      id
      orderNumber
      channel
      status
      createdAt
      tableId
      tableNumber
      reservationId
      roomNumber
      guestName
      guestPhone
      guestTags
      seatedGuests
      serverName
      subtotal
      taxAmount
      discountAmount
      grandTotal
      paymentStatus
      paymentMethod
      folioId
      settledAt
      notes
      items {
        id
        orderId
        menuItemId
        itemName
        quantity
        unitPrice
        taxRate
        totalAmount
        specialInstructions
        itemType
        station
        status
        kotNumber
      }
    }
  }
`;

export const UPDATE_POS_KOT_STATUS_MUTATION = `
  mutation UpdatePosKotStatus($kotId: Int!, $status: String!) {
    updatePosKotStatus(kotId: $kotId, status: $status) {
      id
      status
    }
  }
`;

export const SETTLE_POS_ORDER_MUTATION = `
  mutation SettlePosOrder($input: SettlePosOrderInput!) {
    settlePosOrder(input: $input) {
      id
      orderNumber
      channel
      status
      tableId
      tableNumber
      reservationId
      roomNumber
      guestName
      guestPhone
      subtotal
      taxAmount
      discountAmount
      grandTotal
      paymentStatus
      paymentMethod
      folioId
      settledAt
      createdAt
      items {
        id
        menuItemId
        itemName
        quantity
        unitPrice
        taxRate
        totalAmount
        specialInstructions
        itemType
        station
        status
        kotNumber
      }
    }
  }
`;

export const GET_GUEST_QR_MENU_QUERY = `
  query GuestQrMenu($token: String!) {
    guestQrMenu(token: $token) {
      outletId
      reservationId
      roomNumber
      guestName
      categories {
        id
        name
        icon
        displayOrder
        isActive
      }
      items {
        id
        categoryId
        categoryName
        name
        description
        price
        taxRate
        itemType
        station
        prepTimeMinutes
        isAvailable
        imageUrl
        displayOrder
      }
      activeOrders {
        id
        orderNumber
        status
        createdAt
        subtotal
        taxAmount
        grandTotal
        paymentStatus
        guestReceivedAt
        notes
        items {
          id
          itemName
          quantity
          totalAmount
          itemType
          status
        }
      }
    }
  }
`;

export const PLACE_GUEST_QR_ORDER_MUTATION = `
  mutation PlaceGuestQrOrder($token: String!, $items: [PosOrderLineInput!]!, $notes: String) {
    placeGuestQrOrder(token: $token, items: $items, notes: $notes) {
      id
      orderNumber
      grandTotal
      status
    }
  }
`;

export const CONFIRM_GUEST_QR_ORDER_RECEIVED_MUTATION = `
  mutation ConfirmGuestQrOrderReceived($token: String!, $orderId: Int!) {
    confirmGuestQrOrderReceived(token: $token, orderId: $orderId) {
      id
      guestReceivedAt
    }
  }
`;

export const CREATE_POS_MENU_IMAGE_UPLOAD_URL_MUTATION = `
  mutation CreatePosMenuImageUploadUrl($filename: String!, $contentType: String!, $contentLength: Int) {
    createPosMenuImageUploadUrl(filename: $filename, contentType: $contentType, contentLength: $contentLength) {
      uploadUrl
      publicUrl
      objectKey
    }
  }
`;

export const UPSERT_POS_CATEGORY_MUTATION = `
  mutation UpsertPosCategory($input: PosMenuCategoryInput!) {
    upsertPosCategory(input: $input) {
      id
      name
      icon
      displayOrder
      isActive
    }
  }
`;

export const DELETE_POS_CATEGORY_MUTATION = `
  mutation DeletePosCategory($categoryId: Int!) {
    deletePosCategory(categoryId: $categoryId)
  }
`;

export const UPSERT_POS_MENU_ITEM_MUTATION = `
  mutation UpsertPosMenuItem($input: PosMenuItemInput!) {
    upsertPosMenuItem(input: $input) {
      id
      categoryId
      name
      description
      price
      taxRate
      itemType
      station
      prepTimeMinutes
      isAvailable
      imageUrl
      displayOrder
    }
  }
`;

export const TOGGLE_POS_MENU_ITEM_AVAILABILITY_MUTATION = `
  mutation TogglePosMenuItemAvailability($itemId: Int!, $isAvailable: Boolean!) {
    togglePosMenuItemAvailability(itemId: $itemId, isAvailable: $isAvailable) {
      id
      isAvailable
    }
  }
`;

export const DELETE_POS_MENU_ITEM_MUTATION = `
  mutation DeletePosMenuItem($itemId: Int!) {
    deletePosMenuItem(itemId: $itemId)
  }
`;

export const UPSERT_POS_FLOOR_MUTATION = `
  mutation UpsertPosFloor($input: PosFloorInput!) {
    upsertPosFloor(input: $input) {
      id
      name
      description
      displayOrder
      isActive
    }
  }
`;

export const DELETE_POS_FLOOR_MUTATION = `
  mutation DeletePosFloor($floorId: Int!) {
    deletePosFloor(floorId: $floorId)
  }
`;

export const UPSERT_POS_TABLE_MUTATION = `
  mutation UpsertPosTable($input: PosTableInput!) {
    upsertPosTable(input: $input) {
      id
      floorId
      tableNumber
      capacity
      status
      displayOrder
    }
  }
`;

export const UPDATE_POS_TABLE_STATUS_MUTATION = `
  mutation UpdatePosTableStatus($tableId: Int!, $status: String!, $seatedGuests: Int) {
    updatePosTableStatus(tableId: $tableId, status: $status, seatedGuests: $seatedGuests) {
      id
      status
    }
  }
`;

export const DELETE_POS_TABLE_MUTATION = `
  mutation DeletePosTable($tableId: Int!) {
    deletePosTable(tableId: $tableId)
  }
`;
