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

interface RoomReservationBoardProps {
  rooms: OperationsBoardRoom[];
  floors: Array<{ id: number; name: string; floorNumber?: number | null }>;
  cardSize: 'compact' | 'mini';
  searchQuery: string;
  onQuickBook: (roomNumber: string) => void;
  onCheckIn: (reservationId: number) => void;
  onCheckOut: (reservationId: number) => void;
  onOpenFolio: (reservation: ReservationRecord) => void;
  isLoading?: boolean;
}

export const RoomReservationBoard: React.FC<RoomReservationBoardProps> = ({
  rooms,
  floors: _floors,
  cardSize,
  searchQuery,
  onQuickBook,
  onCheckIn,
  onCheckOut,
  onOpenFolio,
  isLoading
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AVAILABLE' | 'RESERVED' | 'OCCUPIED'>('ALL');
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});

  const toggleCategory = (catKey: string) => {
    setCollapsedCategories(prev => ({
      ...prev,
      [catKey]: !prev[catKey]
    }));
  };

  const statusCounts = useMemo(() => {
    return {
      ALL: rooms.length,
      AVAILABLE: rooms.filter(r => r.computedStatus === 'AVAILABLE').length,
      RESERVED: rooms.filter(r => r.computedStatus === 'RESERVED').length,
      OCCUPIED: rooms.filter(r => r.computedStatus === 'OCCUPIED').length,
    };
  }, [rooms]);

  // Filtered rooms
  const filteredRooms = useMemo(() => {
    return rooms.filter(rm => {
      // 1. Status Filter
      if (statusFilter !== 'ALL' && rm.computedStatus !== statusFilter) {
        return false;
      }
      // 2. Search Query (matches roomNumber, guestName, or categoryName)
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesRoom = rm.roomNumber.toLowerCase().includes(query);
        const matchesGuest = rm.activeReservation?.guest?.fullName.toLowerCase().includes(query);
        const matchesCategory = rm.categoryName.toLowerCase().includes(query);
        if (!matchesRoom && !matchesGuest && !matchesCategory) return false;
      }
      return true;
    });
  }, [rooms, statusFilter, searchQuery]);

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
      {/* Sub-bar: Status Filter Pills */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--muted)] border border-[var(--border)] text-xs font-bold">
          {(['ALL', 'AVAILABLE', 'RESERVED', 'OCCUPIED'] as const).map(tab => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={cn(
                'px-3 py-1 rounded-lg transition-all',
                statusFilter === tab
                  ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
            >
              {tab === 'ALL' && `All (${statusCounts.ALL})`}
              {tab === 'AVAILABLE' && `Available (${statusCounts.AVAILABLE})`}
              {tab === 'RESERVED' && `Reserved (${statusCounts.RESERVED})`}
              {tab === 'OCCUPIED' && `Occupied (${statusCounts.OCCUPIED})`}
            </button>
          ))}
        </div>

        <p className="text-xs font-semibold text-[var(--muted-foreground)]">
          Showing {filteredRooms.length} of {rooms.length} Rooms across {groupedByCategory.length} Categories
        </p>
      </div>

      {/* Category Sections */}
      {groupedByCategory.length === 0 ? (
        <div className="p-8 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card)] text-center text-xs text-[var(--muted-foreground)]">
          No rooms match the current filter criteria.
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByCategory.map(([catKey, group]) => {
            const isCollapsed = !!collapsedCategories[catKey];
            const catRooms = group.rooms;
            const availCount = catRooms.filter(r => r.computedStatus === 'AVAILABLE').length;
            const occupiedCount = catRooms.filter(r => r.computedStatus === 'OCCUPIED').length;
            const reservedCount = catRooms.filter(r => r.computedStatus === 'RESERVED').length;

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
                        {group.categoryName}
                      </h3>
                      <span className="text-[11px] font-medium text-[var(--muted-foreground)]">
                        ({catRooms.length} room{catRooms.length !== 1 ? 's' : ''})
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="hidden sm:flex items-center gap-2 text-[10px] font-bold">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25">
                        {availCount} Available
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/25">
                        {reservedCount} Reserved
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/25">
                        {occupiedCount} Occupied
                      </span>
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
                          ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8'
                          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                      )}
                    >
                      {catRooms.map(rm => (
                        <RoomCard
                          key={rm.id}
                          room={rm}
                          cardSize={cardSize}
                          onQuickBook={onQuickBook}
                          onCheckIn={onCheckIn}
                          onCheckOut={onCheckOut}
                          onOpenFolio={onOpenFolio}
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
    </div>
  );
};
