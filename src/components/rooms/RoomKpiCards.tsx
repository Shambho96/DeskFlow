import React from 'react';
import { getRoomStatusTheme } from '../../lib/roomStatusTheme';
import type { BackendBuilding, BackendFloor } from '../../types/hotel';

interface RoomKpiCardsProps {
  totalRoomsCount: number;
  availableRoomsCount: number;
  occupiedRoomsCount: number;
  attentionRoomsCount: number;
  cleaningRoomsCount: number;
  maintenanceRoomsCount: number;
  buildings: BackendBuilding[];
  backendFloors: BackendFloor[];
  totalFloors?: number;
}

export const RoomKpiCards: React.FC<RoomKpiCardsProps> = ({
  totalRoomsCount,
  availableRoomsCount,
  occupiedRoomsCount,
  cleaningRoomsCount,
  maintenanceRoomsCount,
  buildings,
  backendFloors,
  totalFloors,
}) => {
  const floorCount = totalFloors ?? backendFloors.length;

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 py-1 text-xs font-medium text-[var(--muted-foreground)]">
      <span className="inline-flex items-center gap-2 text-[var(--foreground)] font-semibold tabular-nums">
        {totalRoomsCount} Rooms
        <span className="font-normal text-[var(--muted-foreground)]">
          ({buildings.length} Wing{buildings.length !== 1 ? 's' : ''} · {floorCount} Floor{floorCount !== 1 ? 's' : ''})
        </span>
      </span>

      <span className="inline-flex items-center gap-1.5 tabular-nums">
        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${getRoomStatusTheme('AVAILABLE').dot}`} />
        <span>Available ({availableRoomsCount})</span>
      </span>

      <span className="inline-flex items-center gap-1.5 tabular-nums">
        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${getRoomStatusTheme('OCCUPIED').dot}`} />
        <span>Occupied ({occupiedRoomsCount})</span>
      </span>

      <span className="inline-flex items-center gap-1.5 tabular-nums">
        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${getRoomStatusTheme('CLEANING').dot}`} />
        <span>Cleaning ({cleaningRoomsCount})</span>
      </span>

      <span className="inline-flex items-center gap-1.5 tabular-nums">
        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${getRoomStatusTheme('MAINTENANCE').dot}`} />
        <span>Maintenance ({maintenanceRoomsCount})</span>
      </span>
    </div>
  );
};
