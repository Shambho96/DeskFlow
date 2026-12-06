import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  BedDouble,
  ClipboardList,
  Kanban,
  Calendar,
  Sparkles,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { useOperations, useOperationsReservationsPage } from '../hooks/useOperations';
import { useRooms } from '../hooks/useRooms';
import { useModal } from '../context/ModalContext';
import { addDaysToIsoDate, getTodayIsoDate, parseLocalIsoDate } from '../lib/bookingValidation';

const diffSignedDays = (fromIso: string, toIso: string): number => {
  const s = parseLocalIsoDate(fromIso);
  const e = parseLocalIsoDate(toIso);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 0;
  return Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
};
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/Tabs';
import { Button } from '../components/ui/Button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../components/ui/Dialog';
import {
  OperationsHeader,
  RoomReservationBoard,
  FrontDeskKanban,
  TapeChart,
  HousekeepingHub,
  ReservationListTab,
  AssignRoomModal
} from '../components/operations';
import {
  OperationsFilterBar,
  OperationsDateFilterBar,
  type BoardRoomStatusFilter,
} from '../components/operations/OperationsHeader';
import type { HousekeepingStatusFilter } from '../components/operations/HousekeepingHub';
import type { ReservationStatusFilter } from '../components/operations/ReservationListTab';
import type { OperationsBoardRoom, ReservationRecord } from '../types/operations';

export const OperationsPage: React.FC = () => {
  // Current active operational date (defaults to today)
  const [selectedDate, setSelectedDate] = useState(() => getTodayIsoDate());
  const [tapeFromDate, setTapeFromDate] = useState(() => getTodayIsoDate());
  const [tapeToDate, setTapeToDate] = useState(() => addDaysToIsoDate(getTodayIsoDate(), 6));

  const tapeDaysCount = useMemo(() => {
    const diff = diffSignedDays(tapeFromDate, tapeToDate);
    return Math.max(1, Math.min(60, diff + 1));
  }, [tapeFromDate, tapeToDate]);

  const handleGlobalDateChange = (nextDate: string) => {
    setSelectedDate(nextDate);
    const currentSpan = Math.max(0, tapeDaysCount - 1);
    setTapeFromDate(nextDate);
    setTapeToDate(addDaysToIsoDate(nextDate, currentSpan));
    if (activeMainTab === 'reservations') {
      if (showAllReservationDates) setShowAllReservationDates(false);
      setResPage(1);
    }
  };

  const handleTapeRangeChange = (nextFrom: string, nextTo: string) => {
    if (!nextFrom) return;
    let safeTo = nextTo || nextFrom;
    const diff = diffSignedDays(nextFrom, safeTo);
    if (diff < 0) {
      safeTo = nextFrom;
    } else if (diff > 59) {
      safeTo = addDaysToIsoDate(nextFrom, 59);
    }
    setTapeFromDate(nextFrom);
    setTapeToDate(safeTo);
  };

  const [activeMainTab, setActiveMainTab] = useState<'tapechart' | 'rooms' | 'reservations' | 'kanban' | 'housekeeping'>('tapechart');
  const [housekeepingStatusFilter, setHousekeepingStatusFilter] = useState<HousekeepingStatusFilter>('ALL');
  const [pendingActionConfirm, setPendingActionConfirm] = useState<{
    type: 'CHECK_IN' | 'CHECK_OUT' | 'REVERT_CHECK_OUT' | 'MARK_CLEANING';
    reservationId?: number;
    roomId?: number;
    guestName?: string;
    roomNumber?: string;
    reservationCode?: string;
    balanceDue?: number;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [showAllReservationDates, setShowAllReservationDates] = useState(false);
  const [resPage, setResPage] = useState(1);
  const [resPageSize, setResPageSize] = useState(10);
  const [resStatusFilter, setResStatusFilter] = useState<ReservationStatusFilter>('ALL');
  const [resSourceFilter, setResSourceFilter] = useState('ALL');
  const [resSearch, setResSearch] = useState('');
  const [debouncedResSearch, setDebouncedResSearch] = useState('');

  useEffect(() => {
    if (resSearch === debouncedResSearch) return;
    const timer = setTimeout(() => {
      setDebouncedResSearch(resSearch);
      setResPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [resSearch, debouncedResSearch]);
  const [assignModalState, setAssignModalState] = useState<{
    isOpen: boolean;
    mode: 'ASSIGN' | 'CHECK_IN';
    reservation: ReservationRecord | null;
  }>({
    isOpen: false,
    mode: 'ASSIGN',
    reservation: null,
  });
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>('ALL');
  const [selectedFloorId, setSelectedFloorId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [cardSize, setCardSize] = useState<'compact' | 'mini'>('compact');
  const [boardStatusFilter, setBoardStatusFilter] = useState<BoardRoomStatusFilter>('ALL');
  const [isOpsExpanded, setIsOpsExpanded] = useState(false);
  const operationsContainerRef = useRef<HTMLDivElement>(null);

  // Notification state
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'warning' } | null>(null);
  const notificationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (notificationTimerRef.current) clearTimeout(notificationTimerRef.current);
    };
  }, []);

  const showNotification = (message: string, type: 'success' | 'warning' = 'success') => {
    if (notificationTimerRef.current) clearTimeout(notificationTimerRef.current);
    setNotification({ message, type });
    notificationTimerRef.current = setTimeout(() => setNotification(null), 3500);
  };

  // Modals
  const { openNewReservation, openEditReservation, openFolio, isNewReservationOpen, isFolioOpen } = useModal();

  // Hotel rooms & buildings metadata (shares SWR cache with HotelProvider)
  const { buildings, floors } = useRooms();

  const visibleFloorsForBuilding = useMemo(() => {
    if (selectedBuildingId === 'ALL') return floors;
    const bId = Number(selectedBuildingId);
    return floors.filter(f => f.buildingId === bId);
  }, [floors, selectedBuildingId]);

  const handleBuildingFilterChange = (bId: string) => {
    setSelectedBuildingId(bId);
    if (bId !== 'ALL' && selectedFloorId !== 'ALL') {
      const numB = Number(bId);
      const stillValid = floors.some(f => String(f.id) === selectedFloorId && f.buildingId === numB);
      if (!stillValid) setSelectedFloorId('ALL');
    }
  };

  // Backend Operations GraphQL Hook — lazy-fetches ONLY the currently active PMS tab!
  const {
    board,
    kanban,
    tapeChart,
    housekeeping,
    isBoardLoading,
    isKanbanLoading,
    isTapeLoading,
    isHousekeepingLoading,
    checkInGuest,
    checkOutGuest,
    revertCheckOut,
    reassignRoom,
    cancelReservation,
    markNoShow,
    fetchRoomChangeQuote,
    fetchReservationHistory,
    updateHousekeepingTask,
    markRoomForCleaning
  } = useOperations(
    selectedDate,
    selectedBuildingId,
    selectedFloorId,
    true,
    tapeFromDate,
    tapeDaysCount,
    activeMainTab,
    housekeepingStatusFilter
  );

  const {
    reservations: allReservations,
    totalCount: resTotalCount,
    page: resCurrentPage,
    pageSize: resCurrentPageSize,
    totalPages: resTotalPages,
    stats: resStats,
    error: reservationsError,
    isLoading: isReservationsLoading,
  } = useOperationsReservationsPage({
    enabled: activeMainTab === 'reservations',
    dateStr: showAllReservationDates ? undefined : selectedDate,
    statusFilter: resStatusFilter,
    bookingSource: resSourceFilter,
    search: debouncedResSearch,
    page: resPage,
    pageSize: resPageSize,
  });

  const pendingAllotmentCount = activeMainTab === 'reservations'
    ? resStats.unassigned
    : kanban
      ? kanban.arrivals.filter(r => !r.roomId && r.status === 'RESERVED').length
      : (tapeChart?.reservations || []).filter(
          r => !r.roomId && r.status === 'RESERVED' && r.checkInDate === selectedDate
        ).length;

  // Fullscreen & Expanded Mode handling
  useEffect(() => {
    const handleFullscreenChange = () => {
      // Sync state if user pressed F11, Escape, or browser exited native fullscreen
      setIsOpsExpanded(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Pressing Escape exits expanded mode unless a modal is open
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpsExpanded) {
        if (isNewReservationOpen || isFolioOpen) return;
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
        setIsOpsExpanded(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpsExpanded, isNewReservationOpen, isFolioOpen]);

  const toggleOpsExpand = async () => {
    try {
      if (!isOpsExpanded && !document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
        setIsOpsExpanded(true);
      } else {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
        setIsOpsExpanded(false);
      }
    } catch (err) {
      console.warn('Native fullscreen request error (falling back to CSS fullscreen):', err);
      setIsOpsExpanded(prev => !prev);
    }
  };

  // Quick action handlers (local ISO calendar math, RISK-04)
  const handleQuickBook = (roomNumber: string) => {
    openNewReservation({
      roomNumber,
      checkIn: selectedDate,
      checkOut: addDaysToIsoDate(selectedDate, 1),
    });
  };

  const handleTapeChartSlotClick = (roomNumber: string, checkInDate: string) => {
    openNewReservation({
      roomNumber,
      checkIn: checkInDate,
      checkOut: addDaysToIsoDate(checkInDate, 1),
    });
  };

  const findReservationById = (reservationId: number): ReservationRecord | undefined => {
    const boardMatch = (board?.rooms || []).find(rm => rm.activeReservation?.id === reservationId)?.activeReservation;
    if (boardMatch) return boardMatch;
    const kanbanAll = [
      ...(kanban?.arrivals || []),
      ...(kanban?.inHouse || []),
      ...(kanban?.departures || []),
      ...(kanban?.settled || []),
    ];
    return (
      kanbanAll.find(r => r.id === reservationId) ||
      allReservations.find(r => r.id === reservationId) ||
      (tapeChart?.reservations || []).find(r => r.id === reservationId)
    );
  };

  const requestCheckInConfirm = (reservationId: number, resObj?: ReservationRecord) => {
    const res = resObj || findReservationById(reservationId);
    if (res && (!res.roomId || res.guest.isBlacklisted)) {
      handleOpenAssignModal(res, 'CHECK_IN');
      return;
    }
    setPendingActionConfirm({
      type: 'CHECK_IN',
      reservationId,
      guestName: res?.guest.fullName || 'Guest',
      roomNumber: res?.roomNumber,
      reservationCode: res?.reservationCode,
    });
  };

  const requestCheckOutConfirm = (reservationId: number, resObj?: ReservationRecord) => {
    const res = resObj || findReservationById(reservationId);
    setPendingActionConfirm({
      type: 'CHECK_OUT',
      reservationId,
      guestName: res?.guest.fullName || 'Guest',
      roomNumber: res?.roomNumber,
      reservationCode: res?.reservationCode,
      balanceDue: res?.balanceDue,
    });
  };

  const requestRevertCheckOutConfirm = (reservation: ReservationRecord) => {
    setPendingActionConfirm({
      type: 'REVERT_CHECK_OUT',
      reservationId: reservation.id,
      guestName: reservation.guest.fullName,
      roomNumber: reservation.roomNumber,
      reservationCode: reservation.reservationCode,
    });
  };

  const requestMarkCleaningConfirm = (room: OperationsBoardRoom) => {
    setPendingActionConfirm({
      type: 'MARK_CLEANING',
      roomId: room.id,
      roomNumber: room.roomNumber,
    });
  };

  const executeConfirmedAction = async () => {
    if (!pendingActionConfirm) return;
    setConfirmBusy(true);
    try {
      if (pendingActionConfirm.type === 'CHECK_IN' && pendingActionConfirm.reservationId) {
        await checkInGuest(pendingActionConfirm.reservationId);
        showNotification(
          `Checked in ${pendingActionConfirm.guestName}${pendingActionConfirm.roomNumber ? ` into Room ${pendingActionConfirm.roomNumber}` : ''}! Room marked OCCUPIED.`,
          'success'
        );
      } else if (pendingActionConfirm.type === 'CHECK_OUT' && pendingActionConfirm.reservationId) {
        await checkOutGuest(pendingActionConfirm.reservationId);
        showNotification(
          `Checked out ${pendingActionConfirm.guestName}${pendingActionConfirm.roomNumber ? ` from Room ${pendingActionConfirm.roomNumber}` : ''}! Room marked CLEANING for housekeeping.`,
          'success'
        );
      } else if (pendingActionConfirm.type === 'REVERT_CHECK_OUT' && pendingActionConfirm.reservationId) {
        await revertCheckOut(pendingActionConfirm.reservationId);
        showNotification(
          `Moved ${pendingActionConfirm.guestName}${pendingActionConfirm.roomNumber ? ` (Room ${pendingActionConfirm.roomNumber})` : ''} back to In-House (CHECKED_IN)! Room marked OCCUPIED.`,
          'success'
        );
      } else if (pendingActionConfirm.type === 'MARK_CLEANING' && pendingActionConfirm.roomId) {
        await markRoomForCleaning(pendingActionConfirm.roomId);
        showNotification(
          `Room ${pendingActionConfirm.roomNumber || ''} sent back to Housekeeping cleaning queue (CLEANING).`,
          'success'
        );
      }
      setPendingActionConfirm(null);
    } catch (err: any) {
      console.error('Status transition error:', err);
      showNotification(err.message || 'Action failed. Please check room status.', 'warning');
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleUpdateTask = async (taskId: number, status: string, notes?: string) => {
    try {
      await updateHousekeepingTask(taskId, status, notes);
      showNotification(`Housekeeping task updated to ${status.replace('_', ' ')}.`, 'success');
    } catch (err: any) {
      console.error('Housekeeping update error:', err);
      showNotification(err.message || 'Failed to update housekeeping task.', 'warning');
    }
  };

  const handleOpenAssignModal = (reservation: ReservationRecord, mode: 'ASSIGN' | 'CHECK_IN') => {
    setAssignModalState({ isOpen: true, mode, reservation });
  };

  const handleCloseAssignModal = () => {
    setAssignModalState({ isOpen: false, mode: 'ASSIGN', reservation: null });
  };

  const handleConfirmRoomAssignment = async (
    reservationId: number,
    roomId: number,
    mode: 'ASSIGN' | 'CHECK_IN',
    options?: { confirmPriceChange?: boolean; blacklistOverrideReason?: string }
  ) => {
    try {
      if (mode === 'CHECK_IN') {
        await checkInGuest(reservationId, roomId, options?.blacklistOverrideReason);
        showNotification('Room assigned and guest checked in successfully!', 'success');
      } else {
        await reassignRoom(reservationId, roomId, Boolean(options?.confirmPriceChange));
        showNotification('Room allotted to reservation successfully!', 'success');
      }
    } catch (err: any) {
      console.error('Room assignment error:', err);
      showNotification(err.message || 'Failed to allot room.', 'warning');
      throw err;
    }
  };

  const handleCancelReservation = async (
    reservationId: number,
    reason: string,
    retainedAmount?: number
  ) => {
    await cancelReservation({ reservationId, reason, retainedAmount });
    showNotification('Reservation cancelled and room inventory released.', 'success');
  };

  const handleMarkNoShow = async (
    reservationId: number,
    reason?: string,
    retainedAmount?: number
  ) => {
    await markNoShow({ reservationId, reason, retainedAmount });
    showNotification('Reservation marked as No-Show and room inventory released.', 'success');
  };

  const handleListCheckIn = (reservation: ReservationRecord) => {
    requestCheckInConfirm(reservation.id, reservation);
  };

  const handleListCheckOut = (reservation: ReservationRecord) => {
    requestCheckOutConfirm(reservation.id, reservation);
  };

  return (
    <div
      ref={operationsContainerRef}
      className={isOpsExpanded
        ? 'fixed inset-0 z-[100] w-screen h-screen overflow-y-auto bg-[var(--background)] p-4 sm:p-6 lg:p-8 space-y-6'
        : 'space-y-6'
      }
    >
      {/* Toast Notification Banner */}
      {notification && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl shadow-xl text-xs font-bold border transition-all animate-in fade-in slide-in-from-top-2 bg-[var(--card)] text-[var(--foreground)] ${
            notification.type === 'success'
              ? 'border-[var(--primary)] shadow-[var(--primary)]/10'
              : 'border-[var(--destructive)] shadow-[var(--destructive)]/10'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[var(--primary)] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[var(--destructive)] shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Zone 1: Top Header with Fullscreen & New Booking */}
      <OperationsHeader
        isExpanded={isOpsExpanded}
        onToggleExpand={toggleOpsExpand}
        onOpenNewBooking={() => openNewReservation()}
      />

      {/* Zone 2: Clean Underlined 5-Tab Workspace Navigation + 1-Line Contextual Guide */}
      <Tabs
        value={activeMainTab}
        onValueChange={(val: string) => setActiveMainTab(val as any)}
        className="w-full"
      >
        <div className="border-b border-[var(--border)]">
          <TabsList className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 w-full bg-transparent p-0 h-auto gap-0 rounded-none">
            <TabsTrigger
              value="tapechart"
              className="w-full justify-center rounded-none border-b-2 border-transparent data-[state=active]:border-[var(--primary)] data-[state=active]:bg-[var(--primary)]/5 data-[state=active]:text-[var(--primary)] data-[state=active]:shadow-none text-xs font-bold gap-1.5 px-3 py-2.5 whitespace-nowrap cursor-pointer"
            >
              <Calendar className="w-4 h-4 shrink-0" />
              <span>Tape Chart</span>
            </TabsTrigger>

            <TabsTrigger
              value="rooms"
              className="w-full justify-center rounded-none border-b-2 border-transparent data-[state=active]:border-[var(--primary)] data-[state=active]:bg-[var(--primary)]/5 data-[state=active]:text-[var(--primary)] data-[state=active]:shadow-none text-xs font-bold gap-1.5 px-3 py-2.5 whitespace-nowrap cursor-pointer"
            >
              <BedDouble className="w-4 h-4 shrink-0" />
              <span>Room Board</span>
            </TabsTrigger>

            <TabsTrigger
              value="reservations"
              className="w-full justify-center rounded-none border-b-2 border-transparent data-[state=active]:border-[var(--primary)] data-[state=active]:bg-[var(--primary)]/5 data-[state=active]:text-[var(--primary)] data-[state=active]:shadow-none text-xs font-bold gap-1.5 px-3 py-2.5 whitespace-nowrap cursor-pointer"
            >
              <ClipboardList className="w-4 h-4 shrink-0" />
              <span>Reservations</span>
              {pendingAllotmentCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  {pendingAllotmentCount}
                </span>
              )}
            </TabsTrigger>

            <TabsTrigger
              value="kanban"
              className="w-full justify-center rounded-none border-b-2 border-transparent data-[state=active]:border-[var(--primary)] data-[state=active]:bg-[var(--primary)]/5 data-[state=active]:text-[var(--primary)] data-[state=active]:shadow-none text-xs font-bold gap-1.5 px-3 py-2.5 whitespace-nowrap cursor-pointer"
            >
              <Kanban className="w-4 h-4 shrink-0" />
              <span>Front-Desk Kanban</span>
            </TabsTrigger>

            <TabsTrigger
              value="housekeeping"
              className="w-full justify-center rounded-none border-b-2 border-transparent data-[state=active]:border-[var(--primary)] data-[state=active]:bg-[var(--primary)]/5 data-[state=active]:text-[var(--primary)] data-[state=active]:shadow-none text-xs font-bold gap-1.5 px-3 py-2.5 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Housekeeping Hub</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Date Filter directly under all PMS Tabs (From -> To range on Tape Chart, single Date filter on all other tabs) */}
        <div className="mt-3">
          <OperationsDateFilterBar
            mode={activeMainTab === 'tapechart' ? 'range' : 'single'}
            contextLabel={
              activeMainTab === 'tapechart'
                ? 'Front-Desk Tape Chart'
                : activeMainTab === 'rooms'
                  ? 'Room Board'
                  : activeMainTab === 'reservations'
                    ? 'Reservations'
                    : activeMainTab === 'kanban'
                      ? 'Front-Desk Kanban'
                      : 'Housekeeping Hub'
            }
            selectedDate={selectedDate}
            onDateChange={handleGlobalDateChange}
            fromDate={tapeFromDate}
            toDate={tapeToDate}
            onRangeChange={handleTapeRangeChange}
          />
        </div>

        {/* Tab 1: Room Reservation Board (Unified Filter & Status Card + Floor Rooms) */}
        <TabsContent value="rooms" className="mt-3 space-y-3">
          <OperationsFilterBar
            buildings={buildings}
            floors={visibleFloorsForBuilding}
            selectedBuildingId={selectedBuildingId}
            onBuildingChange={handleBuildingFilterChange}
            selectedFloorId={selectedFloorId}
            onFloorChange={setSelectedFloorId}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            cardSize={cardSize}
            onCardSizeChange={setCardSize}
            statusFilter={boardStatusFilter}
            onStatusFilterChange={setBoardStatusFilter}
            summary={board?.summary}
            vacantReadyCount={
              (board?.rooms || []).filter(
                rm => rm.computedStatus === 'AVAILABLE' && rm.roomStatus !== 'CLEANING'
              ).length
            }
            cleaningCount={
              (board?.rooms || []).filter(
                rm => rm.roomStatus === 'CLEANING' && rm.computedStatus !== 'OCCUPIED' && rm.computedStatus !== 'OOO'
              ).length
            }
            visibleCount={
              (board?.rooms || []).filter(rm => {
                if (boardStatusFilter === 'CLEANING') {
                  if (rm.roomStatus !== 'CLEANING' || rm.computedStatus === 'OCCUPIED' || rm.computedStatus === 'OOO') {
                    return false;
                  }
                } else if (boardStatusFilter === 'AVAILABLE') {
                  if (rm.computedStatus !== 'AVAILABLE' || rm.roomStatus === 'CLEANING') return false;
                } else if (boardStatusFilter !== 'ALL' && rm.computedStatus !== boardStatusFilter) {
                  return false;
                }
                if (searchQuery.trim()) {
                  const q = searchQuery.toLowerCase().trim();
                  return (
                    rm.roomNumber.toLowerCase().includes(q) ||
                    Boolean(rm.activeReservation?.guest?.fullName.toLowerCase().includes(q)) ||
                    rm.categoryName.toLowerCase().includes(q)
                  );
                }
                return true;
              }).length
            }
            totalCount={(board?.rooms || []).length}
          />
          <RoomReservationBoard
            rooms={board?.rooms || []}
            floors={floors}
            cardSize={cardSize}
            searchQuery={searchQuery}
            statusFilter={boardStatusFilter}
            onQuickBook={handleQuickBook}
            onCheckIn={id => requestCheckInConfirm(id)}
            onCheckOut={id => requestCheckOutConfirm(id)}
            onOpenFolio={openFolio}
            onMarkCleaning={requestMarkCleaningConfirm}
            isLoading={isBoardLoading}
          />
        </TabsContent>

        {/* Tab 2: Front Desk Kanban */}
        <TabsContent value="kanban" className="mt-3">
          <FrontDeskKanban
            kanban={kanban}
            onCheckIn={handleListCheckIn}
            onCheckOut={handleListCheckOut}
            onRevertCheckOut={requestRevertCheckOutConfirm}
            onOpenFolio={openFolio}
            isLoading={isKanbanLoading}
          />
        </TabsContent>

        {/* Tab 3: Tape Chart */}
        <TabsContent value="tapechart" className="mt-3">
          <TapeChart
            tapeChart={tapeChart}
            fromDate={tapeFromDate}
            toDate={tapeToDate}
            onDateChange={handleGlobalDateChange}
            onSelectSlot={handleTapeChartSlotClick}
            onOpenFolio={openFolio}
            isLoading={isTapeLoading}
          />
        </TabsContent>

        {/* Tab 4: Housekeeping Hub */}
        <TabsContent value="housekeeping" className="mt-3">
          <HousekeepingHub
            housekeeping={housekeeping}
            floors={floors}
            selectedFloorId={selectedFloorId}
            onFloorChange={setSelectedFloorId}
            selectedStatus={housekeepingStatusFilter}
            onStatusChange={setHousekeepingStatusFilter}
            onUpdateTask={handleUpdateTask}
            isLoading={isHousekeepingLoading}
          />
        </TabsContent>

        {/* Tab 5: Reservations List & Allotment */}
        <TabsContent value="reservations" className="mt-4">
          <ReservationListTab
            reservations={allReservations}
            totalCount={resTotalCount}
            page={resCurrentPage}
            pageSize={resCurrentPageSize}
            totalPages={resTotalPages}
            stats={resStats}
            statusFilter={resStatusFilter}
            onStatusFilterChange={(status) => {
              setResStatusFilter(status);
              setResPage(1);
            }}
            sourceFilter={resSourceFilter}
            onSourceFilterChange={(src) => {
              setResSourceFilter(src);
              setResPage(1);
            }}
            search={resSearch}
            onSearchChange={setResSearch}
            onPageChange={setResPage}
            onPageSizeChange={(size) => {
              setResPageSize(size);
              setResPage(1);
            }}
            isLoading={isReservationsLoading}
            error={reservationsError}
            selectedDate={selectedDate}
            showAllDates={showAllReservationDates}
            onToggleShowAllDates={(showAll) => {
              setShowAllReservationDates(showAll);
              setResPage(1);
            }}
            onAssignRoom={(res) => handleOpenAssignModal(res, 'ASSIGN')}
            onEditReservation={openEditReservation}
            onCheckIn={handleListCheckIn}
            onCheckOut={handleListCheckOut}
            onOpenFolio={openFolio}
            onCancelReservation={handleCancelReservation}
            onMarkNoShow={handleMarkNoShow}
            onFetchHistory={fetchReservationHistory}
          />
        </TabsContent>
      </Tabs>

      <AssignRoomModal
        isOpen={assignModalState.isOpen}
        mode={assignModalState.mode}
        reservation={assignModalState.reservation}
        onClose={handleCloseAssignModal}
        onFetchQuote={fetchRoomChangeQuote}
        onConfirm={handleConfirmRoomAssignment}
      />

      {/* Confirmation Dialog for Check-In, Check-Out & Undo Check-Out -> Check-In */}
      <Dialog
        open={Boolean(pendingActionConfirm)}
        onOpenChange={open => {
          if (!open && !confirmBusy) setPendingActionConfirm(null);
        }}
      >
        <DialogContent
          className="max-w-md bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] rounded-2xl p-5 shadow-2xl"
          onPointerDownOutside={e => e.preventDefault()}
          onInteractOutside={e => e.preventDefault()}
          onEscapeKeyDown={e => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-[var(--foreground)]">
              {pendingActionConfirm?.type === 'CHECK_IN'
                ? 'Confirm Guest Check-In'
                : pendingActionConfirm?.type === 'CHECK_OUT'
                  ? 'Confirm Guest Check-Out'
                  : pendingActionConfirm?.type === 'MARK_CLEANING'
                    ? `Send Room ${pendingActionConfirm.roomNumber || ''} to Cleaning Process?`
                    : 'Confirm Move Back to Check-In (In-House)'}
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--muted-foreground)] pt-1.5 space-y-2">
              {pendingActionConfirm?.type === 'MARK_CLEANING' ? (
                <span className="block">
                  Room <strong className="text-[var(--foreground)]">{pendingActionConfirm.roomNumber}</strong> will be
                  reverted to <strong>CLEANING</strong> status and dispatched to the{' '}
                  <strong>Housekeeping Hub</strong> queue until cleaned and released.
                </span>
              ) : (
                <span className="block">
                  <strong className="text-[var(--foreground)]">{pendingActionConfirm?.guestName}</strong>
                  {pendingActionConfirm?.roomNumber ? ` · Room ${pendingActionConfirm.roomNumber}` : ''}
                  {pendingActionConfirm?.reservationCode ? ` (${pendingActionConfirm.reservationCode})` : ''}
                </span>
              )}
              {pendingActionConfirm?.type === 'CHECK_IN' && (
                <span className="block">
                  Status will change to <strong>CHECKED_IN</strong> and Room{' '}
                  <strong>{pendingActionConfirm.roomNumber || 'assigned'}</strong> will be marked{' '}
                  <strong>OCCUPIED</strong> across PMS, Rooms, Guests, and POS.
                </span>
              )}
              {pendingActionConfirm?.type === 'CHECK_OUT' && (
                <span className="block">
                  Status will change to <strong>CHECKED_OUT</strong>, Room{' '}
                  <strong>{pendingActionConfirm.roomNumber || 'assigned'}</strong> will be marked{' '}
                  <strong>CLEANING</strong>, and a departure housekeeping task will be dispatched.
                  {pendingActionConfirm.balanceDue && pendingActionConfirm.balanceDue > 0 ? (
                    <span className="block mt-1 font-semibold text-amber-600 dark:text-amber-400">
                      Note: Unpaid balance of ₹{pendingActionConfirm.balanceDue.toFixed(2)} remains collectable in Folio.
                    </span>
                  ) : null}
                </span>
              )}
              {pendingActionConfirm?.type === 'REVERT_CHECK_OUT' && (
                <span className="block">
                  Reservation will move back from <strong>Checked-Out</strong> to <strong>In-House (CHECKED_IN)</strong>,
                  Room <strong>{pendingActionConfirm.roomNumber || 'assigned'}</strong> will change back to{' '}
                  <strong>OCCUPIED</strong>, folio &amp; stay info will reopen, and any pending departure cleaning task will be cleared.
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={confirmBusy}
              onClick={() => setPendingActionConfirm(null)}
              className="h-8 px-3 text-xs font-semibold rounded-xl cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={confirmBusy}
              onClick={executeConfirmedAction}
              className="h-8 px-3.5 text-xs font-bold rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 cursor-pointer"
            >
              {confirmBusy
                ? 'Updating...'
                : pendingActionConfirm?.type === 'CHECK_IN'
                  ? 'Confirm Check-In'
                  : pendingActionConfirm?.type === 'CHECK_OUT'
                    ? 'Confirm Check-Out'
                    : pendingActionConfirm?.type === 'MARK_CLEANING'
                      ? 'Confirm Send to Cleaning'
                      : 'Confirm Move to In-House'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
