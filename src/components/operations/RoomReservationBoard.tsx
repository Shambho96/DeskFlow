import React, { useState, useMemo } from 'react';
import {
  Layers,
  ChevronDown,
  ChevronRight,
  BedDouble
} from 'lucide-react';
import { Button } from '../ui/Button';
import { RoomCard } from './RoomCard';
import { RoomBoardSkeleton } from '../skeletons';
import { cn } from '../../lib/utils';
import type { OperationsBoardRoom, OccupancySummary, ReservationRecord } from '../../types/operations';
import type { BoardRoomStatusFilter } from './OperationsHeader';

interface RoomReservationBoardProps {
  rooms: OperationsBoardRoom[];
  floors: Array<{ id: number; name: string; floorNumber?: number | null }>;
  cardSize: 'compact' | 'mini';
  searchQuery: string;
  statusFilter?: BoardRoomStatusFilter;
  summary?: OccupancySummary;
  filteredTotalCount?: number;
  boardLimit?: number;
  onBoardLimitChange?: (nextLimit: number) => void;
  onStatusFilterChange?: (status: BoardRoomStatusFilter) => void;
  isToday?: boolean;
  onQuickBook: (roomNumber: string) => void;
  onCheckIn: (reservationId: number) => void;
  onCheckOut: (reservationId: number) => void;
  onOpenFolio: (reservation: ReservationRecord) => void;
  onMarkCleaning?: (room: OperationsBoardRoom) => void;
  isLoading?: boolean;
}

const ROOM_BOARD_STEP = 12;

export const RoomReservationBoard: React.FC<RoomReservationBoardProps> = ({
  rooms,
  floors: _floors,
  cardSize,
  searchQuery,
  statusFilter = 'ALL',
  summary,
  filteredTotalCount,
  boardLimit,
  onBoardLimitChange,
  onStatusFilterChange,
  isToday = true,
  onQuickBook,
  onCheckIn,
  onCheckOut,
  onOpenFolio,
  onMarkCleaning,
  isLoading
}) => {
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [visibleCount, setVisibleCount] = useState(ROOM_BOARD_STEP);
  const [localStatusFilter, setLocalStatusFilter] = useState<BoardRoomStatusFilter | null>(null);
  const [prevPropStatusFilter, setPrevPropStatusFilter] = useState(statusFilter);
  if (statusFilter !== prevPropStatusFilter) {
    setPrevPropStatusFilter(statusFilter);
    setLocalStatusFilter(null);
  }
  const activeStatusFilter = localStatusFilter ?? statusFilter;

  const filterKey = `${searchQuery}|${activeStatusFilter}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setVisibleCount(ROOM_BOARD_STEP);
  }

  const toggleCategory = (catKey: string) => {
    setCollapsedCategories(prev => ({
      ...prev,
      [catKey]: !prev[catKey]
    }));
  };

  const statusCounts = useMemo(() => {
    if (summary) {
      return {
        ALL: summary.totalRooms,
        AVAILABLE: summary.availableRooms,
        CLEANING: isToday ? (summary.cleaningRooms ?? 0) : 0,
        RESERVED: summary.reservedRooms,
        OCCUPIED: summary.occupiedRooms,
        OOO: summary.oooRooms,
      };
    }
    return {
      ALL: rooms.length,
      AVAILABLE: rooms.filter(
        r => r.computedStatus === 'AVAILABLE' && !(isToday && r.roomStatus === 'CLEANING')
      ).length,
      CLEANING: isToday
        ? rooms.filter(
            r =>
              r.roomStatus === 'CLEANING' &&
              r.computedStatus !== 'OCCUPIED' &&
              r.computedStatus !== 'OOO'
          ).length
        : 0,
      RESERVED: rooms.filter(r => r.computedStatus === 'RESERVED').length,
      OCCUPIED: rooms.filter(r => r.computedStatus === 'OCCUPIED').length,
      OOO: rooms.filter(r => r.computedStatus === 'OOO').length,
    };
  }, [summary, rooms, isToday]);

  const isServerPaginated = Boolean(onBoardLimitChange);

  // Filtered rooms (when server-paginated, server already filtered & sliced `rooms`)
  const filteredRooms = useMemo(() => {
    if (isServerPaginated) return rooms;
    return rooms.filter(rm => {
      // 1. Status Filter (distinguishes Vacant/Ready vs Under Cleaning cleanly; CLEANING applies to Today)
      const isRoomCleaning =
        isToday &&
        rm.roomStatus === 'CLEANING' &&
        rm.computedStatus !== 'OCCUPIED' &&
        rm.computedStatus !== 'OOO';
      if (activeStatusFilter === 'CLEANING') {
        if (!isRoomCleaning) return false;
      } else if (activeStatusFilter === 'AVAILABLE') {
        if (rm.computedStatus !== 'AVAILABLE' || isRoomCleaning) return false;
      } else if (activeStatusFilter !== 'ALL' && rm.computedStatus !== activeStatusFilter) {
        return false;
      }
      // 2. Search Query (matches roomNumber, guestName, or categoryName)
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesRoom = (rm.roomNumber || '').toLowerCase().includes(query);
        const matchesGuest = (rm.activeReservation?.guest?.fullName || '').toLowerCase().includes(query);
        const matchesCategory = (rm.categoryName || '').toLowerCase().includes(query);
        if (!matchesRoom && !matchesGuest && !matchesCategory) return false;
      }
      return true;
    });
  }, [isServerPaginated, rooms, activeStatusFilter, searchQuery, isToday]);

  // Group rooms by Category (e.g., Deluxe, Standard Single, Suite, Custom Room)
  const groupedByCategory = useMemo(() => {
    const groups: Record<string, { categoryName: string; rooms: OperationsBoardRoom[] }> = {};

    filteredRooms.forEach(rm => {
      const catName = (rm.categoryName || 'Uncategorized').trim();
      const key = catName.toLowerCase();
      if (!groups[key]) {
        groups[key] = {
          categoryName: catName,
          rooms: []
        };
      }
      groups[key].rooms.push(rm);
    });

    return Object.entries(groups).sort(([, a], [, b]) =>
      a.categoryName.localeCompare(b.categoryName)
    );
  }, [filteredRooms]);

  // Slice visible rooms across categories in order for Load More
  const visibleCategoryEntries = useMemo(() => {
    let remaining = isServerPaginated ? filteredRooms.length : visibleCount;
    const result: Array<{
      catKey: string;
      categoryName: string;
      allRooms: OperationsBoardRoom[];
      visibleRooms: OperationsBoardRoom[];
    }> = [];

    for (const [catKey, group] of groupedByCategory) {
      if (group.rooms.length === 0) continue;
      if (remaining <= 0) break;
      const slice = group.rooms.slice(0, remaining);
      remaining -= slice.length;
      result.push({
        catKey,
        categoryName: group.categoryName,
        allRooms: group.rooms,
        visibleRooms: slice,
      });
    }
    return result;
  }, [groupedByCategory, visibleCount, isServerPaginated, filteredRooms.length]);

  const totalMatchingCount = isServerPaginated
    ? (filteredTotalCount ?? filteredRooms.length)
    : filteredRooms.length;
  const displayedRoomCount = isServerPaginated
    ? filteredRooms.length
    : Math.min(visibleCount, filteredRooms.length);
  const remainingRoomsCount = Math.max(0, totalMatchingCount - displayedRoomCount);

  if (isLoading && rooms.length === 0) {
    return <RoomBoardSkeleton />;
  }

  if (totalMatchingCount === 0 && activeStatusFilter === 'ALL' && !searchQuery.trim()) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[300px] rounded-2xl bg-[var(--card)] border border-[var(--border)] p-8 text-center">
        <BedDouble className="w-12 h-12 text-[var(--muted-foreground)]/50 mb-3" />
        <h3 className="text-base font-bold text-[var(--foreground)]">No Rooms Found</h3>
        <p className="text-xs text-[var(--muted-foreground)] max-w-sm mt-1 mb-4">
          There are no rooms matching the selected building/floor filters or configured in the database.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sub-bar: Status Filter Pills */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1.5 flex-wrap p-1 rounded-xl bg-[var(--muted)] border border-[var(--border)] text-xs font-bold">
          {(
            isToday
              ? (['ALL', 'AVAILABLE', 'CLEANING', 'RESERVED', 'OCCUPIED', 'OOO'] as const)
              : (['ALL', 'AVAILABLE', 'RESERVED', 'OCCUPIED', 'OOO'] as const)
          ).map(tab => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                if (onStatusFilterChange) {
                  onStatusFilterChange(tab);
                } else {
                  setLocalStatusFilter(tab);
                }
              }}
              className={cn(
                'px-3 py-1 rounded-lg transition-all cursor-pointer',
                activeStatusFilter === tab
                  ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
            >
              {tab === 'ALL' && `All (${statusCounts.ALL})`}
              {tab === 'AVAILABLE' && `Available (${statusCounts.AVAILABLE})`}
              {tab === 'CLEANING' && `Cleaning (${statusCounts.CLEANING})`}
              {tab === 'RESERVED' && `Reserved (${statusCounts.RESERVED})`}
              {tab === 'OCCUPIED' && `Occupied (${statusCounts.OCCUPIED})`}
              {tab === 'OOO' && `OOO (${statusCounts.OOO})`}
            </button>
          ))}
        </div>

        <p className="text-xs font-semibold text-[var(--muted-foreground)]">
          Showing {displayedRoomCount} of {totalMatchingCount} Rooms across {groupedByCategory.length} Categories
        </p>
      </div>

      {/* Top Color Guide Strip */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-3.5 py-2 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[11px] font-medium text-[var(--muted-foreground)]">
        <span className="font-bold text-[var(--foreground)] uppercase tracking-wider text-[10px]">
          Color Guide:
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-200 dark:bg-emerald-900/60 border border-emerald-500" />
          <span className="text-[var(--foreground)]">Available</span> (Ready)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[var(--primary)]/25 border border-[var(--primary)]" />
          <span className="text-[var(--foreground)]">Occupied</span> (In-House)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-amber-200 dark:bg-amber-900/60 border border-amber-500" />
          <span className="text-[var(--foreground)]">Reserved</span> (Arrival)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-orange-200 dark:bg-orange-900/60 border border-orange-500" />
          <span className="text-[var(--foreground)]">Cleaning</span> (Turnover)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-rose-200 dark:bg-rose-900/60 border border-rose-500" />
          <span className="text-[var(--foreground)]">Overstay / OOO</span>
        </span>
      </div>

      {/* Category Sections */}
      {groupedByCategory.length === 0 ? (
        <div className="p-8 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card)] text-center text-xs text-[var(--muted-foreground)]">
          No rooms match the current filter criteria.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleCategoryEntries.map(({ catKey, categoryName, allRooms: catRooms, visibleRooms }) => {
            const isCollapsed = !!collapsedCategories[catKey];
            const cleaningCount = isToday
              ? catRooms.filter(
                  r =>
                    r.roomStatus === 'CLEANING' &&
                    r.computedStatus !== 'OCCUPIED' &&
                    r.computedStatus !== 'OOO'
                ).length
              : 0;
            const availCount = catRooms.filter(
              r => r.computedStatus === 'AVAILABLE' && !(isToday && r.roomStatus === 'CLEANING')
            ).length;
            const occupiedCount = catRooms.filter(r => r.computedStatus === 'OCCUPIED').length;
            const reservedCount = catRooms.filter(r => r.computedStatus === 'RESERVED').length;
            const oooCount = catRooms.filter(r => r.computedStatus === 'OOO').length;

            return (
              <div
                key={catKey}
                className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden shadow-xs"
              >
                {/* Category Header Bar */}
                <div
                  onClick={() => toggleCategory(catKey)}
                  className="flex items-center justify-between px-4 py-3 bg-[var(--muted)]/40 hover:bg-[var(--muted)]/70 cursor-pointer transition-colors select-none"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="p-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--primary)]">
                      <Layers className="w-4 h-4" />
                    </span>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-[var(--foreground)]">
                        {categoryName}
                      </h3>
                      <span className="text-[11px] font-medium text-[var(--muted-foreground)]">
                        {visibleRooms.length < catRooms.length
                          ? `(showing ${visibleRooms.length} of ${catRooms.length} rooms)`
                          : `(${catRooms.length} room${catRooms.length !== 1 ? 's' : ''})`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="hidden sm:flex items-center gap-2 text-[10px] font-bold">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25">
                        {availCount} Available
                      </span>
                      {cleaningCount > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-orange-500/10 text-orange-700 dark:text-orange-400 border border-orange-500/25">
                          {cleaningCount} Cleaning
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/25">
                        {reservedCount} Reserved
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/25">
                        {occupiedCount} Occupied
                      </span>
                      {oooCount > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-[var(--destructive)]/10 text-[var(--destructive)] border border-[var(--destructive)]/25">
                          {oooCount} OOO
                        </span>
                      )}
                    </div>

                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                      {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </Button>
                  </div>
                </div>

                {/* Category Rooms Grid */}
                {!isCollapsed && (
                  <div className="p-4">
                    <div
                      className={cn(
                        'grid gap-3',
                        cardSize === 'mini'
                          ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7'
                          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                      )}
                    >
                      {visibleRooms.map(rm => (
                        <RoomCard
                          key={rm.id}
                          room={rm}
                          cardSize={cardSize}
                          isToday={isToday}
                          onQuickBook={onQuickBook}
                          onCheckIn={onCheckIn}
                          onCheckOut={onCheckOut}
                          onOpenFolio={onOpenFolio}
                          onMarkCleaning={onMarkCleaning}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Load More Footer */}
      {totalMatchingCount > ROOM_BOARD_STEP && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-2xs">
          <span className="text-xs text-[var(--muted-foreground)] font-medium">
            Showing <strong className="text-[var(--foreground)]">{displayedRoomCount}</strong> of{' '}
            <strong className="text-[var(--foreground)]">{totalMatchingCount}</strong> rooms
          </span>
          <div className="flex items-center gap-2">
            {remainingRoomsCount > 0 ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (onBoardLimitChange) {
                      onBoardLimitChange((boardLimit ?? ROOM_BOARD_STEP) + ROOM_BOARD_STEP);
                    } else {
                      setVisibleCount(prev => prev + ROOM_BOARD_STEP);
                    }
                  }}
                  className="h-8 px-3 text-xs font-bold rounded-xl gap-1.5 cursor-pointer"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                  Load More (+{Math.min(ROOM_BOARD_STEP, remainingRoomsCount)})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    if (onBoardLimitChange) {
                      onBoardLimitChange(totalMatchingCount);
                    } else {
                      setVisibleCount(filteredRooms.length);
                    }
                  }}
                  className="h-8 px-2.5 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Show All ({totalMatchingCount})
                </Button>
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (onBoardLimitChange) {
                    onBoardLimitChange(ROOM_BOARD_STEP);
                  } else {
                    setVisibleCount(ROOM_BOARD_STEP);
                  }
                }}
                className="h-8 px-2.5 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Show First {ROOM_BOARD_STEP}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
