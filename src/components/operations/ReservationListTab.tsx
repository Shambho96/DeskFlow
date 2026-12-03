import React, { useMemo, useState } from 'react';
import {
  Search,
  BedDouble,
  AlertTriangle,
  Tag,
  StickyNote,
  LogIn,
  LogOut,
  Receipt,
  Edit3,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';
import type { BookingSource, ReservationRecord } from '../../types/operations';
import { ReservationDetailsModal } from './ReservationDetailsModal';

type StatusFilter = 'ALL' | 'UNASSIGNED' | 'RESERVED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED';

interface ReservationStats {
  total: number;
  unassigned: number;
  arrivingToday: number;
  checkedIn: number;
}

interface ReservationListTabProps {
  reservations: ReservationRecord[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  stats: ReservationStats;
  statusFilter: StatusFilter;
  onStatusFilterChange: (status: StatusFilter) => void;
  sourceFilter: string;
  onSourceFilterChange: (source: string) => void;
  search: string;
  onSearchChange: (q: string) => void;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  isLoading: boolean;
  error?: Error | null;
  selectedDate?: string;
  showAllDates?: boolean;
  onToggleShowAllDates?: (showAll: boolean) => void;
  onAssignRoom: (reservation: ReservationRecord) => void;
  onEditReservation: (reservation: ReservationRecord) => void;
  onCheckIn: (reservation: ReservationRecord) => void;
  onCheckOut: (reservation: ReservationRecord) => void;
  onOpenFolio: (reservation: ReservationRecord) => void;
}

const SOURCE_BADGE: Record<BookingSource, string> = {
  WALKIN: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/25',
  WEBSITE: 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/25',
  DIRECT: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
  WHATSAPP: 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/25',
  OTHER: 'bg-[var(--muted)] text-[var(--muted-foreground)] border-[var(--border)]',
};

const STATUS_BADGE: Record<string, string> = {
  RESERVED: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25',
  CHECKED_IN: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
  CHECKED_OUT: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/25',
  CANCELLED: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25',
  NO_SHOW: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25',
};

function calcNights(checkIn: string, checkOut: string) {
  const diff = Math.round(
    (new Date(checkOut).getTime() - new Date(checkIn).getTime()) / (1000 * 60 * 60 * 24)
  );
  return Math.max(diff, 1);
}

export const ReservationListTab: React.FC<ReservationListTabProps> = ({
  reservations,
  totalCount,
  page,
  pageSize,
  totalPages,
  stats,
  statusFilter,
  onStatusFilterChange,
  sourceFilter,
  onSourceFilterChange,
  search,
  onSearchChange,
  onPageChange,
  onPageSizeChange,
  isLoading,
  error,
  selectedDate,
  showAllDates = false,
  onToggleShowAllDates,
  onAssignRoom,
  onEditReservation,
  onCheckIn,
  onCheckOut,
  onOpenFolio,
}) => {
  // View Details Dialog State
  const [selectedReservationId, setSelectedReservationId] = useState<number | null>(null);

  const selectedReservation = useMemo(
    () => reservations.find(r => r.id === selectedReservationId) ?? null,
    [reservations, selectedReservationId]
  );

  const openDetailsModal = (res: ReservationRecord) => {
    setSelectedReservationId(res.id);
  };

  const pageNumbers = useMemo(() => {
    const pages: Array<number | 'ellipsis'> = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }
    pages.push(1);
    if (page > 3) pages.push('ellipsis');
    const start = Math.max(2, page - 1);
    const end = Math.min(totalPages - 1, page + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (page < totalPages - 2) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  }, [page, totalPages]);

  const startItem = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(totalCount, page * pageSize);

  return (
    <div className="space-y-4 text-left">
      {/* ─── KPI STRIP ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)]">
          <div className="text-[11px] font-semibold text-[var(--muted-foreground)] uppercase">
            Total Reservations
          </div>
          <div className="text-xl font-bold text-[var(--foreground)] mt-1">{stats.total}</div>
        </div>
        <div
          onClick={() => onStatusFilterChange('UNASSIGNED')}
          className={cn(
            'p-3.5 rounded-2xl border cursor-pointer transition-colors',
            stats.unassigned > 0
              ? 'bg-amber-500/10 border-amber-500/35'
              : 'bg-[var(--card)] border-[var(--border)]'
          )}
        >
          <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 uppercase flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Pending Allotment</span>
          </div>
          <div className="text-xl font-bold text-[var(--foreground)] mt-1">{stats.unassigned}</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)]">
          <div className="text-[11px] font-semibold text-[var(--muted-foreground)] uppercase">
            Arriving Today
          </div>
          <div className="text-xl font-bold text-[var(--foreground)] mt-1">
            {stats.arrivingToday}
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)]">
          <div className="text-[11px] font-semibold text-[var(--muted-foreground)] uppercase">
            In-House (Checked In)
          </div>
          <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {stats.checkedIn}
          </div>
        </div>
      </div>

      {/* ─── FILTER BAR ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {(
            [
              { id: 'ALL', label: `All (${stats.total})` },
              { id: 'UNASSIGNED', label: `Unassigned (${stats.unassigned})` },
              { id: 'RESERVED', label: 'Reserved' },
              { id: 'CHECKED_IN', label: 'Checked In' },
              { id: 'CHECKED_OUT', label: 'Checked Out' },
              { id: 'CANCELLED', label: 'Cancelled' },
            ] as Array<{ id: StatusFilter; label: string }>
          ).map(pill => (
            <button
              key={pill.id}
              type="button"
              onClick={() => onStatusFilterChange(pill.id)}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 cursor-pointer transition-all',
                statusFilter === pill.id
                  ? 'bg-[var(--foreground)] text-[var(--background)]'
                  : 'bg-[var(--card)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {selectedDate && onToggleShowAllDates && (
            <button
              type="button"
              onClick={() => onToggleShowAllDates(!showAllDates)}
              className={cn(
                'px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors shrink-0',
                !showAllDates
                  ? 'bg-[var(--primary)]/10 text-[var(--primary)] border-[var(--primary)]/30'
                  : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
              )}
              title="Toggle between Selected Date and All Dates"
            >
              {showAllDates ? 'Showing: All Dates' : `Date: ${selectedDate}`}
            </button>
          )}
          <select
            value={sourceFilter}
            onChange={e => onSourceFilterChange(e.target.value)}
            className="bg-[var(--card)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs font-medium text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
          >
            <option value="ALL">All Sources</option>
            <option value="WALKIN">Walk-in</option>
            <option value="WEBSITE">Website</option>
            <option value="DIRECT">Direct</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="OTHER">Other / OTA</option>
          </select>

          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => onSearchChange(e.target.value)}
              placeholder="Search guest, code, room, note..."
              className="w-full bg-[var(--card)] border border-[var(--border)] rounded-xl pl-8 pr-3 py-2 text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
        </div>
      </div>

      {/* ─── RESERVATIONS TABLE ─────────────────────────────────────────────── */}
      {error ? (
        <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-center space-y-2">
          <div className="text-xs font-bold text-rose-600 dark:text-rose-400">
            Failed to load reservations: {error.message || 'Backend error'}
          </div>
          <div className="text-[11px] text-[var(--muted-foreground)]">
            If you recently updated backend GraphQL queries, please restart the backend server.
          </div>
        </div>
      ) : isLoading ? (
        <div className="h-64 rounded-2xl bg-[var(--card)] border border-[var(--border)] animate-pulse" />
      ) : reservations.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[var(--card)] border border-dashed border-[var(--border)] text-center space-y-2.5">
          <div className="text-xs text-[var(--muted-foreground)]">
            {!showAllDates && selectedDate && reservations.length === 0
              ? `No reservations found for ${selectedDate}.`
              : 'No reservations match your current filters.'}
          </div>
          {!showAllDates && onToggleShowAllDates && reservations.length === 0 && (
            <button
              type="button"
              onClick={() => onToggleShowAllDates(true)}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/25 hover:bg-[var(--primary)]/20 cursor-pointer"
            >
              Show All Dates
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[var(--muted)]/50 border-b border-[var(--border)] text-[11px] uppercase text-[var(--muted-foreground)]">
                <tr>
                  <th className="py-3 px-4 font-semibold text-left">Booking</th>
                  <th className="py-3 px-4 font-semibold text-left">Guest</th>
                  <th className="py-3 px-4 font-semibold text-left">Category &amp; Room</th>
                  <th className="py-3 px-4 font-semibold text-left">Stay</th>
                  <th className="py-3 px-4 font-semibold text-left">Tags &amp; Notes</th>
                  <th className="py-3 px-4 font-semibold text-left">Source</th>
                  <th className="py-3 px-4 font-semibold text-right">Amount</th>
                  <th className="py-3 px-4 font-semibold text-left">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {reservations.map(res => {
                  const nights = calcNights(res.checkInDate, res.checkOutDate);
                  const tags = res.specialRequests?.length
                    ? res.specialRequests
                    : res.guest.specialRequests ?? [];
                  const isUnassigned = !res.roomId;

                  return (
                    <tr
                      key={res.id}
                      onClick={() => openDetailsModal(res)}
                      className="hover:bg-[var(--muted)]/25 transition-colors align-top cursor-pointer"
                    >
                      <td className="py-3 px-4 font-mono font-bold text-[var(--foreground)] whitespace-nowrap">
                        {res.reservationCode}
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-bold text-[var(--foreground)] flex items-center gap-1.5">
                          <span>{res.guest.fullName}</span>
                          {res.guest.vipStatus && res.guest.vipStatus !== 'STANDARD' && (
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                              {res.guest.vipStatus}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--muted-foreground)]">
                          {res.guest.phone}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-[var(--foreground)]">
                          {res.categoryName}
                        </div>
                        <div className="mt-1">
                          {isUnassigned ? (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                onAssignRoom(res);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 font-bold text-[10px] hover:bg-amber-500/25 cursor-pointer"
                            >
                              <AlertTriangle className="w-3 h-3" />
                              <span>Unassigned · Assign</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                onAssignRoom(res);
                              }}
                              title="Change assigned room"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--muted)] text-[var(--foreground)] font-semibold text-[10px] hover:bg-[var(--muted)]/80 cursor-pointer"
                            >
                              <BedDouble className="w-3 h-3 text-[var(--primary)]" />
                              <span>Room {res.roomNumber}</span>
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium text-[var(--foreground)]">
                          {res.checkInDate} → {res.checkOutDate}
                        </div>
                        <div className="text-[11px] text-[var(--muted-foreground)]">
                          {nights} Night{nights > 1 ? 's' : ''} · {res.adultsCount}A{' '}
                          {res.childrenCount > 0 ? `${res.childrenCount}C` : ''}
                        </div>
                      </td>

                      {/* Tags & Reservation Notes */}
                      <td className="py-3 px-4 max-w-[240px]">
                        <div className="space-y-1.5">
                          {tags.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {tags.map(tag => (
                                <span
                                  key={tag}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20"
                                >
                                  <Tag className="w-2.5 h-2.5" />
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}

                          {res.reservationNotes ? (
                            <div className="flex items-start gap-1 text-[11px] text-[var(--muted-foreground)]">
                              <StickyNote className="w-3 h-3 shrink-0 mt-0.5 text-amber-500" />
                              <span className="line-clamp-2">{res.reservationNotes}</span>
                            </div>
                          ) : (
                            tags.length === 0 && (
                              <span className="text-[11px] text-[var(--muted-foreground)]/60">
                                —
                              </span>
                            )
                          )}

                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              onEditReservation(res);
                            }}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                          >
                            <Edit3 className="w-2.5 h-2.5" />
                            <span>{tags.length || res.reservationNotes ? 'Edit' : 'Add Tag / Note'}</span>
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-full text-[10px] font-bold border',
                            SOURCE_BADGE[res.bookingSource] || SOURCE_BADGE.OTHER
                          )}
                        >
                          {res.bookingSource}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="font-bold text-[var(--foreground)]">
                          {formatCurrency(res.grandTotal)}
                        </div>
                        {res.balanceDue > 0 && (
                          <div className="text-[10px] font-semibold text-rose-500">
                            Due: {formatCurrency(res.balanceDue)}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-full text-[10px] font-bold border',
                            STATUS_BADGE[res.status] || ''
                          )}
                        >
                          {res.status}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {res.status === 'RESERVED' && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                onCheckIn(res);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-400 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <LogIn className="w-3 h-3" />
                              <span>Check In</span>
                            </button>
                          )}
                          {res.status === 'CHECKED_IN' && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                onCheckOut(res);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-400 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <LogOut className="w-3 h-3" />
                              <span>Check Out</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              onEditReservation(res);
                            }}
                            className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] text-[var(--foreground)] cursor-pointer"
                            title="Edit Reservation"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              onOpenFolio(res);
                            }}
                            className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] text-[var(--foreground)] cursor-pointer"
                            title="Open Folio"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* ─── PAGINATION FOOTER ──────────────────────────────────────────── */}
          <div className="px-4 py-3 border-t border-[var(--border)] bg-[var(--muted)]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 text-[var(--muted-foreground)]">
              <span>
                Showing <strong className="text-[var(--foreground)]">{startItem}</strong>–
                <strong className="text-[var(--foreground)]">{endItem}</strong> of{' '}
                <strong className="text-[var(--foreground)]">{totalCount}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <span>Rows:</span>
                <select
                  value={pageSize}
                  onChange={e => onPageSizeChange(Number(e.target.value))}
                  className="bg-[var(--card)] border border-[var(--border)] rounded-lg px-2 py-1 text-xs font-semibold text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--muted)]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>

              {pageNumbers.map((p, idx) =>
                p === 'ellipsis' ? (
                  <span key={`el-${idx}`} className="px-2 text-[var(--muted-foreground)]">
                    …
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onPageChange(p)}
                    className={cn(
                      'min-w-[30px] h-[30px] px-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors',
                      p === page
                        ? 'bg-[var(--foreground)] text-[var(--background)]'
                        : 'border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)]'
                    )}
                  >
                    {p}
                  </button>
                )
              )}

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--muted)]"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── RESERVATION VIEW DETAILS DIALOG ────────────────────────────────── */}
      <ReservationDetailsModal
        reservation={selectedReservation}
        onClose={() => setSelectedReservationId(null)}
        onEditReservation={onEditReservation}
        onAssignRoom={onAssignRoom}
        onCheckIn={onCheckIn}
        onCheckOut={onCheckOut}
        onOpenFolio={onOpenFolio}
      />
    </div>
  );
};
