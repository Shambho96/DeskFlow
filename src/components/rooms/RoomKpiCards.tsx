import React from 'react';
import { BedDouble } from 'lucide-react';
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
  attentionRoomsCount,
  cleaningRoomsCount,
  maintenanceRoomsCount,
  buildings,
  backendFloors,
  totalFloors,
}) => {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {/* Card 1: Total Rooms */}
      <div className="px-4 py-3 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xs transition-all hover:border-[var(--primary)]/40">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[var(--muted-foreground)]">
            Total Rooms
          </span>
          <BedDouble className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
        </div>
        <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
          <span className="text-2xl font-black text-[var(--foreground)] font-mono tracking-tight">
            {totalRoomsCount}
          </span>
          <span className="text-[11px] font-medium text-[var(--muted-foreground)] truncate">
            {buildings.length} Wing{buildings.length !== 1 ? 's' : ''} · {totalFloors ?? backendFloors.length} Floor{(totalFloors ?? backendFloors.length) !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Card 2: Available */}
      <div className="px-4 py-3 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xs transition-all hover:border-emerald-500/40">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[var(--muted-foreground)]">
            Available
          </span>
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/15 shrink-0" />
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono tracking-tight">
            {availableRoomsCount}
          </span>
          <span className="text-[11px] font-medium text-[var(--muted-foreground)] truncate">
            Ready for check-in
          </span>
        </div>
      </div>

      {/* Card 3: Occupied */}
      <div className="px-4 py-3 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xs transition-all hover:border-sky-500/40">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[var(--muted-foreground)]">
            Occupied
          </span>
          <span className="w-2.5 h-2.5 rounded-full bg-sky-500 ring-4 ring-sky-500/15 shrink-0" />
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-2xl font-black text-sky-600 dark:text-sky-400 font-mono tracking-tight">
            {occupiedRoomsCount}
          </span>
          <span className="text-[11px] font-medium text-[var(--muted-foreground)] truncate">
            In-house guests
          </span>
        </div>
      </div>

      {/* Card 4: Attention */}
      <div className="px-4 py-3 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xs transition-all hover:border-amber-500/40">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[var(--muted-foreground)]">
            Attention
          </span>
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 ring-4 ring-amber-500/15 shrink-0" />
        </div>
        <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
          <span className="text-2xl font-black text-rose-600 dark:text-rose-400 font-mono tracking-tight">
            {attentionRoomsCount}
          </span>
          <span className="text-[11px] font-medium text-[var(--muted-foreground)] truncate">
            {cleaningRoomsCount} Cleaning · {maintenanceRoomsCount} Maintenance
          </span>
        </div>
      </div>
    </div>
  );
};
