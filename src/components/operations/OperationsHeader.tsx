import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Maximize2,
  Minimize2,
  Plus,
  Layers,
  Building2,
  BedDouble,
  Calendar,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../ui/Select';
import { cn } from '../../lib/utils';
import { addDaysToIsoDate, getTodayIsoDate, parseLocalIsoDate } from '../../lib/bookingValidation';
import type { OccupancySummary } from '../../types/operations';

export type BoardRoomStatusFilter = 'ALL' | 'AVAILABLE' | 'CLEANING' | 'RESERVED' | 'OCCUPIED' | 'OOO';

interface OperationsHeaderProps {
  isExpanded: boolean;
  onToggleExpand: () => void;
  onOpenNewBooking: () => void;
}

export const OperationsHeader: React.FC<OperationsHeaderProps> = ({
  isExpanded,
  onToggleExpand,
  onOpenNewBooking,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
      {/* Left: Page Identity */}
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[var(--foreground)] flex items-center gap-2">
          <BedDouble className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--primary)] shrink-0" />
          <span className="truncate">Hotel Operations</span>
        </h1>
        <p className="text-xs text-[var(--muted-foreground)] mt-0.5 truncate">
          Daily front-desk workspace: rooms, reservations, check-in/out &amp; housekeeping
        </p>
      </div>

      {/* Right: Global Actions */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <Button
          variant="outline"
          size="sm"
          onClick={onToggleExpand}
          className="h-9 px-3 gap-1.5 text-xs font-semibold rounded-xl cursor-pointer"
          title={isExpanded ? 'Exit Fullscreen' : 'Enter Fullscreen Command Mode'}
        >
          {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{isExpanded ? 'Normal' : 'Fullscreen'}</span>
        </Button>

        <Button
          size="sm"
          onClick={onOpenNewBooking}
          className="h-9 px-3.5 text-xs font-bold bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 gap-1.5 rounded-xl shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Booking</span>
        </Button>
      </div>
    </div>
  );
};

interface OperationsDateFilterBarProps {
  mode: 'single' | 'range';
  contextLabel: string;
  selectedDate: string;
  onDateChange: (dateStr: string) => void;
  fromDate?: string;
  toDate?: string;
  onRangeChange?: (fromDate: string, toDate: string) => void;
}

const formatDisplayDate = (iso: string): string => {
  const dt = parseLocalIsoDate(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return `${dt.getDate()} ${dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`;
};

export const OperationsDateFilterBar: React.FC<OperationsDateFilterBarProps> = ({
  mode,
  contextLabel,
  selectedDate,
  onDateChange,
  fromDate = selectedDate,
  toDate = addDaysToIsoDate(selectedDate, 6),
  onRangeChange,
}) => {
  const todayStr = getTodayIsoDate();
  const yesterdayStr = addDaysToIsoDate(todayStr, -1);
  const tomorrowStr = addDaysToIsoDate(todayStr, 1);

  if (mode === 'range' && onRangeChange) {
    const s = parseLocalIsoDate(fromDate);
    const e = parseLocalIsoDate(toDate);
    const spanDays =
      Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())
        ? 7
        : Math.max(1, Math.min(60, Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1));

    const stepWindow = (delta: number) => {
      const nextFrom = addDaysToIsoDate(fromDate, delta * spanDays);
      const nextTo = addDaysToIsoDate(nextFrom, Math.max(0, spanDays - 1));
      onRangeChange(nextFrom, nextTo);
    };

    const jumpToday = () => {
      onRangeChange(todayStr, addDaysToIsoDate(todayStr, Math.max(0, spanDays - 1)));
    };

    return (
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 px-3 py-2 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xs">
        <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
          <Calendar className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
          <span className="font-bold text-[var(--foreground)]">{contextLabel}</span>
          <span>·</span>
          <span className="font-medium">
            {formatDisplayDate(fromDate)} — {formatDisplayDate(toDate)}
          </span>
          <span className="px-1.5 py-0.5 rounded-md bg-[var(--primary)]/10 text-[var(--primary)] font-mono text-[10px] font-bold">
            {spanDays} {spanDays === 1 ? 'day' : 'days'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl bg-[var(--background)] border border-[var(--border)] text-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">From</span>
            <input
              type="date"
              value={fromDate}
              onChange={e => {
                if (e.target.value) onRangeChange(e.target.value, toDate);
              }}
              className="h-6 bg-transparent border-none text-xs font-bold text-[var(--foreground)] focus:outline-none cursor-pointer"
              aria-label="Tape chart from date"
            />
            <span className="text-[var(--muted-foreground)] font-bold">—</span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">To</span>
            <input
              type="date"
              value={toDate}
              min={fromDate}
              max={addDaysToIsoDate(fromDate, 59)}
              onChange={e => {
                if (e.target.value) onRangeChange(fromDate, e.target.value);
              }}
              className="h-6 bg-transparent border-none text-xs font-bold text-[var(--foreground)] focus:outline-none cursor-pointer"
              aria-label="Tape chart to date"
            />
          </div>

          <div className="inline-flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => stepWindow(-1)}
              className="h-8 px-2.5 text-xs font-semibold rounded-xl cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5 mr-0.5" /> Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={jumpToday}
              className="h-8 px-2.5 text-xs font-bold rounded-xl text-[var(--primary)] cursor-pointer"
            >
              Today
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => stepWindow(1)}
              className="h-8 px-2.5 text-xs font-semibold rounded-xl cursor-pointer"
            >
              Next <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3 py-2 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xs">
      <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
        <Calendar className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
        <span className="font-bold text-[var(--foreground)]">{contextLabel}</span>
        <span>·</span>
        <span className="font-medium">{formatDisplayDate(selectedDate)}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center h-8 bg-[var(--background)] px-1 rounded-xl border border-[var(--border)]">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDateChange(addDaysToIsoDate(selectedDate, -1))}
            className="h-6 w-6 p-0 rounded-lg cursor-pointer"
            title="Previous Day"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </Button>
          <input
            type="date"
            value={selectedDate}
            onChange={e => {
              if (e.target.value) onDateChange(e.target.value);
            }}
            className="h-6 bg-transparent border-none text-xs font-bold text-[var(--foreground)] px-1.5 focus:outline-none cursor-pointer"
            aria-label="Operations date filter"
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDateChange(addDaysToIsoDate(selectedDate, 1))}
            className="h-6 w-6 p-0 rounded-lg cursor-pointer"
            title="Next Day"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>

        <div className="inline-flex items-center h-8 p-0.5 rounded-xl bg-[var(--muted)] border border-[var(--border)]">
          {[
            { label: 'Yesterday', value: yesterdayStr },
            { label: 'Today', value: todayStr },
            { label: 'Tomorrow', value: tomorrowStr },
          ].map(item => {
            const isActive = selectedDate === item.value;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onDateChange(item.value)}
                className={cn(
                  'px-2.5 h-full text-[11px] font-bold rounded-lg transition-all cursor-pointer',
                  isActive
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-2xs'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface OperationsFilterBarProps {
  buildings: Array<{ id: number; name: string }>;
  floors: Array<{ id: number; name: string; floorNumber?: number | null }>;
  selectedBuildingId: string;
  onBuildingChange: (bId: string) => void;
  selectedFloorId: string;
  onFloorChange: (fId: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  cardSize: 'compact' | 'mini';
  onCardSizeChange: (size: 'compact' | 'mini') => void;
  statusFilter: BoardRoomStatusFilter;
  onStatusFilterChange: (status: BoardRoomStatusFilter) => void;
  summary?: OccupancySummary;
  vacantReadyCount?: number;
  cleaningCount?: number;
  visibleCount: number;
  totalCount: number;
}

export const OperationsFilterBar: React.FC<OperationsFilterBarProps> = ({
  buildings,
  floors,
  selectedBuildingId,
  onBuildingChange,
  selectedFloorId,
  onFloorChange,
  searchQuery,
  onSearchChange,
  cardSize,
  onCardSizeChange,
  statusFilter,
  onStatusFilterChange,
  summary,
  vacantReadyCount,
  cleaningCount = 0,
  visibleCount,
  totalCount,
}) => {
  const statusPills: Array<{
    id: BoardRoomStatusFilter;
    label: string;
    count: number;
    dotClass?: string;
    activeClass: string;
  }> = [
    {
      id: 'ALL',
      label: 'All Statuses',
      count: summary?.totalRooms ?? totalCount,
      activeClass: 'bg-[var(--foreground)] text-[var(--background)] border-[var(--foreground)]',
    },
    {
      id: 'AVAILABLE',
      label: 'Vacant / Ready',
      count: vacantReadyCount ?? Math.max(0, (summary?.availableRooms ?? 0) - cleaningCount),
      dotClass: 'bg-emerald-500',
      activeClass: 'bg-emerald-600 text-white border-emerald-600',
    },
    {
      id: 'CLEANING',
      label: 'Under Cleaning',
      count: cleaningCount,
      dotClass: 'bg-orange-500',
      activeClass: 'bg-orange-600 text-white border-orange-600',
    },
    {
      id: 'RESERVED',
      label: 'Arrivals Expected',
      count: summary?.reservedRooms ?? 0,
      dotClass: 'bg-amber-500',
      activeClass: 'bg-amber-600 text-white border-amber-600',
    },
    {
      id: 'OCCUPIED',
      label: 'In-House',
      count: summary?.occupiedRooms ?? 0,
      dotClass: 'bg-sky-500',
      activeClass: 'bg-sky-600 text-white border-sky-600',
    },
    {
      id: 'OOO',
      label: 'OOO / Maint.',
      count: summary?.oooRooms ?? 0,
      dotClass: 'bg-rose-500',
      activeClass: 'bg-rose-600 text-white border-rose-600',
    },
  ];

  return (
    <div className="p-2.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-xs">
      {/* Single Compact Filter Row: Search + Buildings + Floors + Status Dropdown (Left) · Count + Occupancy + Card View (Right) */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap flex-1">
          <div className="relative w-full sm:w-48">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <Input
              placeholder="Search Room, Guest..."
              value={searchQuery}
              onChange={e => onSearchChange(e.target.value)}
              className="h-8 pl-8 text-xs rounded-xl bg-[var(--background)]"
            />
          </div>

          <div className="w-40">
            <Select value={selectedBuildingId} onValueChange={onBuildingChange}>
              <SelectTrigger className="h-8 text-xs font-semibold rounded-xl bg-[var(--background)]">
                <Building2 className="w-3.5 h-3.5 mr-1 text-[var(--primary)] shrink-0" />
                <SelectValue placeholder="All Buildings" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Buildings</SelectItem>
                {buildings.map(b => (
                  <SelectItem key={b.id} value={String(b.id)}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-36">
            <Select value={selectedFloorId} onValueChange={onFloorChange}>
              <SelectTrigger className="h-8 text-xs font-semibold rounded-xl bg-[var(--background)]">
                <Layers className="w-3.5 h-3.5 mr-1 text-[var(--primary)] shrink-0" />
                <SelectValue placeholder="All Floors" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Floors</SelectItem>
                {floors.map(f => (
                  <SelectItem key={f.id} value={String(f.id)}>
                    {f.name || `Floor ${f.floorNumber}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Status Filter Dropdown beside All Floors */}
          <div className="w-48">
            <Select
              value={statusFilter}
              onValueChange={val => onStatusFilterChange(val as BoardRoomStatusFilter)}
            >
              <SelectTrigger className="h-8 text-xs font-semibold rounded-xl bg-[var(--background)]">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                {statusPills.map(pill => (
                  <SelectItem key={pill.id} value={pill.id}>
                    <span className="inline-flex items-center gap-1.5">
                      {pill.dotClass && (
                        <span className={cn('w-2 h-2 rounded-full shrink-0', pill.dotClass)} />
                      )}
                      <span>
                        {pill.label} ({pill.count})
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center justify-between xl:justify-end gap-2.5 shrink-0 flex-wrap">
          <span className="text-[11px] font-semibold text-[var(--muted-foreground)] whitespace-nowrap">
            Showing <strong className="text-[var(--foreground)]">{visibleCount}</strong> of {totalCount}
          </span>

          {summary && (
            <span className="px-2.5 py-1 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20 text-[11px] font-extrabold font-mono whitespace-nowrap">
              {summary.occupancyPercentage.toFixed(0)}% Occ.
            </span>
          )}

          <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--muted)] border border-[var(--border)] text-[11px] font-bold h-8">
            <button
              type="button"
              onClick={() => onCardSizeChange('compact')}
              className={cn(
                'px-2.5 h-full rounded-lg transition-all cursor-pointer',
                cardSize === 'compact'
                  ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
            >
              Compact
            </button>
            <button
              type="button"
              onClick={() => onCardSizeChange('mini')}
              className={cn(
                'px-2.5 h-full rounded-lg transition-all cursor-pointer',
                cardSize === 'mini'
                  ? 'bg-[var(--card)] text-[var(--foreground)] shadow-xs'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
            >
              Mini
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
