import { useCallback, useMemo } from 'react';
import useSWR, { mutate as globalMutate } from 'swr';
import { graphqlRequest } from '../lib/graphql';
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
  ReservationRecord,
  ReservationsPagePayload,
  GuestRecord,
  CategoryAvailability,
} from '../types/operations';

import {
  GET_OPERATIONS_BOARD,
  GET_OPERATIONS_KANBAN,
  GET_OPERATIONS_TAPE_CHART,
  GET_HOUSEKEEPING_BOARD,
  GET_GUEST_FOLIO,
  LOOKUP_GUEST_BY_PHONE_QUERY,
  CREATE_RESERVATION_MUTATION,
  CHECK_IN_MUTATION,
  CHECK_OUT_MUTATION,
  SETTLE_FOLIO_PAYMENT_MUTATION,
  UPDATE_HOUSEKEEPING_TASK_MUTATION,
  REASSIGN_ROOM_MUTATION,
  GET_OPERATIONS_RESERVATIONS_PAGE,
  GET_CATEGORY_AVAILABILITY,
  UPDATE_RESERVATION_TAGS_NOTES_MUTATION,
  UPDATE_RESERVATION_MUTATION,
} from '../graphql/operationsQueries';

export {
  GET_OPERATIONS_BOARD,
  GET_OPERATIONS_KANBAN,
  GET_OPERATIONS_TAPE_CHART,
  GET_HOUSEKEEPING_BOARD,
  GET_GUEST_FOLIO,
  LOOKUP_GUEST_BY_PHONE_QUERY,
  CREATE_RESERVATION_MUTATION,
  CHECK_IN_MUTATION,
  CHECK_OUT_MUTATION,
  SETTLE_FOLIO_PAYMENT_MUTATION,
  UPDATE_HOUSEKEEPING_TASK_MUTATION,
  REASSIGN_ROOM_MUTATION
};

// ==============================================================================
// HOOK IMPLEMENTATION
// ==============================================================================

export const useOperations = (
  dateStr: string,
  buildingIdFilter?: string,
  floorIdFilter?: string,
  enabled: boolean = true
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

  // 1. Operations Room Board SWR
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : null;
  const shouldFetch = Boolean(outletId && enabled);
  const boardKey = shouldFetch ? ['operationsBoard', outletId, dateStr, parsedBuildingId, parsedFloorId] : null;
  const {
    data: boardData,
    error: boardError,
    isLoading: isBoardLoading,
    mutate: mutateBoard
  } = useSWR<{ operationsBoard: OperationsBoardPayload }>(
    boardKey,
    () => graphqlRequest(GET_OPERATIONS_BOARD, {
      dateStr,
      buildingId: parsedBuildingId,
      floorId: parsedFloorId
    }),
    { revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  // 2. Operations Kanban SWR
  const kanbanKey = shouldFetch ? ['operationsKanban', outletId, dateStr] : null;
  const {
    data: kanbanData,
    error: kanbanError,
    isLoading: isKanbanLoading,
    mutate: mutateKanban
  } = useSWR<{ operationsKanban: OperationsKanbanPayload }>(
    kanbanKey,
    () => graphqlRequest(GET_OPERATIONS_KANBAN, { dateStr }),
    { revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  // 3. Operations Tape Chart SWR
  const tapeKey = shouldFetch ? ['operationsTapeChart', outletId, dateStr] : null;
  const {
    data: tapeData,
    error: tapeError,
    isLoading: isTapeLoading,
    mutate: mutateTape
  } = useSWR<{ operationsTapeChart: OperationsTapeChartPayload }>(
    tapeKey,
    () => graphqlRequest(GET_OPERATIONS_TAPE_CHART, { startDateStr: dateStr, daysCount: 7 }),
    { revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  // 4. Housekeeping Board SWR
  const hkKey = shouldFetch ? ['housekeepingBoard', outletId, parsedFloorId] : null;
  const {
    data: housekeepingData,
    error: housekeepingError,
    isLoading: isHousekeepingLoading,
    mutate: mutateHousekeeping
  } = useSWR<{ housekeepingBoard: HousekeepingBoardPayload }>(
    hkKey,
    () => graphqlRequest(GET_HOUSEKEEPING_BOARD, { floorId: parsedFloorId }),
    { revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  // Global refresh
  const refreshAll = async () => {
    await Promise.all([
      mutateBoard(),
      mutateKanban(),
      mutateTape(),
      mutateHousekeeping(),
      globalMutate(key => Array.isArray(key) && key[0] === 'crm_guests'),
      globalMutate(key => Array.isArray(key) && key[0] === 'operationsReservationsPage'),
      globalMutate(key => Array.isArray(key) && key[0] === 'crm_guest_stats')
    ]);
  };

  // ----------------------------------------------------------------------------
  // MUTATIONS
  // ----------------------------------------------------------------------------

  const createReservation = async (input: CreateReservationInput): Promise<ReservationRecord> => {
    // Generate UUID idempotency key if not passed
    const idempotencyKey = input.idempotencyKey || (typeof crypto !== 'undefined' ? crypto.randomUUID() : `idemp-${Date.now()}`);
    const res = await graphqlRequest<{ createReservation: ReservationRecord }>(
      CREATE_RESERVATION_MUTATION,
      { input: { ...input, idempotencyKey } }
    );
    await Promise.all([
      refreshAll(),
      globalMutate(key => Array.isArray(key) && key[0] === 'operationsReservations'),
      globalMutate(key => Array.isArray(key) && key[0] === 'categoryAvailability'),
      globalMutate(key => Array.isArray(key) && key[0] === 'crm_guests'),
      globalMutate(key => Array.isArray(key) && key[0] === 'crm_guest_stats')
    ]);
    return res.createReservation;
  };

  const checkInGuest = async (reservationId: number, roomId?: number) => {
    const res = await graphqlRequest(CHECK_IN_MUTATION, { reservationId, roomId });
    await Promise.all([
      refreshAll(),
      globalMutate(key => Array.isArray(key) && key[0] === 'operationsReservations'),
    ]);
    return res.checkInGuest;
  };

  const checkOutGuest = async (reservationId: number) => {
    const res = await graphqlRequest(CHECK_OUT_MUTATION, { reservationId });
    await refreshAll();
    return res.checkOutGuest;
  };

  const settleFolioPayment = async (input: SettlePaymentInput) => {
    const idempotencyKey = input.idempotencyKey || (typeof crypto !== 'undefined' ? crypto.randomUUID() : `pay-${Date.now()}`);
    const res = await graphqlRequest(
      SETTLE_FOLIO_PAYMENT_MUTATION,
      { input: { ...input, idempotencyKey } }
    );
    await refreshAll();
    return res.settleFolioPayment;
  };

  const updateHousekeepingTask = async (taskId: number, status: string, notes?: string) => {
    const res = await graphqlRequest(
      UPDATE_HOUSEKEEPING_TASK_MUTATION,
      { taskId, status, notes }
    );
    await refreshAll();
    return res.updateHousekeepingTask;
  };

  const reassignRoom = async (reservationId: number, newRoomId: number) => {
    const res = await graphqlRequest(
      REASSIGN_ROOM_MUTATION,
      { reservationId, newRoomId }
    );
    await Promise.all([
      refreshAll(),
      globalMutate(key => Array.isArray(key) && key[0] === 'operationsReservations'),
    ]);
    return res.reassignRoom;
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
    await Promise.all([
      refreshAll(),
      globalMutate(key => Array.isArray(key) && key[0] === 'operationsReservations'),
    ]);
    return res.updateReservationTagsNotes;
  };

  const updateReservation = async (input: UpdateReservationInput) => {
    const res = await graphqlRequest(UPDATE_RESERVATION_MUTATION, { input });
    await Promise.all([
      refreshAll(),
      globalMutate(key => Array.isArray(key) && key[0] === 'operationsReservationsPage'),
      globalMutate(key => Array.isArray(key) && key[0] === 'categoryAvailability'),
    ]);
    return res.updateReservation;
  };

  const fetchGuestFolio = useCallback(async (reservationId: number): Promise<GuestFolioRecord | null> => {
    const res = await graphqlRequest<{ guestFolio: GuestFolioRecord | null }>(
      GET_GUEST_FOLIO,
      { reservationId }
    );
    return res.guestFolio;
  }, []);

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
    // Data
    board: boardData?.operationsBoard,
    kanban: kanbanData?.operationsKanban,
    tapeChart: tapeData?.operationsTapeChart,
    housekeeping: housekeepingData?.housekeepingBoard,

    // Loading states
    isLoading: isBoardLoading || isKanbanLoading,
    isBoardLoading,
    isKanbanLoading,
    isTapeLoading,
    isHousekeepingLoading,

    // Errors
    error: boardError || kanbanError || tapeError || housekeepingError,

    // Actions
    createReservation,
    checkInGuest,
    checkOutGuest,
    settleFolioPayment,
    updateHousekeepingTask,
    reassignRoom,
    updateReservationTagsNotes,
    updateReservation,
    fetchGuestFolio,
    lookupGuestByPhone,
    refreshAll
  };
};

export const useCategoryAvailability = (
  checkInDate: string,
  checkOutDate: string,
  enabled: boolean = true
) => {
  const { user } = useUser();
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : null;
  const key =
    outletId && enabled && checkInDate && checkOutDate && checkOutDate > checkInDate
      ? ['categoryAvailability', outletId, checkInDate, checkOutDate]
      : null;

  const { data, isLoading, mutate } = useSWR<{ categoryAvailability: CategoryAvailability[] }>(
    key,
    () => graphqlRequest(GET_CATEGORY_AVAILABILITY, { checkInDate, checkOutDate }),
    { revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  return {
    availability: data?.categoryAvailability ?? [],
    isLoading,
    refreshAvailability: mutate,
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
    },
    error,
    isLoading,
    refreshReservations: mutate,
  };
};
