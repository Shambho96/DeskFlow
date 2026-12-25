import { useCallback, useMemo } from 'react';
import useSWR, { mutate as globalMutate } from 'swr';
import { graphqlRequest } from '../lib/graphql';
import { getTodayIsoDate } from '../lib/bookingValidation';
import { useUser } from './useUser';
import type {
  OperationsBoardPayload,
  OperationsKanbanPayload,
  OperationsTapeChartPayload,
  HousekeepingBoardPayload,
  GuestFolioRecord,
  CreateReservationInput,
  UpdateReservationInput,
  SettlePaymentInput,
  CancelReservationInput,
  MarkNoShowInput,
  ReservationRecord,
  ReservationsPagePayload,
  GuestRecord,
  CategoryAvailability,
  AvailableRoom,
  RoomChangeQuote,
  ReservationAuditEntry,
  MaintenanceTicketRecord,
  ReservationGuestRecord,
  NightAuditPreview,
  NightAuditRecord,
} from '../types/operations';

import {
  GET_OPERATIONS_BOARD,
  GET_OPERATIONS_KANBAN,
  GET_OPERATIONS_TAPE_CHART,
  GET_HOUSEKEEPING_BOARD,
  GET_GUEST_FOLIO,
  LOOKUP_GUEST_BY_PHONE_QUERY,
  GET_AVAILABLE_ROOMS,
  GET_ROOM_CHANGE_QUOTE,
  GET_RESERVATION_HISTORY,
  CREATE_RESERVATION_MUTATION,
  CHECK_IN_MUTATION,
  CHECK_OUT_MUTATION,
  REVERT_CHECK_OUT_MUTATION,
  SETTLE_FOLIO_PAYMENT_MUTATION,
  UPDATE_HOUSEKEEPING_TASK_MUTATION,
  MARK_ROOM_FOR_CLEANING_MUTATION,
  REASSIGN_ROOM_MUTATION,
  CANCEL_RESERVATION_MUTATION,
  MARK_NO_SHOW_MUTATION,
  GET_OPERATIONS_RESERVATIONS_PAGE,
  GET_CATEGORY_AVAILABILITY,
  UPDATE_RESERVATION_TAGS_NOTES_MUTATION,
  UPDATE_RESERVATION_MUTATION,
  GET_MAINTENANCE_TICKETS,
  CREATE_MAINTENANCE_TICKET_MUTATION,
  RESOLVE_MAINTENANCE_TICKET_MUTATION,
  PROMOTE_WAITLIST_RESERVATION_MUTATION,
  GET_RESERVATION_GUESTS,
  ADD_RESERVATION_GUEST_MUTATION,
  REMOVE_RESERVATION_GUEST_MUTATION,
  APPLY_FOLIO_DISCOUNT_MUTATION,
  RECORD_FOLIO_REFUND_MUTATION,
  UPDATE_FOLIO_COMPANY_BILLING_MUTATION,
  GET_NIGHT_AUDIT_PREVIEW,
  GET_NIGHT_AUDIT_HISTORY,
  RUN_NIGHT_AUDIT_MUTATION,
  GET_GROUP_BOOKINGS,
  CREATE_GROUP_BOOKING_MUTATION,
  GROUP_BULK_CHECK_IN_MUTATION,
  GROUP_BULK_CHECK_OUT_MUTATION,
  SETTLE_GROUP_PAYMENT_MUTATION,
  CANCEL_GROUP_BOOKING_MUTATION,
  CHECK_DUPLICATE_BOOKINGS_QUERY,
  GET_CATEGORY_RATE_OVERRIDES,
  UPSERT_CATEGORY_RATE_OVERRIDES_MUTATION,
  DELETE_CATEGORY_RATE_OVERRIDES_MUTATION,
} from '../graphql/operationsQueries';

export {
  GET_OPERATIONS_BOARD,
  GET_OPERATIONS_KANBAN,
  GET_OPERATIONS_TAPE_CHART,
  GET_HOUSEKEEPING_BOARD,
  GET_GUEST_FOLIO,
  LOOKUP_GUEST_BY_PHONE_QUERY,
  GET_AVAILABLE_ROOMS,
  GET_ROOM_CHANGE_QUOTE,
  GET_RESERVATION_HISTORY,
  CREATE_RESERVATION_MUTATION,
  CHECK_IN_MUTATION,
  CHECK_OUT_MUTATION,
  REVERT_CHECK_OUT_MUTATION,
  SETTLE_FOLIO_PAYMENT_MUTATION,
  UPDATE_HOUSEKEEPING_TASK_MUTATION,
  MARK_ROOM_FOR_CLEANING_MUTATION,
  REASSIGN_ROOM_MUTATION,
  CANCEL_RESERVATION_MUTATION,
  MARK_NO_SHOW_MUTATION,
};

export type OperationsActiveTab =
  | 'tapechart'
  | 'rooms'
  | 'reservations'
  | 'kanban'
  | 'housekeeping'
  | 'all';

const CORE_OPS_KEYS = new Set([
  'operationsBoard',
  'operationsKanban',
  'operationsTapeChart',
  'housekeepingBoard',
  'operationsReservations',
  'operationsReservationsPage',
  'categoryAvailability',
  'availableRooms',
  'pos_in_house_guests',
  'dashboard-analytics',
  'report-execution',
]);

const CRM_SYNC_KEYS = new Set(['crm_guests', 'crm_guest_stats', 'crm_guest_stays']);

export const useOperations = (
  dateStr: string,
  buildingIdFilter?: string,
  floorIdFilter?: string,
  enabled: boolean = true,
  tapeStartDate?: string,
  tapeDaysCount?: number,
  activeTab: OperationsActiveTab = 'all',
  housekeepingStatusFilter: string = 'ALL',
  boardStatusFilter?: string,
  boardSearch?: string,
  boardLimit?: number
) => {
  const { user } = useUser();

  const parsedBuildingId = useMemo(() => {
    if (!buildingIdFilter || buildingIdFilter === 'ALL') return undefined;
    const num = Number(buildingIdFilter);
    return isNaN(num) ? undefined : num;
  }, [buildingIdFilter]);

  const parsedFloorId = useMemo(() => {
    if (!floorIdFilter || floorIdFilter === 'ALL') return undefined;
    const num = Number(floorIdFilter);
    return isNaN(num) ? undefined : num;
  }, [floorIdFilter]);

  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : null;
  const shouldFetch = Boolean(outletId && enabled);

  const fetchBoard = shouldFetch && (activeTab === 'all' || activeTab === 'rooms');
  const fetchKanban = shouldFetch && (activeTab === 'all' || activeTab === 'kanban');
  const fetchTape = shouldFetch && (activeTab === 'all' || activeTab === 'tapechart');
  const fetchHousekeeping = shouldFetch && (activeTab === 'all' || activeTab === 'housekeeping');

  const cleanBoardSearch = boardSearch?.trim() || undefined;
  const boardKey = fetchBoard
    ? [
        'operationsBoard',
        outletId,
        dateStr,
        parsedBuildingId,
        parsedFloorId,
        boardStatusFilter || 'ALL',
        cleanBoardSearch || '',
        boardLimit ?? 'ALL',
      ]
    : null;
  const {
    data: boardData,
    error: boardError,
    isLoading: isBoardLoading,
  } = useSWR<{ operationsBoard: OperationsBoardPayload }>(
    boardKey,
    () =>
      graphqlRequest(GET_OPERATIONS_BOARD, {
        dateStr,
        buildingId: parsedBuildingId,
        floorId: parsedFloorId,
        statusFilter: boardStatusFilter && boardStatusFilter !== 'ALL' ? boardStatusFilter : undefined,
        search: cleanBoardSearch,
        limit: boardLimit,
        offset: 0,
      }),
    { revalidateOnFocus: false, dedupingInterval: 10000, keepPreviousData: true }
  );

  const kanbanKey = fetchKanban ? ['operationsKanban', outletId, dateStr] : null;
  const {
    data: kanbanData,
    error: kanbanError,
    isLoading: isKanbanLoading,
  } = useSWR<{ operationsKanban: OperationsKanbanPayload }>(
    kanbanKey,
    () => graphqlRequest(GET_OPERATIONS_KANBAN, { dateStr }),
    { revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  const effectiveTapeStart = tapeStartDate || dateStr;
  const effectiveTapeDays = Math.max(1, Math.min(60, tapeDaysCount ?? 7));

  const tapeKey = fetchTape
    ? ['operationsTapeChart', outletId, effectiveTapeStart, effectiveTapeDays]
    : null;
  const {
    data: tapeData,
    error: tapeError,
    isLoading: isTapeLoading,
  } = useSWR<{ operationsTapeChart: OperationsTapeChartPayload }>(
    tapeKey,
    () =>
      graphqlRequest(GET_OPERATIONS_TAPE_CHART, {
        startDateStr: effectiveTapeStart,
        daysCount: effectiveTapeDays,
      }),
    { revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  const hkKey = fetchHousekeeping
    ? ['housekeepingBoard', outletId, parsedFloorId, housekeepingStatusFilter || 'ALL', dateStr]
    : null;
  const {
    data: housekeepingData,
    error: housekeepingError,
    isLoading: isHousekeepingLoading,
    mutate: mutateHousekeeping,
  } = useSWR<{ housekeepingBoard: HousekeepingBoardPayload }>(
    hkKey,
    () =>
      graphqlRequest(GET_HOUSEKEEPING_BOARD, {
        floorId: parsedFloorId,
        statusFilter: housekeepingStatusFilter || 'ALL',
        dateStr,
      }),
    { revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  /**
   * Single-pass SWR cache invalidation:
   * - Mounted/active keys immediately revalidate (only 1 active PMS tab, zero storm!).
   * - Inactive/unmounted tabs & pages clear their dedupe markers with ZERO background HTTP calls,
   *   guaranteeing fresh data the instant the user navigates to them.
   * - Works identically whether invoked from OperationsPage, FolioModal, or NewReservationModal.
   */
  const refreshAll = useCallback(
    async (opts: { includeCampus?: boolean; includeCrm?: boolean } = {}) => {
      const { includeCampus = true, includeCrm = true } = opts;
      await globalMutate(key => {
        if (!Array.isArray(key)) return false;
        const prefix = String(key[0]);
        if (CORE_OPS_KEYS.has(prefix)) return true;
        if (includeCampus && prefix === 'hotel-campus-data') return true;
        if (includeCrm && CRM_SYNC_KEYS.has(prefix)) return true;
        return false;
      });
    },
    []
  );

  const createReservation = async (input: CreateReservationInput): Promise<ReservationRecord> => {
    const idempotencyKey =
      input.idempotencyKey || (typeof crypto !== 'undefined' ? crypto.randomUUID() : `idemp-${Date.now()}`);
    const res = await graphqlRequest<{ createReservation: ReservationRecord }>(
      CREATE_RESERVATION_MUTATION,
      { input: { ...input, idempotencyKey } }
    );
    await refreshAll({ includeCampus: Boolean(input.instantCheckIn), includeCrm: true });
    return res.createReservation;
  };

  const checkInGuest = async (
    reservationId: number,
    roomId?: number,
    blacklistOverrideReason?: string
  ): Promise<ReservationRecord> => {
    const res = await graphqlRequest<{ checkInGuest: ReservationRecord }>(CHECK_IN_MUTATION, {
      reservationId,
      roomId,
      blacklistOverrideReason: blacklistOverrideReason || undefined,
    });
    await refreshAll();
    return res.checkInGuest;
  };

  const checkOutGuest = async (reservationId: number): Promise<ReservationRecord> => {
    const res = await graphqlRequest<{ checkOutGuest: ReservationRecord }>(CHECK_OUT_MUTATION, {
      reservationId,
    });
    await refreshAll();
    return res.checkOutGuest;
  };

  const revertCheckOut = async (reservationId: number, reason?: string): Promise<ReservationRecord> => {
    const res = await graphqlRequest<{ revertCheckOut: ReservationRecord }>(REVERT_CHECK_OUT_MUTATION, {
      reservationId,
      reason: reason || undefined,
    });
    await refreshAll();
    return res.revertCheckOut;
  };

  const settleFolioPayment = async (input: SettlePaymentInput) => {
    const idempotencyKey =
      input.idempotencyKey || (typeof crypto !== 'undefined' ? crypto.randomUUID() : `pay-${Date.now()}`);
    // Manual payment recording ONLY: strictly folioId, amount, paymentMethod, idempotencyKey
    const res = await graphqlRequest(SETTLE_FOLIO_PAYMENT_MUTATION, {
      input: {
        folioId: input.folioId,
        amount: input.amount,
        paymentMethod: input.paymentMethod,
        idempotencyKey,
      },
    });
    await refreshAll({ includeCampus: false, includeCrm: true });
    return res.settleFolioPayment;
  };

  const updateHousekeepingTask = async (taskId: number, status: string, notes?: string) => {
    // Optimistically update the Housekeeping UI immediately so Start Cleaning / Mark Cleaned feels instant
    const nextStatus = status.toUpperCase() as 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'INSPECTED';
    if (housekeepingData?.housekeepingBoard) {
      const prevBoard = housekeepingData.housekeepingBoard;
      const targetTask = prevBoard.tasks.find(t => t.id === taskId);
      const wasActive = targetTask && (targetTask.status === 'PENDING' || targetTask.status === 'IN_PROGRESS');
      const nowDone = nextStatus === 'COMPLETED' || nextStatus === 'INSPECTED';
      const activeFilter = (housekeepingStatusFilter || 'ALL').toUpperCase();
      const updatedTasks = prevBoard.tasks
        .map(t => (t.id === taskId ? { ...t, status: nextStatus, notes: notes ?? t.notes } : t))
        .filter(t => activeFilter === 'ALL' || t.status === activeFilter);
      void mutateHousekeeping(
        {
          housekeepingBoard: {
            ...prevBoard,
            dirtyCount: wasActive && nowDone ? Math.max(0, prevBoard.dirtyCount - 1) : prevBoard.dirtyCount,
            cleanCount: wasActive && nowDone ? prevBoard.cleanCount + 1 : prevBoard.cleanCount,
            tasks: updatedTasks,
          },
        },
        { revalidate: false }
      );
    }

    try {
      const res = await graphqlRequest(UPDATE_HOUSEKEEPING_TASK_MUTATION, { taskId, status, notes });
      const roomReleased = nextStatus === 'COMPLETED' || nextStatus === 'INSPECTED';
      // Single-pass background invalidation: revalidates active Housekeeping tab (+ campus only when room status changed)
      void globalMutate(key => {
        if (!Array.isArray(key)) return false;
        const prefix = String(key[0]);
        if (prefix === 'housekeepingBoard') return true;
        if (roomReleased) {
          return (
            prefix === 'operationsBoard' ||
            prefix === 'operationsTapeChart' ||
            prefix === 'availableRooms' ||
            prefix === 'hotel-campus-data' ||
            prefix === 'dashboard-analytics'
          );
        }
        return false;
      });
      return res.updateHousekeepingTask;
    } catch (err) {
      // Roll back optimistic state on error
      void mutateHousekeeping();
      throw err;
    }
  };

  const markRoomForCleaning = async (roomId: number, reason?: string) => {
    const res = await graphqlRequest(MARK_ROOM_FOR_CLEANING_MUTATION, {
      roomId,
      reason: reason || undefined,
    });
    await refreshAll({ includeCampus: true, includeCrm: false });
    return res.markRoomForCleaning;
  };

  const reassignRoom = async (
    reservationId: number,
    newRoomId: number,
    confirmPriceChange: boolean = false
  ): Promise<ReservationRecord> => {
    const res = await graphqlRequest<{ reassignRoom: ReservationRecord }>(REASSIGN_ROOM_MUTATION, {
      reservationId,
      newRoomId,
      confirmPriceChange,
    });
    await refreshAll();
    return res.reassignRoom;
  };

  const cancelReservation = async (input: CancelReservationInput): Promise<ReservationRecord> => {
    const res = await graphqlRequest<{ cancelReservation: ReservationRecord }>(
      CANCEL_RESERVATION_MUTATION,
      { input }
    );
    await refreshAll();
    return res.cancelReservation;
  };

  const markNoShow = async (input: MarkNoShowInput): Promise<ReservationRecord> => {
    const res = await graphqlRequest<{ markNoShow: ReservationRecord }>(MARK_NO_SHOW_MUTATION, {
      input,
    });
    await refreshAll();
    return res.markNoShow;
  };

  const updateReservationTagsNotes = async (
    reservationId: number,
    specialRequests?: string[],
    reservationNotes?: string
  ) => {
    const res = await graphqlRequest(UPDATE_RESERVATION_TAGS_NOTES_MUTATION, {
      reservationId,
      specialRequests,
      reservationNotes,
    });
    await refreshAll({ includeCampus: false, includeCrm: false });
    return res.updateReservationTagsNotes;
  };

  const updateReservation = async (input: UpdateReservationInput): Promise<ReservationRecord> => {
    const res = await graphqlRequest<{ updateReservation: ReservationRecord }>(
      UPDATE_RESERVATION_MUTATION,
      { input }
    );
    await refreshAll();
    return res.updateReservation;
  };

  const fetchGuestFolio = useCallback(async (reservationId: number): Promise<GuestFolioRecord | null> => {
    const res = await graphqlRequest<{ guestFolio: GuestFolioRecord | null }>(GET_GUEST_FOLIO, {
      reservationId,
    });
    return res.guestFolio;
  }, []);

  const fetchRoomChangeQuote = useCallback(
    async (reservationId: number, newRoomId: number): Promise<RoomChangeQuote> => {
      const res = await graphqlRequest<{ roomChangeQuote: RoomChangeQuote }>(GET_ROOM_CHANGE_QUOTE, {
        reservationId,
        newRoomId,
      });
      return res.roomChangeQuote;
    },
    []
  );

  const fetchReservationHistory = useCallback(
    async (reservationId: number): Promise<ReservationAuditEntry[]> => {
      const res = await graphqlRequest<{ reservationHistory: ReservationAuditEntry[] }>(
        GET_RESERVATION_HISTORY,
        { reservationId }
      );
      return res.reservationHistory ?? [];
    },
    []
  );

  const lookupGuestByPhone = async (phone: string): Promise<GuestRecord | null> => {
    try {
      const res = await graphqlRequest<{ lookupGuestByPhone: GuestRecord | null }>(
        LOOKUP_GUEST_BY_PHONE_QUERY,
        { phone }
      );
      return res.lookupGuestByPhone;
    } catch (err) {
      console.warn('Failed to lookup guest by phone:', err);
      return null;
    }
  };

  return {
    board: boardData?.operationsBoard,
    kanban: kanbanData?.operationsKanban,
    tapeChart: tapeData?.operationsTapeChart,
    housekeeping: housekeepingData?.housekeepingBoard,

    isLoading: isBoardLoading || isKanbanLoading || isTapeLoading || isHousekeepingLoading,
    isBoardLoading,
    isKanbanLoading,
    isTapeLoading,
    isHousekeepingLoading,

    error: boardError || kanbanError || tapeError || housekeepingError,

    createReservation,
    checkInGuest,
    checkOutGuest,
    revertCheckOut,
    settleFolioPayment,
    updateHousekeepingTask,
    markRoomForCleaning,
    reassignRoom,
    cancelReservation,
    markNoShow,
    updateReservationTagsNotes,
    updateReservation,
    fetchGuestFolio,
    fetchRoomChangeQuote,
    fetchReservationHistory,
    lookupGuestByPhone,
    refreshAll,
  };
};

export const useCategoryAvailability = (
  checkInDate: string,
  checkOutDate: string,
  enabled: boolean = true,
  checkInTime?: string,
  checkOutTime?: string
) => {
  const { user } = useUser();
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : null;
  const key =
    outletId && enabled && checkInDate && checkOutDate && checkOutDate >= checkInDate
      ? ['categoryAvailability', outletId, checkInDate, checkOutDate, checkInTime ?? '', checkOutTime ?? '']
      : null;

  const { data, isLoading, mutate } = useSWR<{ categoryAvailability: CategoryAvailability[] }>(
    key,
    () =>
      graphqlRequest(GET_CATEGORY_AVAILABILITY, {
        checkInDate,
        checkOutDate,
        checkInTime: checkInTime ?? null,
        checkOutTime: checkOutTime ?? null,
      }),
    { revalidateOnFocus: false, dedupingInterval: 5000 }
  );

  return {
    availability: data?.categoryAvailability ?? [],
    isLoading,
    refreshAvailability: mutate,
  };
};

export const useAvailableRooms = (
  checkInDate: string,
  checkOutDate: string,
  categoryId?: number,
  excludeReservationId?: number,
  enabled: boolean = true,
  isSharedBooking: boolean = false,
  checkInTime?: string,
  checkOutTime?: string
) => {
  const { user } = useUser();
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : null;
  const key =
    outletId && enabled && checkInDate && checkOutDate && checkOutDate >= checkInDate
      ? [
          'availableRooms',
          outletId,
          checkInDate,
          checkOutDate,
          categoryId ?? 'ALL',
          excludeReservationId ?? 'NONE',
          isSharedBooking ? 'SHARED' : 'PRIVATE',
          checkInTime ?? '',
          checkOutTime ?? '',
        ]
      : null;

  const { data, error, isLoading, mutate } = useSWR<{ availableRooms: AvailableRoom[] }>(
    key,
    () =>
      graphqlRequest(GET_AVAILABLE_ROOMS, {
        checkInDate,
        checkOutDate,
        categoryId: categoryId ?? null,
        excludeReservationId: excludeReservationId ?? null,
        isSharedBooking,
        checkInTime: checkInTime ?? null,
        checkOutTime: checkOutTime ?? null,
      }),
    { revalidateOnFocus: false, dedupingInterval: 3000 }
  );

  return {
    rooms: data?.availableRooms ?? [],
    error,
    isLoading,
    refreshAvailableRooms: mutate,
  };
};

export const useOperationsReservationsPage = ({
  enabled = true,
  dateStr,
  statusFilter = 'ALL',
  bookingSource = 'ALL',
  search = '',
  page = 1,
  pageSize = 10,
}: {
  enabled?: boolean;
  dateStr?: string;
  statusFilter?: string;
  bookingSource?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}) => {
  const { user } = useUser();
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : null;
  const cleanSearch = search.trim();
  const key =
    outletId && enabled
      ? [
          'operationsReservationsPage',
          outletId,
          dateStr || 'ALL',
          statusFilter,
          bookingSource,
          cleanSearch,
          page,
          pageSize,
        ]
      : null;

  const { data, error, isLoading, mutate } = useSWR<{
    operationsReservationsPage: ReservationsPagePayload;
  }>(
    key,
    () =>
      graphqlRequest(GET_OPERATIONS_RESERVATIONS_PAGE, {
        dateStr: dateStr || null,
        statusFilter,
        bookingSource,
        search: cleanSearch || null,
        page,
        pageSize,
      }),
    { revalidateOnFocus: false, dedupingInterval: 5000, keepPreviousData: true }
  );

  const payload = data?.operationsReservationsPage;

  const fetchAllMatchingReservations = useCallback(async (): Promise<ReservationRecord[]> => {
    const res = await graphqlRequest<{
      operationsReservationsPage: ReservationsPagePayload;
    }>(GET_OPERATIONS_RESERVATIONS_PAGE, {
      dateStr: dateStr || null,
      statusFilter,
      bookingSource,
      search: cleanSearch || null,
      page: 1,
      pageSize: Math.max(payload?.totalCount ?? 0, 1000),
    });
    return res.operationsReservationsPage?.items ?? [];
  }, [dateStr, statusFilter, bookingSource, cleanSearch, payload?.totalCount]);

  return {
    reservations: payload?.items ?? [],
    totalCount: payload?.totalCount ?? 0,
    page: payload?.page ?? page,
    pageSize: payload?.pageSize ?? pageSize,
    totalPages: payload?.totalPages ?? 1,
    stats: {
      total: payload?.allCount ?? 0,
      unassigned: payload?.unassignedCount ?? 0,
      arrivingToday: payload?.arrivingTodayCount ?? 0,
      checkedIn: payload?.checkedInCount ?? 0,
      overstay: payload?.overstayCount ?? 0,
    },
    error,
    isLoading,
    refreshReservations: mutate,
    fetchAllMatchingReservations,
  };
};

export const useMaintenanceTickets = (statusFilter?: string, enabled = true) => {
  const { user } = useUser();
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : null;
  const key = outletId && enabled ? ['maintenanceTickets', outletId, statusFilter || 'ALL'] : null;

  const { data, error, isLoading, mutate } = useSWR<{
    maintenanceTickets: MaintenanceTicketRecord[];
  }>(
    key,
    () =>
      graphqlRequest(GET_MAINTENANCE_TICKETS, {
        status: statusFilter && statusFilter !== 'ALL' ? statusFilter : null,
      }),
    { revalidateOnFocus: false, dedupingInterval: 4000 }
  );

  const createTicket = useCallback(
    async (vars: {
      roomId: number;
      issueTitle: string;
      description?: string;
      severity?: string;
      blockedFromDate?: string;
      blockedToDate?: string;
    }) => {
      const res = await graphqlRequest<{ createMaintenanceTicket: MaintenanceTicketRecord }>(
        CREATE_MAINTENANCE_TICKET_MUTATION,
        vars
      );
      await mutate();
      await globalMutate((k) => Array.isArray(k) && CORE_OPS_KEYS.has(String(k[0])));
      return res.createMaintenanceTicket;
    },
    [mutate]
  );

  const resolveTicket = useCallback(
    async (ticketId: number, resolutionStatus = 'RESOLVED') => {
      const res = await graphqlRequest<{ resolveMaintenanceTicket: MaintenanceTicketRecord }>(
        RESOLVE_MAINTENANCE_TICKET_MUTATION,
        { ticketId, resolutionStatus }
      );
      await mutate();
      await globalMutate((k) => Array.isArray(k) && CORE_OPS_KEYS.has(String(k[0])));
      return res.resolveMaintenanceTicket;
    },
    [mutate]
  );

  return {
    tickets: data?.maintenanceTickets ?? [],
    error,
    isLoading,
    refreshTickets: mutate,
    createTicket,
    resolveTicket,
  };
};

export const promoteWaitlistReservation = async (reservationId: number, roomId?: number) => {
  const res = await graphqlRequest<{ promoteWaitlistReservation: ReservationRecord }>(
    PROMOTE_WAITLIST_RESERVATION_MUTATION,
    { reservationId, roomId: roomId ?? null }
  );
  await globalMutate((k) => Array.isArray(k) && CORE_OPS_KEYS.has(String(k[0])));
  return res.promoteWaitlistReservation;
};

export const useReservationGuests = (reservationId: number | null, enabled = true) => {
  const { data, error, isLoading, mutate } = useSWR<{
    reservationGuests: ReservationGuestRecord[];
  }>(
    reservationId && enabled ? ['reservationGuests', reservationId] : null,
    () => graphqlRequest(GET_RESERVATION_GUESTS, { reservationId }),
    { revalidateOnFocus: false }
  );

  const addGuest = useCallback(
    async (vars: {
      fullName: string;
      phone?: string;
      idType?: string;
      idNumber?: string;
      nationality?: string;
      notes?: string;
    }) => {
      if (!reservationId) return null;
      const res = await graphqlRequest<{ addReservationGuest: ReservationGuestRecord }>(
        ADD_RESERVATION_GUEST_MUTATION,
        { reservationId, ...vars }
      );
      await mutate();
      return res.addReservationGuest;
    },
    [reservationId, mutate]
  );

  const removeGuest = useCallback(
    async (guestRecordId: number) => {
      await graphqlRequest(REMOVE_RESERVATION_GUEST_MUTATION, { guestRecordId });
      await mutate();
    },
    [mutate]
  );

  return {
    guests: data?.reservationGuests ?? [],
    error,
    isLoading,
    addGuest,
    removeGuest,
    refreshGuests: mutate,
  };
};

export const applyFolioDiscount = async (vars: {
  folioId: number;
  discountType: 'AMOUNT' | 'PERCENT';
  value: number;
  reason: string;
}) => {
  const res = await graphqlRequest<{ applyFolioDiscount: GuestFolioRecord }>(
    APPLY_FOLIO_DISCOUNT_MUTATION,
    vars
  );
  await globalMutate((k) => Array.isArray(k) && CORE_OPS_KEYS.has(String(k[0])));
  return res.applyFolioDiscount;
};

export const recordFolioRefund = async (vars: {
  folioId: number;
  amount: number;
  paymentMethod: string;
  reason: string;
  transactionRef?: string;
}) => {
  const res = await graphqlRequest(RECORD_FOLIO_REFUND_MUTATION, vars);
  await globalMutate((k) => Array.isArray(k) && CORE_OPS_KEYS.has(String(k[0])));
  return res;
};

export const updateFolioCompanyBilling = async (vars: {
  folioId: number;
  folioType: string;
  companyName?: string;
  companyGstin?: string;
}) => {
  const res = await graphqlRequest(UPDATE_FOLIO_COMPANY_BILLING_MUTATION, vars);
  await globalMutate((k) => Array.isArray(k) && CORE_OPS_KEYS.has(String(k[0])));
  return res;
};

export const useNightAudit = (auditDate?: string, enabled = true, historyEnabled = true) => {
  const { user } = useUser();
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : null;
  const effectiveDate = auditDate || getTodayIsoDate();

  const {
    data: previewData,
    error: previewError,
    isLoading: isPreviewLoading,
    mutate: refreshPreview,
  } = useSWR<{ nightAuditPreview: NightAuditPreview }>(
    outletId && enabled ? ['nightAuditPreview', outletId, effectiveDate] : null,
    () => graphqlRequest(GET_NIGHT_AUDIT_PREVIEW, { auditDate: effectiveDate }),
    { revalidateOnFocus: false }
  );

  const {
    data: historyData,
    isLoading: isHistoryLoading,
    mutate: refreshHistory,
  } = useSWR<{ nightAuditHistory: NightAuditRecord[] }>(
    outletId && enabled && historyEnabled ? ['nightAuditHistory', outletId] : null,
    () => graphqlRequest(GET_NIGHT_AUDIT_HISTORY, { limit: 30 }),
    { revalidateOnFocus: false }
  );

  const runNightAudit = useCallback(
    async (vars: {
      auditDate?: string;
      markNoShowIds?: number[];
      extendOverstayIds?: number[];
      notes?: string;
      voidNoShowBalance?: boolean;
    }) => {
      const res = await graphqlRequest<{ runNightAudit: NightAuditRecord }>(
        RUN_NIGHT_AUDIT_MUTATION,
        {
          auditDate: vars.auditDate || effectiveDate,
          markNoShowIds: vars.markNoShowIds || null,
          extendOverstayIds: vars.extendOverstayIds || null,
          notes: vars.notes || null,
          voidNoShowBalance: Boolean(vars.voidNoShowBalance),
        }
      );
      await Promise.all([refreshPreview(), refreshHistory()]);
      await globalMutate((k) => Array.isArray(k) && CORE_OPS_KEYS.has(String(k[0])));
      return res.runNightAudit;
    },
    [effectiveDate, refreshPreview, refreshHistory]
  );

  return {
    preview: previewData?.nightAuditPreview,
    history: historyData?.nightAuditHistory ?? [],
    previewError,
    isPreviewLoading,
    isHistoryLoading,
    refreshPreview,
    refreshHistory,
    runNightAudit,
  };
};

export interface GroupBookingItem {
  id: number;
  groupCode: string;
  groupName: string;
  status: string;
  notes?: string;
  leaderName?: string;
  leaderPhone?: string;
  checkInDate?: string;
  checkOutDate?: string;
  roomCount: number;
  grandTotal: number;
  paidAmount: number;
  balanceDue: number;
  reservations?: Array<{
    id: number;
    reservationCode: string;
    roomNumber?: string;
    categoryName: string;
    status: string;
    checkInDate?: string;
    checkOutDate?: string;
    grandTotal: number;
    paidAmount: number;
    balanceDue: number;
    guest?: { id: number; fullName: string };
  }>;
}

export const useGroupBookings = (enabled = true) => {
  const { user } = useUser();
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : null;

  const { data, isLoading, mutate } = useSWR<{ groupBookings: GroupBookingItem[] }>(
    outletId && enabled ? ['groupBookings', outletId] : null,
    () => graphqlRequest(GET_GROUP_BOOKINGS),
    { revalidateOnFocus: false }
  );

  const createGroupBooking = useCallback(
    async (vars: {
      groupName: string;
      leaderFirstName: string;
      leaderLastName?: string;
      leaderPhone: string;
      checkInDate: string;
      checkOutDate: string;
      rooms: Array<{
        categoryId: number;
        roomId?: number;
        adultsCount?: number;
        childrenCount?: number;
        ratePerNight?: number;
        guestFirstName?: string;
        guestLastName?: string;
      }>;
      advancePayment?: number;
      paymentMethod?: string;
      notes?: string;
      instantCheckIn?: boolean;
    }) => {
      const res = await graphqlRequest<{ createGroupBooking: GroupBookingItem }>(
        CREATE_GROUP_BOOKING_MUTATION,
        vars
      );
      await mutate();
      await globalMutate((k) => Array.isArray(k) && CORE_OPS_KEYS.has(String(k[0])));
      return res.createGroupBooking;
    },
    [mutate]
  );

  const groupBulkCheckIn = useCallback(
    async (groupId: number) => {
      const res = await graphqlRequest<{ groupBulkCheckIn: GroupBookingItem }>(
        GROUP_BULK_CHECK_IN_MUTATION,
        { groupId }
      );
      await mutate();
      await globalMutate((k) => Array.isArray(k) && CORE_OPS_KEYS.has(String(k[0])));
      return res.groupBulkCheckIn;
    },
    [mutate]
  );

  const groupBulkCheckOut = useCallback(
    async (groupId: number) => {
      const res = await graphqlRequest<{ groupBulkCheckOut: GroupBookingItem }>(
        GROUP_BULK_CHECK_OUT_MUTATION,
        { groupId }
      );
      await mutate();
      await globalMutate((k) => Array.isArray(k) && CORE_OPS_KEYS.has(String(k[0])));
      return res.groupBulkCheckOut;
    },
    [mutate]
  );

  const settleGroupPayment = useCallback(
    async (vars: { groupId: number; amount: number; paymentMethod?: string }) => {
      const res = await graphqlRequest<{ settleGroupPayment: GroupBookingItem }>(
        SETTLE_GROUP_PAYMENT_MUTATION,
        vars
      );
      await mutate();
      await globalMutate((k) => Array.isArray(k) && CORE_OPS_KEYS.has(String(k[0])));
      return res.settleGroupPayment;
    },
    [mutate]
  );

  const cancelGroupBooking = useCallback(
    async (groupId: number, reason: string) => {
      const res = await graphqlRequest<{ cancelGroupBooking: GroupBookingItem }>(
        CANCEL_GROUP_BOOKING_MUTATION,
        { groupId, reason }
      );
      await mutate();
      await globalMutate((k) => Array.isArray(k) && CORE_OPS_KEYS.has(String(k[0])));
      return res.cancelGroupBooking;
    },
    [mutate]
  );

  return {
    groups: data?.groupBookings ?? [],
    isLoading,
    refreshGroups: mutate,
    createGroupBooking,
    groupBulkCheckIn,
    groupBulkCheckOut,
    settleGroupPayment,
    cancelGroupBooking,
  };
};

export interface CategoryRateOverrideItem {
  id: number;
  categoryId: number;
  rateDate: string;
  rate: number;
}

export const useCategoryRateOverrides = (fromDate: string, toDate: string, categoryId?: number, enabled = true) => {
  const { user } = useUser();
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : null;

  const { data, isLoading, mutate } = useSWR<{ categoryRateOverrides: CategoryRateOverrideItem[] }>(
    outletId && enabled && fromDate && toDate && toDate >= fromDate
      ? ['categoryRateOverrides', outletId, fromDate, toDate, categoryId ?? 'ALL']
      : null,
    () => graphqlRequest(GET_CATEGORY_RATE_OVERRIDES, { fromDate, toDate, categoryId: categoryId ?? null }),
    { revalidateOnFocus: false }
  );

  const upsertRateOverrides = useCallback(
    async (vars: {
      categoryId: number;
      fromDate: string;
      toDate: string;
      rate: number;
      daysOfWeek?: number[];
    }) => {
      const res = await graphqlRequest<{ upsertCategoryRateOverrides: CategoryRateOverrideItem[] }>(
        UPSERT_CATEGORY_RATE_OVERRIDES_MUTATION,
        {
          categoryId: vars.categoryId,
          fromDate: vars.fromDate,
          toDate: vars.toDate,
          rate: vars.rate,
          daysOfWeek: vars.daysOfWeek && vars.daysOfWeek.length > 0 ? vars.daysOfWeek : null,
        }
      );
      await mutate();
      await globalMutate((k) => Array.isArray(k) && String(k[0]) === 'categoryRateOverrides');
      return res.upsertCategoryRateOverrides;
    },
    [mutate]
  );

  const deleteRateOverrides = useCallback(
    async (vars: {
      categoryId: number;
      fromDate: string;
      toDate: string;
      daysOfWeek?: number[];
    }) => {
      const res = await graphqlRequest<{ deleteCategoryRateOverrides: number }>(
        DELETE_CATEGORY_RATE_OVERRIDES_MUTATION,
        {
          categoryId: vars.categoryId,
          fromDate: vars.fromDate,
          toDate: vars.toDate,
          daysOfWeek: vars.daysOfWeek && vars.daysOfWeek.length > 0 ? vars.daysOfWeek : null,
        }
      );
      await mutate();
      await globalMutate((k) => Array.isArray(k) && String(k[0]) === 'categoryRateOverrides');
      return res.deleteCategoryRateOverrides;
    },
    [mutate]
  );

  return {
    overrides: data?.categoryRateOverrides ?? [],
    isLoading,
    upsertRateOverrides,
    deleteRateOverrides,
    refreshOverrides: mutate,
  };
};

export const checkDuplicateBookings = async (phone: string, checkInDate: string, checkOutDate: string) => {
  const res = await graphqlRequest<{
    checkDuplicateBookings: Array<{
      id: number;
      reservationCode: string;
      status: string;
      roomNumber?: string;
      categoryName: string;
      checkInDate: string;
      checkOutDate: string;
    }>;
  }>(CHECK_DUPLICATE_BOOKINGS_QUERY, { phone, checkInDate, checkOutDate });
  return res.checkDuplicateBookings ?? [];
};
