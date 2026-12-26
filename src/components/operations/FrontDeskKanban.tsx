import React, { useState, useMemo } from 'react';
import {
  LogIn,
  LogOut,
  User,
  Phone,
  FileText,
  Key,
  CheckCircle2,
  Sparkles,
  RotateCcw,
  ChevronDown,
  Search,
  X
} from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';
import { Button } from '../ui/Button';
import { KanbanBoardSkeleton } from '../skeletons';
import { getBookingSourceBadge } from './bookingSourceBadge';
import type { OperationsKanbanPayload, ReservationRecord } from '../../types/operations';

interface FrontDeskKanbanProps {
  kanban?: OperationsKanbanPayload;
  searchQuery?: string;
  onCheckIn: (reservation: ReservationRecord) => void;
  onCheckOut: (reservation: ReservationRecord) => void;
  onRevertCheckOut: (reservation: ReservationRecord) => void;
  onOpenFolio: (reservation: ReservationRecord) => void;
  isLoading?: boolean;
}

const KANBAN_COL_STEP = 5;

export const FrontDeskKanban: React.FC<FrontDeskKanbanProps> = ({
  kanban,
  searchQuery: externalSearchQuery,
  onCheckIn,
  onCheckOut,
  onRevertCheckOut,
  onOpenFolio,
  isLoading
}) => {
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const isSearchControlled = externalSearchQuery !== undefined;
  const searchQuery = isSearchControlled ? externalSearchQuery : localSearchQuery;
  const [colLimits, setColLimits] = useState<Record<string, number>>({
    arrivals: KANBAN_COL_STEP,
    inHouse: KANBAN_COL_STEP,
    departures: KANBAN_COL_STEP,
    settled: KANBAN_COL_STEP,
  });

  const arrivals = useMemo(() => kanban?.arrivals || [], [kanban?.arrivals]);
  const inHouse = useMemo(() => kanban?.inHouse || [], [kanban?.inHouse]);
  const departures = useMemo(() => kanban?.departures || [], [kanban?.departures]);
  const settled = useMemo(() => kanban?.settled || [], [kanban?.settled]);

  const trimmedQuery = searchQuery.trim().toLowerCase();

  const matchesSearch = (res: ReservationRecord) => {
    if (!trimmedQuery) return true;
    return (
      (res.guest?.fullName || '').toLowerCase().includes(trimmedQuery) ||
      (res.guest?.phone || '').toLowerCase().includes(trimmedQuery) ||
      (res.roomNumber || '').toLowerCase().includes(trimmedQuery) ||
      (res.reservationCode || '').toLowerCase().includes(trimmedQuery) ||
      (res.categoryName || '').toLowerCase().includes(trimmedQuery)
    );
  };

  const filteredArrivals = useMemo(
    () => (trimmedQuery ? arrivals.filter(matchesSearch) : arrivals),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [arrivals, trimmedQuery]
  );
  const filteredInHouse = useMemo(
    () => (trimmedQuery ? inHouse.filter(matchesSearch) : inHouse),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inHouse, trimmedQuery]
  );
  const filteredDepartures = useMemo(
    () => (trimmedQuery ? departures.filter(matchesSearch) : departures),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [departures, trimmedQuery]
  );
  const filteredSettled = useMemo(
    () => (trimmedQuery ? settled.filter(matchesSearch) : settled),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settled, trimmedQuery]
  );

  if (isLoading && arrivals.length === 0 && inHouse.length === 0 && departures.length === 0 && settled.length === 0) {
    return <KanbanBoardSkeleton />;
  }

  const handleDragStart = (e: React.DragEvent, id: number) => {
    e.dataTransfer.setData('text/plain', String(id));
    setDraggingId(id);
  };

  const handleDragOver = (e: React.DragEvent, columnKey: string) => {
    e.preventDefault();
    setDragOverCol(columnKey);
  };

  const handleDragLeave = () => {
    setDragOverCol(null);
  };

  const handleDrop = (e: React.DragEvent, targetColumn: 'inHouse' | 'departures' | 'settled') => {
    e.preventDefault();
    setDragOverCol(null);
    const idStr = e.dataTransfer.getData('text/plain');
    const resId = Number(idStr);
    if (!resId) return;

    if (targetColumn === 'inHouse') {
      const arrival = arrivals.find(r => r.id === resId);
      if (arrival) {
        onCheckIn(arrival);
      } else {
        const checkedOut = settled.find(r => r.id === resId);
        if (checkedOut) {
          onRevertCheckOut(checkedOut);
        }
      }
    } else if (targetColumn === 'settled') {
      const match = inHouse.find(r => r.id === resId) || departures.find(r => r.id === resId);
      if (match) {
        onCheckOut(match);
      }
    } else if (targetColumn === 'departures') {
      const match = inHouse.find(r => r.id === resId) || departures.find(r => r.id === resId);
      if (match) {
        onOpenFolio(match);
      }
    }
    setDraggingId(null);
  };

  const renderCard = (res: ReservationRecord, columnType: 'arrivals' | 'inHouse' | 'departures' | 'settled') => {
    const sourceBadge = getBookingSourceBadge(res.bookingSource);

    return (
      <div
        key={res.id}
        draggable
        onDragStart={e => handleDragStart(e, res.id)}
        className={cn(
          'p-3.5 rounded-xl border bg-[var(--card)] shadow-xs transition-all duration-150 select-none cursor-grab active:cursor-grabbing hover:shadow-md hover:border-[var(--primary)]/50',
          draggingId === res.id && 'opacity-40 scale-95'
        )}
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="font-black text-sm text-[var(--foreground)]">
              Room {res.roomNumber || '—'}
            </span>
            <span className={cn('px-1.5 py-0.5 rounded text-[9px] font-bold border', sourceBadge.className)}>
              {sourceBadge.label}
            </span>
            {res.isOverstay && (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-600 text-white">
                OVERSTAY
              </span>
            )}
          </div>
          <span className="text-[10px] font-mono text-[var(--muted-foreground)]">
            #{res.reservationCode}
          </span>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-bold text-[var(--foreground)] flex items-center gap-1.5 truncate">
            <User className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
            <span className="truncate">{res.guest.fullName}</span>
          </p>
          <p className="text-[11px] text-[var(--muted-foreground)] flex items-center gap-1.5">
            <Phone className="w-3 h-3 shrink-0" />
            <span>{res.guest.phone}</span>
          </p>
        </div>

        <div className="mt-2.5 pt-2 border-t border-[var(--border)] flex items-center justify-between text-[11px]">
          <span className="text-[var(--muted-foreground)]">
            {res.checkInDate} → {res.checkOutDate}
          </span>
          {res.balanceDue > 0 ? (
            <span className="font-bold text-[var(--destructive)]">
              Due: {formatCurrency(res.balanceDue)}
            </span>
          ) : (
            <span className="font-semibold text-[var(--primary)]">
              Paid
            </span>
          )}
        </div>

        {/* Action Buttons */}
        <div className="mt-3 flex items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onOpenFolio(res)}
            className="h-7 px-2 text-[10px] font-semibold gap-1"
          >
            <FileText className="w-3.5 h-3.5 text-[var(--muted-foreground)]" /> Folio
          </Button>

          {columnType === 'arrivals' && (
            <Button
              size="sm"
              onClick={() => onCheckIn(res)}
              className="flex-1 h-7 text-[10px] font-bold bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] gap-1 shadow-xs"
            >
              <Key className="w-3 h-3" /> {res.roomId ? 'Check-In' : 'Assign & Check-In'}
            </Button>
          )}

          {columnType === 'inHouse' && (
            <Button
              size="sm"
              onClick={() => onCheckOut(res)}
              className="flex-1 h-7 text-[10px] font-bold bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] gap-1 shadow-xs cursor-pointer"
            >
              <LogOut className="w-3 h-3" /> Check-Out
            </Button>
          )}

          {columnType === 'departures' && res.status === 'CHECKED_IN' && (
            <Button
              size="sm"
              onClick={() => onCheckOut(res)}
              className="flex-1 h-7 text-[10px] font-bold bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] gap-1 shadow-xs cursor-pointer"
            >
              <LogOut className="w-3 h-3" /> Check-Out
            </Button>
          )}

          {columnType === 'settled' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onRevertCheckOut(res)}
              className="flex-1 h-7 text-[10px] font-bold border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 gap-1 cursor-pointer"
              title="Revert Check-Out back to In-House (asks confirmation)"
            >
              <RotateCcw className="w-3 h-3" /> Move to Check-In
            </Button>
          )}
        </div>
      </div>
    );
  };

  const columns = [
    {
      key: 'arrivals',
      title: 'Arrivals Expected',
      icon: LogIn,
      items: filteredArrivals,
      headerClass: 'border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]',
      badgeClass: 'bg-[var(--primary)] text-[var(--primary-foreground)]',
      dropTarget: false
    },
    {
      key: 'inHouse',
      title: 'In-House Guests',
      icon: Key,
      items: filteredInHouse,
      headerClass: 'border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]',
      badgeClass: 'bg-[var(--secondary)] text-[var(--secondary-foreground)]',
      dropTarget: true
    },
    {
      key: 'departures',
      title: 'Departures Today',
      icon: LogOut,
      items: filteredDepartures,
      headerClass: 'border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]',
      badgeClass: 'bg-[var(--primary)] text-[var(--primary-foreground)]',
      dropTarget: true
    },
    {
      key: 'settled',
      title: 'Settled / Checked-Out',
      icon: CheckCircle2,
      items: filteredSettled,
      headerClass: 'border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)]',
      badgeClass: 'bg-[var(--muted)] text-[var(--foreground)]',
      dropTarget: true
    }
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <p className="text-xs text-[var(--muted-foreground)] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
          Drag guests between columns (or use buttons) to Check-In, Check-Out, or Move Checked-Out back to In-House (all ask for confirmation).
        </p>

        {!isSearchControlled && (
          <div className="relative w-full sm:w-72 shrink-0">
            <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={localSearchQuery}
              onChange={e => setLocalSearchQuery(e.target.value)}
              placeholder="Search guest, phone, room #, code..."
              aria-label="Search kanban guests"
              className="w-full h-9 pl-8 pr-8 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:border-[var(--primary)] transition-colors"
            />
            {localSearchQuery && (
              <button
                type="button"
                onClick={() => setLocalSearchQuery('')}
                aria-label="Clear kanban search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {columns.map(col => {
          const Icon = col.icon;
          const isOver = dragOverCol === col.key;

          return (
            <div
              key={col.key}
              onDragOver={col.dropTarget ? e => handleDragOver(e, col.key) : undefined}
              onDragLeave={col.dropTarget ? handleDragLeave : undefined}
              onDrop={col.dropTarget ? e => handleDrop(e, col.key as any) : undefined}
              className={cn(
                'flex flex-col rounded-2xl border bg-[var(--muted)]/40 p-3 min-h-[450px] transition-all',
                isOver ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/20 bg-[var(--primary)]/[0.04]' : 'border-[var(--border)]'
              )}
            >
              {/* Column Header */}
              <div className={cn('flex items-center justify-between p-2.5 rounded-xl border mb-3', col.headerClass)}>
                <div className="flex items-center gap-2">
                  <Icon className="w-4 h-4" />
                  <h3 className="text-xs font-bold tracking-tight">{col.title}</h3>
                </div>
                <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-extrabold', col.badgeClass)}>
                  {col.items.length}
                </span>
              </div>

              {/* Column Cards (5 per column with Load More) */}
              <div className="flex-1 space-y-2.5 overflow-y-auto">
                {col.items.length === 0 ? (
                  <div className="h-32 flex flex-col items-center justify-center border border-dashed border-[var(--border)] rounded-xl text-center p-3 text-[var(--muted-foreground)]">
                    <p className="text-xs font-semibold">No guests</p>
                    <p className="text-[10px] mt-0.5">
                      {trimmedQuery ? 'No matching guests for this search' : 'Nothing scheduled for this date'}
                    </p>
                  </div>
                ) : (
                  <>
                    {col.items.slice(0, colLimits[col.key] ?? KANBAN_COL_STEP).map(res => renderCard(res, col.key as any))}
                    {col.items.length > (colLimits[col.key] ?? KANBAN_COL_STEP) && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setColLimits(prev => ({
                            ...prev,
                            [col.key]: (prev[col.key] ?? KANBAN_COL_STEP) + KANBAN_COL_STEP,
                          }))
                        }
                        className="w-full h-8 text-xs font-bold rounded-xl gap-1.5 bg-[var(--card)] cursor-pointer"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                        Load More ({col.items.length - (colLimits[col.key] ?? KANBAN_COL_STEP)} more)
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
