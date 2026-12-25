import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  BedDouble,
  ClipboardList,
  Kanban,
  Calendar,
  Sparkles,
  AlertTriangle,
  Search,
  X,
  Layers,
  Filter,
  Maximize2,
  Minimize2,
  Plus,
  Zap,
  Lock,
  Users,
  CalendarRange
} from 'lucide-react';
import { toast } from 'sonner';
import {
  useOperations,
  useOperationsReservationsPage,
  useGroupBookings,
  useCategoryRateOverrides,
} from '../hooks/useOperations';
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
import { Input } from '../components/ui/Input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../components/ui/Select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../components/ui/Dialog';
import { cn } from '../lib/utils';
import {
  RoomReservationBoard,
  FrontDeskKanban,
  TapeChart,
  HousekeepingHub,
  ReservationListTab,
  AssignRoomModal
} from '../components/operations';
import { InstantBookingModal } from '../components/modals/InstantBookingModal';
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
  const [tapeViewMode, setTapeViewMode] = useState<'hourly' | 'daily' | 'weekly' | 'monthly'>('weekly');
  const [tapeFromDate, setTapeFromDate] = useState(() => getTodayIsoDate());
  const [tapeToDate, setTapeToDate] = useState(() => addDaysToIsoDate(getTodayIsoDate(), 6));

  const handleTapeViewModeChange = (mode: 'hourly' | 'daily' | 'weekly' | 'monthly') => {
    setTapeViewMode(mode);
    const base = selectedDate;
    if (mode === 'hourly' || mode === 'daily') {
      setTapeFromDate(base);
      setTapeToDate(base);
    } else if (mode === 'weekly') {
      setTapeFromDate(base);
      setTapeToDate(addDaysToIsoDate(base, 6));
    } else {
      setTapeFromDate(base);
      setTapeToDate(addDaysToIsoDate(base, 29));
    }
  };

  const tapeDaysCount = useMemo(() => {
    const diff = diffSignedDays(tapeFromDate, tapeToDate);
    return Math.max(1, Math.min(60, diff + 1));
  }, [tapeFromDate, tapeToDate]);

  const handleGlobalDateChange = (nextDate: string) => {
    setSelectedDate(nextDate);
    const currentSpan = Math.max(0, tapeDaysCount - 1);
    setTapeFromDate(nextDate);
    setTapeToDate(addDaysToIsoDate(nextDate, currentSpan));
    setResPage(1);
    setBoardLimit(12);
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
  const [isInstantBookingOpen, setIsInstantBookingOpen] = useState(false);
  const [housekeepingStatusFilter, setHousekeepingStatusFilter] = useState<HousekeepingStatusFilter>('ALL');
  const [hkSearchQuery, setHkSearchQuery] = useState('');
  const [kanbanSearchQuery, setKanbanSearchQuery] = useState('');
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
  const [confirmError, setConfirmError] = useState<string | null>(null);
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
  const [debouncedBoardSearch, setDebouncedBoardSearch] = useState('');
  const [cardSize, setCardSize] = useState<'compact' | 'mini'>('mini');
  const [boardStatusFilter, setBoardStatusFilter] = useState<BoardRoomStatusFilter>('ALL');
  const [boardLimit, setBoardLimit] = useState<number>(12);

  useEffect(() => {
    if (searchQuery === debouncedBoardSearch) return;
    const timer = setTimeout(() => {
      setDebouncedBoardSearch(searchQuery);
      setBoardLimit(12);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, debouncedBoardSearch]);
  const [isOpsExpanded, setIsOpsExpanded] = useState(false);
  const operationsContainerRef = useRef<HTMLDivElement>(null);

  const showNotification = (message: string, type: 'success' | 'warning' = 'success') => {
    if (type === 'warning') {
      toast.error(message);
    } else {
      toast.success(message);
    }
  };

  // Modals
  const { openNewReservation, openEditReservation, openFolio, openShiftClose, isNewReservationOpen, isFolioOpen } = useModal();
  const { categories: roomCategories } = useRooms(true);
  const { createGroupBooking } = useGroupBookings(false);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [grpName, setGrpName] = useState('');
  const [grpFirstName, setGrpFirstName] = useState('');
  const [grpPhone, setGrpPhone] = useState('');
  const [grpCheckIn, setGrpCheckIn] = useState(() => getTodayIsoDate());
  const [grpCheckOut, setGrpCheckOut] = useState(() => addDaysToIsoDate(getTodayIsoDate(), 1));
  const [grpCategoryId, setGrpCategoryId] = useState<string>('');
  const [grpRoomsCount, setGrpRoomsCount] = useState(2);
  const [grpAdvance, setGrpAdvance] = useState(0);
  const [grpBusy, setGrpBusy] = useState(false);

  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [rcCategoryId, setRcCategoryId] = useState<string>('');
  const [rcFromDate, setRcFromDate] = useState(() => getTodayIsoDate());
  const [rcToDate, setRcToDate] = useState(() => addDaysToIsoDate(getTodayIsoDate(), 2));
  const [rcRate, setRcRate] = useState('');
  const [rcBusy, setRcBusy] = useState(false);
  const { overrides: rateOverrides, upsertRateOverrides } = useCategoryRateOverrides(
    rcFromDate,
    rcToDate,
    rcCategoryId ? Number(rcCategoryId) : undefined,
    rateModalOpen
  );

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
    housekeepingStatusFilter,
    boardStatusFilter,
    debouncedBoardSearch,
    boardLimit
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
    fetchAllMatchingReservations,
  } = useOperationsReservationsPage({
    enabled: activeMainTab === 'reservations',
    dateStr: selectedDate,
    statusFilter: resStatusFilter,
    bookingSource: resSourceFilter,
    search: debouncedResSearch,
    page: resPage,
    pageSize: resPageSize,
  });

  const isSelectedDateToday = selectedDate === getTodayIsoDate();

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
    setConfirmError(null);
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
    setConfirmError(null);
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
    setConfirmError(null);
    setPendingActionConfirm({
      type: 'REVERT_CHECK_OUT',
      reservationId: reservation.id,
      guestName: reservation.guest.fullName,
      roomNumber: reservation.roomNumber,
      reservationCode: reservation.reservationCode,
    });
  };

  const requestMarkCleaningConfirm = (room: OperationsBoardRoom) => {
    setConfirmError(null);
    setPendingActionConfirm({
      type: 'MARK_CLEANING',
      roomId: room.id,
      roomNumber: room.roomNumber,
    });
  };

  const executeConfirmedAction = async () => {
    if (!pendingActionConfirm) return;
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      if (pendingActionConfirm.type === 'CHECK_IN' && pendingActionConfirm.reservationId) {
        await checkInGuest(pendingActionConfirm.reservationId);
        showNotification(
          `Checked in ${pendingActionConfirm.guestName}${pendingActionConfirm.roomNumber ? ` into Room ${pendingActionConfirm.roomNumber}` : ''}. Room marked as occupied.`,
          'success'
        );
      } else if (pendingActionConfirm.type === 'CHECK_OUT' && pendingActionConfirm.reservationId) {
        await checkOutGuest(pendingActionConfirm.reservationId);
        showNotification(
          `Checked out ${pendingActionConfirm.guestName}${pendingActionConfirm.roomNumber ? ` from Room ${pendingActionConfirm.roomNumber}` : ''}. Room marked for cleaning.`,
          'success'
        );
      } else if (pendingActionConfirm.type === 'REVERT_CHECK_OUT' && pendingActionConfirm.reservationId) {
        await revertCheckOut(pendingActionConfirm.reservationId);
        showNotification(
          `Moved ${pendingActionConfirm.guestName}${pendingActionConfirm.roomNumber ? ` (Room ${pendingActionConfirm.roomNumber})` : ''} back to in-house.`,
          'success'
        );
      } else if (pendingActionConfirm.type === 'MARK_CLEANING' && pendingActionConfirm.roomId) {
        await markRoomForCleaning(pendingActionConfirm.roomId);
        showNotification(
          `Room ${pendingActionConfirm.roomNumber || ''} sent back to housekeeping cleaning queue.`,
          'success'
        );
      }
      setPendingActionConfirm(null);
      setConfirmError(null);
    } catch (err: any) {
      console.error('Status transition error:', err);
      const msg = err?.message || 'Action failed. Please check room status.';
      setConfirmError(msg);
      showNotification(msg, 'warning');
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleUpdateTask = async (taskId: number, status: string, notes?: string) => {
    try {
      await updateHousekeepingTask(taskId, status, notes);
      const formattedStatus = status.replace(/_/g, ' ').toLowerCase();
      showNotification(`Housekeeping task updated to ${formattedStatus}.`, 'success');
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
        ? 'fixed inset-0 z-[100] w-screen h-screen overflow-y-auto bg-[var(--background)] p-4 sm:p-6 lg:p-8 space-y-4'
        : 'space-y-4'
      }
    >
      {/* Zone 1: Clean Underlined 5-Tab Workspace Navigation + Quick Actions */}
      <Tabs
        value={activeMainTab}
        onValueChange={(val: string) => setActiveMainTab(val as any)}
        className="w-full"
      >
        <div className="border-b border-[var(--border)] flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <TabsList className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 flex-1 bg-transparent p-0 h-auto gap-0 rounded-none">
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

          <div className="flex items-center gap-2 pb-1.5 lg:pb-0 shrink-0 justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={toggleOpsExpand}
              className="h-8 w-8 p-0 rounded-xl cursor-pointer"
              title={isOpsExpanded ? 'Exit Fullscreen' : 'Enter Fullscreen Command Mode'}
              aria-label={isOpsExpanded ? 'Exit Fullscreen' : 'Enter Fullscreen Command Mode'}
            >
              {isOpsExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setRateModalOpen(true)}
              className="h-8 px-3 text-xs font-bold gap-1.5 rounded-xl cursor-pointer"
              title="Dynamic Rate Calendar"
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>Rates</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setGroupModalOpen(true)}
              className="h-8 px-3 text-xs font-bold gap-1.5 rounded-xl cursor-pointer"
              title="Create Multi-Room Group Booking"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Group</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => openShiftClose()}
              className="h-8 px-3 text-xs font-bold gap-1.5 rounded-xl cursor-pointer"
              title="Run Night Audit & Close Shift"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Night Audit</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsInstantBookingOpen(true)}
              className="h-8 px-3 text-xs font-bold gap-1.5 rounded-xl border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Instant Booking</span>
            </Button>

            <Button
              size="sm"
              onClick={() => openNewReservation()}
              className="h-8 px-3 text-xs font-bold bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 gap-1.5 rounded-xl shadow-sm cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Booking</span>
            </Button>
          </div>
        </div>

        {/* Single Unified Filter + Date Tape directly under all 5 PMS Tabs */}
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
            leftSlot={
              activeMainTab === 'tapechart' ? (
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--muted)] border border-[var(--border)] text-xs font-bold">
                  {(
                    [
                      { id: 'hourly', label: 'Hourly' },
                      { id: 'daily', label: 'Daily' },
                      { id: 'weekly', label: 'Weekly' },
                      { id: 'monthly', label: 'Monthly' },
                    ] as const
                  ).map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleTapeViewModeChange(opt.id)}
                      className={cn(
                        'px-3 py-1 rounded-lg transition-all cursor-pointer',
                        tapeViewMode === opt.id
                          ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                          : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              ) : activeMainTab === 'rooms' ? (
                <OperationsFilterBar
                  inline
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
                      rm =>
                        rm.computedStatus === 'AVAILABLE' &&
                        (!isSelectedDateToday || rm.roomStatus !== 'CLEANING')
                    ).length
                  }
                  cleaningCount={
                    isSelectedDateToday
                      ? (board?.rooms || []).filter(
                          rm =>
                            rm.roomStatus === 'CLEANING' &&
                            rm.computedStatus !== 'OCCUPIED' &&
                            rm.computedStatus !== 'OOO'
                        ).length
                      : 0
                  }
                  visibleCount={
                    (board?.rooms || []).filter(rm => {
                      const isRoomCleaning =
                        isSelectedDateToday &&
                        rm.roomStatus === 'CLEANING' &&
                        rm.computedStatus !== 'OCCUPIED' &&
                        rm.computedStatus !== 'OOO';
                      if (boardStatusFilter === 'CLEANING') {
                        if (!isRoomCleaning) return false;
                      } else if (boardStatusFilter === 'AVAILABLE') {
                        if (rm.computedStatus !== 'AVAILABLE' || isRoomCleaning) return false;
                      } else if (boardStatusFilter !== 'ALL' && rm.computedStatus !== boardStatusFilter) {
                        return false;
                      }
                      if (searchQuery.trim()) {
                        const q = searchQuery.toLowerCase().trim();
                        return (
                          (rm.roomNumber || '').toLowerCase().includes(q) ||
                          (rm.activeReservation?.guest?.fullName || '').toLowerCase().includes(q) ||
                          (rm.categoryName || '').toLowerCase().includes(q)
                        );
                      }
                      return true;
                    }).length
                  }
                  totalCount={(board?.rooms || []).length}
                />
              ) : activeMainTab === 'reservations' ? (
                <>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={resSearch}
                      onChange={e => setResSearch(e.target.value)}
                      placeholder="Search guest, code, room..."
                      aria-label="Search reservations"
                      className="h-8 w-full bg-[var(--background)] border border-[var(--border)] rounded-xl pl-8 pr-7 text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:border-[var(--primary)] transition-colors"
                    />
                    {resSearch && (
                      <button
                        type="button"
                        onClick={() => setResSearch('')}
                        aria-label="Clear reservation search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="w-36 shrink-0">
                    <Select
                      value={resSourceFilter}
                      onValueChange={val => {
                        setResSourceFilter(val);
                        setResPage(1);
                      }}
                    >
                      <SelectTrigger
                        aria-label="Filter by booking source"
                        className="h-8 text-xs font-semibold rounded-xl bg-[var(--background)]"
                      >
                        <SelectValue placeholder="All Sources" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">All Sources</SelectItem>
                        <SelectItem value="WALKIN">Walk-in</SelectItem>
                        <SelectItem value="WEBSITE">Website</SelectItem>
                        <SelectItem value="DIRECT">Direct</SelectItem>
                        <SelectItem value="WHATSAPP">WhatsApp</SelectItem>
                        <SelectItem value="BOOKING_COM">Booking.com</SelectItem>
                        <SelectItem value="MMT">MakeMyTrip</SelectItem>
                        <SelectItem value="GOIBIBO">Goibibo</SelectItem>
                        <SelectItem value="AGODA">Agoda</SelectItem>
                        <SelectItem value="AIRBNB">Airbnb</SelectItem>
                        <SelectItem value="OTHER">Other / OTA</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              ) : activeMainTab === 'kanban' ? (
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={kanbanSearchQuery}
                    onChange={e => setKanbanSearchQuery(e.target.value)}
                    placeholder="Search guest, phone, room #, code..."
                    aria-label="Search kanban guests"
                    className="w-full h-8 pl-8 pr-7 rounded-xl border border-[var(--border)] bg-[var(--background)] text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:border-[var(--primary)] transition-colors"
                  />
                  {kanbanSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setKanbanSearchQuery('')}
                      aria-label="Clear kanban search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ) : activeMainTab === 'housekeeping' ? (
                <>
                  <div className="relative w-full sm:w-52">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] pointer-events-none" />
                    <Input
                      placeholder="Search room, task, notes..."
                      value={hkSearchQuery}
                      onChange={e => setHkSearchQuery(e.target.value)}
                      className="h-8 pl-8 pr-7 text-xs rounded-xl bg-[var(--background)]"
                    />
                    {hkSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setHkSearchQuery('')}
                        aria-label="Clear housekeeping search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="w-36">
                    <Select value={selectedFloorId} onValueChange={setSelectedFloorId}>
                      <SelectTrigger className="h-8 text-xs font-semibold rounded-xl bg-[var(--background)]">
                        <Layers className="w-3.5 h-3.5 mr-1 text-[var(--primary)] shrink-0" />
                        <SelectValue placeholder="All Floors" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">All Floors</SelectItem>
                        {floors.map(f => (
                          <SelectItem key={f.id} value={String(f.id)}>
                            {f.name
                              ? /floor/i.test(f.name)
                                ? f.name
                                : `Floor ${f.name}`
                              : `Floor ${f.floorNumber}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="w-40">
                    <Select
                      value={housekeepingStatusFilter}
                      onValueChange={val => setHousekeepingStatusFilter(val as HousekeepingStatusFilter)}
                    >
                      <SelectTrigger className="h-8 text-xs font-semibold rounded-xl bg-[var(--background)]">
                        <Filter className="w-3.5 h-3.5 mr-1 text-[var(--primary)] shrink-0" />
                        <SelectValue placeholder="All Statuses" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">All Statuses</SelectItem>
                        <SelectItem value="PENDING">Pending</SelectItem>
                        <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                        <SelectItem value="COMPLETED">Cleaned</SelectItem>
                        <SelectItem value="INSPECTED">Inspected &amp; Ready</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              ) : undefined
            }
            bottomSlot={
              activeMainTab === 'reservations' ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      { id: 'ALL', label: `All (${resStats.total})` },
                      { id: 'UNASSIGNED', label: `Unassigned (${resStats.unassigned})` },
                      { id: 'OVERSTAY', label: `Overstay (${resStats.overstay})`, isOverstayBtn: true },
                      { id: 'RESERVED', label: 'Reserved' },
                      { id: 'WAITLISTED', label: 'Waitlisted' },
                      { id: 'CHECKED_IN', label: 'Checked In' },
                      { id: 'CHECKED_OUT', label: 'Checked Out' },
                      { id: 'CANCELLED', label: 'Cancelled' },
                      { id: 'NO_SHOW', label: 'No-Show' },
                    ] as Array<{ id: ReservationStatusFilter; label: string; isOverstayBtn?: boolean }>
                  ).map(pill => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => {
                        setResStatusFilter(pill.id);
                        setResPage(1);
                      }}
                      className={cn(
                        'h-7 px-2.5 rounded-lg text-xs font-semibold tabular-nums shrink-0 cursor-pointer transition-colors',
                        resStatusFilter === pill.id
                          ? pill.isOverstayBtn
                            ? 'bg-rose-600 text-white shadow-2xs'
                            : 'bg-[var(--foreground)] text-[var(--background)] shadow-2xs'
                          : pill.isOverstayBtn && resStats.overstay > 0
                            ? 'bg-rose-500/10 border border-rose-500/35 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20'
                            : 'bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                      )}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              ) : undefined
            }
          />
        </div>

        {/* Tab 1: Room Reservation Board (Floor Rooms — filters merged into unified top tape) */}
        <TabsContent value="rooms" className="mt-3 space-y-3">
          <RoomReservationBoard
            rooms={board?.rooms || []}
            floors={floors}
            cardSize={cardSize}
            searchQuery={searchQuery}
            statusFilter={boardStatusFilter}
            summary={board?.summary}
            filteredTotalCount={board?.filteredTotalCount}
            boardLimit={boardLimit}
            onBoardLimitChange={setBoardLimit}
            onStatusFilterChange={(nextStatus) => {
              setBoardStatusFilter(nextStatus);
              setBoardLimit(12);
            }}
            isToday={isSelectedDateToday}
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
            searchQuery={kanbanSearchQuery}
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
            viewMode={tapeViewMode}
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
            searchQuery={hkSearchQuery}
            hideFilterBar
            onUpdateTask={handleUpdateTask}
            isLoading={isHousekeepingLoading}
          />
        </TabsContent>

        {/* Tab 5: Reservations List & Allotment */}
        <TabsContent value="reservations" className="mt-3">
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
            hideFilterBar
            onPageChange={setResPage}
            onPageSizeChange={(size) => {
              setResPageSize(size);
              setResPage(1);
            }}
            isLoading={isReservationsLoading}
            error={reservationsError}
            selectedDate={selectedDate}
            onAssignRoom={(res) => handleOpenAssignModal(res, 'ASSIGN')}
            onEditReservation={openEditReservation}
            onCheckIn={handleListCheckIn}
            onCheckOut={handleListCheckOut}
            onOpenFolio={openFolio}
            onCancelReservation={handleCancelReservation}
            onMarkNoShow={handleMarkNoShow}
            onFetchHistory={fetchReservationHistory}
            onExportAll={fetchAllMatchingReservations}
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

      <InstantBookingModal
        isOpen={isInstantBookingOpen}
        onClose={() => setIsInstantBookingOpen(false)}
        defaultDate={selectedDate}
      />

      {/* Confirmation Dialog for Check-In, Check-Out & Undo Check-Out -> Check-In */}
      <Dialog
        open={Boolean(pendingActionConfirm)}
        onOpenChange={open => {
          if (!open && !confirmBusy) {
            setPendingActionConfirm(null);
            setConfirmError(null);
          }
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
          {confirmError && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{confirmError}</span>
            </div>
          )}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={confirmBusy}
              onClick={() => {
                setPendingActionConfirm(null);
                setConfirmError(null);
              }}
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

      {/* Group / Multi-Room Booking Modal (MISSING-01) */}
      <Dialog open={groupModalOpen} onOpenChange={setGroupModalOpen}>
        <DialogContent className="max-w-md bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] rounded-2xl p-5 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--primary)]" />
              Create Group / Multi-Room Booking
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--muted-foreground)]">
              Book multiple rooms under one Group code with a combined advance payment.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={async e => {
              e.preventDefault();
              const catId = Number(grpCategoryId || roomCategories[0]?.id);
              if (!grpName.trim() || !grpFirstName.trim() || !grpPhone.trim() || !catId) {
                toast.error('Please fill group name, leader name, phone, and category.');
                return;
              }
              setGrpBusy(true);
              try {
                const rooms = Array.from({ length: Math.max(1, grpRoomsCount) }, () => ({
                  categoryId: catId,
                  adultsCount: 2,
                  childrenCount: 0,
                }));
                const created = await createGroupBooking({
                  groupName: grpName.trim(),
                  leaderFirstName: grpFirstName.trim(),
                  leaderPhone: grpPhone.trim(),
                  checkInDate: grpCheckIn,
                  checkOutDate: grpCheckOut,
                  rooms,
                  advancePayment: Number(grpAdvance || 0),
                });
                toast.success(`Created Group ${created.groupCode} (${created.roomCount} rooms).`);
                setGroupModalOpen(false);
                setGrpName('');
              } catch (err: unknown) {
                toast.error(err instanceof Error ? err.message : 'Failed to create group booking.');
              } finally {
                setGrpBusy(false);
              }
            }}
            className="space-y-3 mt-2 text-xs"
          >
            <Input placeholder="Group / Event Name (e.g. Sharma Wedding)" value={grpName} onChange={e => setGrpName(e.target.value)} required className="h-9 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <Input placeholder="Leader Name" value={grpFirstName} onChange={e => setGrpFirstName(e.target.value)} required className="h-9 text-xs" />
              <Input placeholder="Leader Phone" value={grpPhone} onChange={e => setGrpPhone(e.target.value)} required className="h-9 text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input type="date" value={grpCheckIn} onChange={e => setGrpCheckIn(e.target.value)} required className="h-9 text-xs" />
              <Input type="date" value={grpCheckOut} min={grpCheckIn} onChange={e => setGrpCheckOut(e.target.value)} required className="h-9 text-xs" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={grpCategoryId || String(roomCategories[0]?.id ?? '')}
                onChange={e => setGrpCategoryId(e.target.value)}
                className="h-9 rounded-md border border-[var(--border)] bg-[var(--background)] px-2 text-xs"
              >
                {roomCategories.filter(c => c.isActive !== false).map(c => (
                  <option key={c.id} value={String(c.id)}>{c.name}</option>
                ))}
              </select>
              <Input type="number" min={1} max={20} placeholder="Rooms" value={grpRoomsCount} onChange={e => setGrpRoomsCount(Number(e.target.value || 1))} className="h-9 text-xs" />
              <Input type="number" min={0} placeholder="Advance ₹" value={grpAdvance} onChange={e => setGrpAdvance(Number(e.target.value || 0))} className="h-9 text-xs" />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <Button type="button" variant="outline" size="sm" onClick={() => setGroupModalOpen(false)} className="h-8 text-xs">Cancel</Button>
              <Button type="submit" size="sm" disabled={grpBusy} className="h-8 text-xs font-bold">{grpBusy ? 'Creating...' : 'Create Group'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dynamic Rate Calendar Modal (MISSING-03) */}
      <Dialog open={rateModalOpen} onOpenChange={setRateModalOpen}>
        <DialogContent className="max-w-md bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] rounded-2xl p-5 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <CalendarRange className="w-4 h-4 text-[var(--primary)]" />
              Dynamic Rate Calendar
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--muted-foreground)]">
              Override nightly room rates for weekends, holidays, or peak dates.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={async e => {
              e.preventDefault();
              const catId = Number(rcCategoryId || roomCategories[0]?.id);
              if (!catId || !rcRate) {
                toast.error('Select a category and enter a rate.');
                return;
              }
              setRcBusy(true);
              try {
                await upsertRateOverrides({
                  categoryId: catId,
                  fromDate: rcFromDate,
                  toDate: rcToDate,
                  rate: Number(rcRate),
                });
                toast.success('Updated dynamic rate overrides.');
              } catch (err: unknown) {
                toast.error(err instanceof Error ? err.message : 'Failed to update rate overrides.');
              } finally {
                setRcBusy(false);
              }
            }}
            className="space-y-3 mt-2 text-xs"
          >
            <select
              value={rcCategoryId || String(roomCategories[0]?.id ?? '')}
              onChange={e => setRcCategoryId(e.target.value)}
              className="w-full h-9 rounded-md border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
            >
              {roomCategories.filter(c => c.isActive !== false).map(c => (
                <option key={c.id} value={String(c.id)}>{c.name} (Base ₹{c.basePrice})</option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <Input type="date" value={rcFromDate} onChange={e => setRcFromDate(e.target.value)} required className="h-9 text-xs" />
              <Input type="date" value={rcToDate} min={rcFromDate} onChange={e => setRcToDate(e.target.value)} required className="h-9 text-xs" />
              <Input type="number" min={0} step={50} placeholder="Rate ₹" value={rcRate} onChange={e => setRcRate(e.target.value)} required className="h-9 text-xs" />
            </div>
            {rateOverrides.length > 0 && (
              <div className="max-h-32 overflow-y-auto rounded-lg border border-[var(--border)] divide-y divide-[var(--border)] text-[11px]">
                {rateOverrides.map(ov => (
                  <div key={ov.id} className="flex justify-between px-2.5 py-1.5">
                    <span className="font-mono">{ov.rateDate}</span>
                    <span className="font-bold">₹{ov.rate}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <Button type="button" variant="outline" size="sm" onClick={() => setRateModalOpen(false)} className="h-8 text-xs">Close</Button>
              <Button type="submit" size="sm" disabled={rcBusy} className="h-8 text-xs font-bold">{rcBusy ? 'Saving...' : 'Save Rate Override'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
