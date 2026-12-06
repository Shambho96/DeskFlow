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
import type { OperationsBoardRoom, ReservationRecord } from '../../types/operations';
import type { BoardRoomStatusFilter } from './OperationsHeader';

interface RoomReservationBoardProps {
  rooms: OperationsBoardRoom[];
  floors: Array<{ id: number; name: string; floorNumber?: number | null }>;
  cardSize: 'compact' | 'mini';
  searchQuery: string;
  statusFilter?: BoardRoomStatusFilter;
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
  floors,
  cardSize,
  searchQuery,
  statusFilter = 'ALL',
  isToday = true,
  onQuickBook,
  onCheckIn,
  onCheckOut,
  onOpenFolio,
  onMarkCleaning,
  isLoading
}) => {
  const [collapsedFloors, setCollapsedFloors] = useState<Record<string, boolean>>({});
  const [visibleCount, setVisibleCount] = useState(ROOM_BOARD_STEP);

  const filterKey = `${searchQuery}|${statusFilter}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setVisibleCount(ROOM_BOARD_STEP);
  }

  const toggleFloor = (floorKey: string) => {
    setCollapsedFloors(prev => ({
      ...prev,
      [floorKey]: !prev[floorKey]
    }));
  };

  // Filtered rooms
  const filteredRooms = useMemo(() => {
    return rooms.filter(rm => {
      // 1. Status Filter (distinguishes Vacant/Ready vs Under Cleaning cleanly; CLEANING applies to Today)
      const isRoomCleaning =
        isToday &&
        rm.roomStatus === 'CLEANING' &&
        rm.computedStatus !== 'OCCUPIED' &&
        rm.computedStatus !== 'OOO';
      if (statusFilter === 'CLEANING') {
        if (!isRoomCleaning) return false;
      } else if (statusFilter === 'AVAILABLE') {
        if (rm.computedStatus !== 'AVAILABLE' || isRoomCleaning) return false;
      } else if (statusFilter !== 'ALL' && rm.computedStatus !== statusFilter) {
        return false;
      }
      // 2. Search Query (matches roomNumber or guestName)
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesRoom = (rm.roomNumber || '').toLowerCase().includes(query);
        const matchesGuest = (rm.activeReservation?.guest?.fullName || '').toLowerCase().includes(query);
        const matchesCategory = (rm.categoryName || '').toLowerCase().includes(query);
        if (!matchesRoom && !matchesGuest && !matchesCategory) return false;
      }
      return true;
    });
  }, [rooms, statusFilter, searchQuery, isToday]);

  // Group rooms by Floor
  const groupedByFloor = useMemo(() => {
    const groups: Record<string, { floorName: string; rooms: OperationsBoardRoom[] }> = {};

    // Initialize with existing floors
    floors.forEach(f => {
      groups[String(f.id)] = {
        floorName: f.name || `Floor ${f.floorNumber || f.id}`,
        rooms: []
      };
    });

    // Bucket filtered rooms
    filteredRooms.forEach(rm => {
      const key = String(rm.floorId || 'default');
      if (!groups[key]) {
        groups[key] = {
          floorName: `Floor ${key}`,
          rooms: []
        };
      }
      groups[key].rooms.push(rm);
    });

    // Filter out floors with 0 rooms if there is a search or status filter active
    if (searchQuery.trim() || statusFilter !== 'ALL') {
      const activeGroups: Record<string, { floorName: string; rooms: OperationsBoardRoom[] }> = {};
      Object.entries(groups).forEach(([key, val]) => {
        if (val.rooms.length > 0) activeGroups[key] = val;
      });
      return activeGroups;
    }

    return groups;
  }, [floors, filteredRooms, searchQuery, statusFilter]);

  // Slice visible rooms across floors in order for Load More
  const visibleFloorEntries = useMemo(() => {
    const entries = Object.entries(groupedByFloor);
    if (filteredRooms.length === 0) {
      return entries.map(([floorKey, group]) => ({
        floorKey,
        floorName: group.floorName,
        allRooms: group.rooms,
        visibleRooms: group.rooms,
      }));
    }

    let remaining = visibleCount;
    const result: Array<{
      floorKey: string;
      floorName: string;
      allRooms: OperationsBoardRoom[];
      visibleRooms: OperationsBoardRoom[];
    }> = [];

    for (const [floorKey, group] of entries) {
      if (group.rooms.length === 0) continue;
      if (remaining <= 0) break;
      const slice = group.rooms.slice(0, remaining);
      remaining -= slice.length;
      result.push({
        floorKey,
        floorName: group.floorName,
        allRooms: group.rooms,
        visibleRooms: slice,
      });
    }
    return result;
  }, [groupedByFloor, filteredRooms.length, visibleCount]);

  const displayedRoomCount = Math.min(visibleCount, filteredRooms.length);
  const remainingRoomsCount = Math.max(0, filteredRooms.length - visibleCount);

  if (isLoading && rooms.length === 0) {
    return <RoomBoardSkeleton />;
  }

  if (rooms.length === 0) {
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
      {/* Floor Sections */}
      <div className="space-y-4">
        {visibleFloorEntries.map(({ floorKey, floorName, allRooms: floorRooms, visibleRooms }) => {
          const isCollapsed = !!collapsedFloors[floorKey];
          const availCount = floorRooms.filter(r => r.computedStatus === 'AVAILABLE').length;
          const occupiedCount = floorRooms.filter(r => r.computedStatus === 'OCCUPIED').length;
          const reservedCount = floorRooms.filter(r => r.computedStatus === 'RESERVED').length;

          return (
            <div
              key={floorKey}
              className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden shadow-xs"
            >
              {/* Floor Header Bar */}
              <div
                onClick={() => toggleFloor(floorKey)}
                className="flex items-center justify-between p-3.5 bg-[var(--muted)]/50 hover:bg-[var(--muted)] cursor-pointer transition-colors select-none"
              >
                <div className="flex items-center gap-2.5">
                  <span className="p-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--primary)]">
                    <Layers className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-[var(--foreground)] flex items-center gap-2">
                      {floorName}
                      <span className="text-[10px] font-normal text-[var(--muted-foreground)]">
                        {visibleRooms.length < floorRooms.length
                          ? `(showing ${visibleRooms.length} of ${floorRooms.length} rooms)`
                          : `(${floorRooms.length} rooms)`}
                      </span>
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="hidden sm:flex items-center gap-2 text-[10px] font-bold">
                    <span className="px-2 py-0.5 rounded-md bg-[var(--primary)]/15 text-[var(--primary)] border border-[var(--primary)]/30">
                      {availCount} Available
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)]">
                      {reservedCount} Reserved
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[var(--muted)] text-[var(--foreground)] border border-[var(--border)]">
                      {occupiedCount} Occupied
                    </span>
                  </div>

                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                    {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </Button>
                </div>
              </div>

              {/* Floor Rooms Grid */}
              {!isCollapsed && (
                <div className="p-4">
                  {visibleRooms.length === 0 ? (
                    <p className="text-xs text-[var(--muted-foreground)] italic py-2">
                      No rooms on this floor match the filter criteria.
                    </p>
                  ) : (
                    <div
                      className={cn(
                        'grid gap-3',
                        cardSize === 'mini'
                          ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8'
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
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Load More Footer */}
      {filteredRooms.length > ROOM_BOARD_STEP && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-2xs">
          <span className="text-xs text-[var(--muted-foreground)] font-medium">
            Showing <strong className="text-[var(--foreground)]">{displayedRoomCount}</strong> of{' '}
            <strong className="text-[var(--foreground)]">{filteredRooms.length}</strong> rooms
          </span>
          <div className="flex items-center gap-2">
            {remainingRoomsCount > 0 ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setVisibleCount(prev => prev + ROOM_BOARD_STEP)}
                  className="h-8 px-3 text-xs font-bold rounded-xl gap-1.5 cursor-pointer"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                  Load More (+{Math.min(ROOM_BOARD_STEP, remainingRoomsCount)})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setVisibleCount(filteredRooms.length)}
                  className="h-8 px-2.5 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Show All ({filteredRooms.length})
                </Button>
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setVisibleCount(ROOM_BOARD_STEP)}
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
