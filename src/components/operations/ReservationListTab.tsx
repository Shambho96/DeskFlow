import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Columns3,
  Check,
  RotateCcw,
  Download,
  FileSpreadsheet,
  FileText,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn, formatCurrency } from '../../lib/utils';
import { graphqlRequest } from '../../lib/graphql';
import { promoteWaitlistReservation } from '../../hooks/useOperations';
import { diffNights } from '../../lib/bookingValidation';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import {
  isTerminalStatus,
  type BookingSource,
  type ReservationAuditEntry,
  type ReservationRecord,
} from '../../types/operations';
import { ReservationDetailsModal } from './ReservationDetailsModal';

export type ReservationStatusFilter =
  | 'ALL'
  | 'UNASSIGNED'
  | 'OVERSTAY'
  | 'RESERVED'
  | 'WAITLISTED'
  | 'CHECKED_IN'
  | 'CHECKED_OUT'
  | 'CANCELLED'
  | 'NO_SHOW';

type StatusFilter = ReservationStatusFilter;

interface ReservationStats {
  total: number;
  unassigned: number;
  arrivingToday: number;
  checkedIn: number;
  overstay: number;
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
  hideFilterBar?: boolean;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  isLoading: boolean;
  error?: Error | null;
  selectedDate?: string;
  onAssignRoom: (reservation: ReservationRecord) => void;
  onEditReservation: (reservation: ReservationRecord) => void;
  onCheckIn: (reservation: ReservationRecord) => void;
  onCheckOut: (reservation: ReservationRecord) => void;
  onOpenFolio: (reservation: ReservationRecord) => void;
  onCancelReservation?: (reservationId: number, reason: string, retainedAmount?: number) => Promise<void>;
  onMarkNoShow?: (reservationId: number, reason?: string, retainedAmount?: number) => Promise<void>;
  onFetchHistory?: (reservationId: number) => Promise<ReservationAuditEntry[]>;
  onExportAll?: () => Promise<ReservationRecord[]>;
}

const SOURCE_BADGE: Record<BookingSource, string> = {
  WALKIN: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/25',
  WEBSITE: 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/25',
  DIRECT: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
  WHATSAPP: 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/25',
  BOOKING_COM: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/25',
  MMT: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25',
  GOIBIBO: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/25',
  AGODA: 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/25',
  AIRBNB: 'bg-pink-500/10 text-pink-600 dark:text-pink-400 border-pink-500/25',
  OTHER: 'bg-[var(--muted)] text-[var(--muted-foreground)] border-[var(--border)]',
};

const STATUS_BADGE: Record<string, string> = {
  RESERVED: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25',
  WAITLISTED: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/25',
  CHECKED_IN: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
  CHECKED_OUT: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/25',
  CANCELLED: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25',
  NO_SHOW: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/25',
};

type ReservationColumnKey =
  | 'booking'
  | 'guest'
  | 'room'
  | 'stay'
  | 'tagsNotes'
  | 'amount'
  | 'status'
  | 'actions';

const RESERVATION_COLUMNS: Array<{ key: ReservationColumnKey; label: string }> = [
  { key: 'booking', label: 'Booking' },
  { key: 'guest', label: 'Guest' },
  { key: 'room', label: 'Room' },
  { key: 'stay', label: 'Stay' },
  { key: 'tagsNotes', label: 'Tags & Notes' },
  { key: 'amount', label: 'Amount' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Actions' },
];

const DEFAULT_VISIBLE_COLS: Record<ReservationColumnKey, boolean> = {
  booking: true,
  guest: true,
  room: true,
  stay: true,
  tagsNotes: true,
  amount: true,
  status: true,
  actions: true,
};

const COLS_STORAGE_KEY = 'pms_reservation_visible_cols_v1';

function calcNights(checkIn: string, checkOut: string) {
  return diffNights(checkIn, checkOut);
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
  hideFilterBar = false,
  onPageChange,
  onPageSizeChange,
  isLoading,
  error,
  selectedDate,
  onAssignRoom,
  onEditReservation,
  onCheckIn,
  onCheckOut,
  onOpenFolio,
  onCancelReservation,
  onMarkNoShow,
  onFetchHistory,
  onExportAll,
}) => {
  // View Details Dialog State
  const [selectedReservationId, setSelectedReservationId] = useState<number | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ReservationRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelRetained, setCancelRetained] = useState('0');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isColsMenuOpen, setIsColsMenuOpen] = useState(false);
  const colsMenuRef = useRef<HTMLDivElement | null>(null);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const [copiedOrderLinkId, setCopiedOrderLinkId] = useState<number | null>(null);
  const [visibleCols, setVisibleCols] = useState<Record<ReservationColumnKey, boolean>>(() => {
    try {
      const saved = localStorage.getItem(COLS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<Record<ReservationColumnKey, boolean>>;
        return { ...DEFAULT_VISIBLE_COLS, ...parsed };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_VISIBLE_COLS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(COLS_STORAGE_KEY, JSON.stringify(visibleCols));
    } catch {
      // ignore storage errors
    }
  }, [visibleCols]);

  useEffect(() => {
    if (!isColsMenuOpen && !isExportMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (colsMenuRef.current && !colsMenuRef.current.contains(e.target as Node)) {
        setIsColsMenuOpen(false);
      }
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isColsMenuOpen, isExportMenuOpen]);

  const handleExport = async (format: 'excel' | 'csv') => {
    setIsExportMenuOpen(false);
    setIsExporting(true);
    try {
      const rowsToExport =
        onExportAll && totalCount > reservations.length
          ? await onExportAll()
          : reservations;

      const exportCols: Array<{ header: string; getValue: (r: ReservationRecord) => string | number }> = [];
      if (visibleCols.booking) {
        exportCols.push({ header: 'Booking Code', getValue: r => r.reservationCode });
        exportCols.push({ header: 'Source', getValue: r => r.bookingSource });
      }
      if (visibleCols.guest) {
        exportCols.push({ header: 'Guest Name', getValue: r => r.guest.fullName });
        exportCols.push({ header: 'Phone', getValue: r => r.guest.phone || '' });
        exportCols.push({ header: 'VIP', getValue: r => r.guest.vipStatus || 'STANDARD' });
      }
      if (visibleCols.room) {
        exportCols.push({ header: 'Category', getValue: r => r.categoryName });
        exportCols.push({ header: 'Room', getValue: r => r.roomNumber || 'Unassigned' });
      }
      if (visibleCols.stay) {
        exportCols.push({ header: 'Check-In', getValue: r => r.checkInDate });
        exportCols.push({ header: 'Check-Out', getValue: r => r.checkOutDate });
        exportCols.push({ header: 'Nights', getValue: r => calcNights(r.checkInDate, r.checkOutDate) });
        exportCols.push({ header: 'Adults', getValue: r => r.adultsCount });
        exportCols.push({ header: 'Children', getValue: r => r.childrenCount });
      }
      if (visibleCols.tagsNotes) {
        exportCols.push({
          header: 'Tags',
          getValue: r =>
            (r.specialRequests?.length ? r.specialRequests : r.guest.specialRequests ?? []).join(', '),
        });
        exportCols.push({ header: 'Notes', getValue: r => r.reservationNotes || '' });
      }
      if (visibleCols.amount) {
        exportCols.push({ header: 'Grand Total', getValue: r => r.grandTotal });
        exportCols.push({ header: 'Paid Amount', getValue: r => r.paidAmount });
        exportCols.push({ header: 'Balance Due', getValue: r => r.balanceDue });
      }
      if (visibleCols.status) {
        exportCols.push({ header: 'Status', getValue: r => r.status });
        exportCols.push({ header: 'Overstay', getValue: r => (r.isOverstay ? 'YES' : 'NO') });
        exportCols.push({
          header: 'KYC Status',
          getValue: r => (r.isProfileComplete === false ? 'PENDING' : 'COMPLETE'),
        });
      }

      if (exportCols.length === 0) {
        exportCols.push({ header: 'Booking Code', getValue: r => r.reservationCode });
      }

      const dateTag = selectedDate || new Date().toISOString().slice(0, 10);

      if (format === 'csv') {
        const escapeCsv = (val: string | number) => {
          const str = String(val ?? '');
          return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
        };
        const headerLine = exportCols.map(c => escapeCsv(c.header)).join(',');
        const bodyLines = rowsToExport.map(r => exportCols.map(c => escapeCsv(c.getValue(r))).join(','));
        const csvContent = '\uFEFF' + [headerLine, ...bodyLines].join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `reservations-${dateTag}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      } else {
        const XLSX = await import('xlsx');
        const sheetRows = rowsToExport.map(r => {
          const row: Record<string, string | number> = {};
          for (const col of exportCols) {
            row[col.header] = col.getValue(r);
          }
          return row;
        });
        const ws = XLSX.utils.json_to_sheet(sheetRows);
        ws['!cols'] = exportCols.map(col => ({
          wch: Math.max(
            col.header.length + 2,
            ...rowsToExport.map(r => String(col.getValue(r) ?? '').length + 2),
            12
          ),
        }));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Reservations');
        XLSX.writeFile(wb, `reservations-${dateTag}.xlsx`);
      }
    } finally {
      setIsExporting(false);
    }
  };

  const toggleColumn = (key: ReservationColumnKey) => {
    setVisibleCols(prev => {
      const activeCount = Object.values(prev).filter(Boolean).length;
      if (prev[key] && activeCount <= 1) return prev; // keep at least 1 column visible
      return { ...prev, [key]: !prev[key] };
    });
  };

  const resetColumns = () => {
    setVisibleCols(DEFAULT_VISIBLE_COLS);
  };

  const visibleColCount = Object.values(visibleCols).filter(Boolean).length;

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
    <div className="space-y-3 text-left">
      {/* ─── FILTER BAR (hidden when rendered in unified top tape) ──────────── */}
      {!hideFilterBar && (
        <div className="p-2.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 xl:pb-0">
            {(
              [
                { id: 'ALL', label: `All (${stats.total})` },
                { id: 'UNASSIGNED', label: `Unassigned (${stats.unassigned})` },
                { id: 'OVERSTAY', label: `Overstay (${stats.overstay})`, isOverstayBtn: true },
                { id: 'RESERVED', label: 'Reserved' },
                { id: 'WAITLISTED', label: 'Waitlisted' },
                { id: 'CHECKED_IN', label: 'Checked In' },
                { id: 'CHECKED_OUT', label: 'Checked Out' },
                { id: 'CANCELLED', label: 'Cancelled' },
                { id: 'NO_SHOW', label: 'No-Show' },
              ] as Array<{ id: StatusFilter; label: string; isOverstayBtn?: boolean }>
            ).map(pill => (
              <button
                key={pill.id}
                type="button"
                onClick={() => onStatusFilterChange(pill.id)}
                className={cn(
                  'h-8 px-3 rounded-xl text-xs font-semibold shrink-0 cursor-pointer transition-all',
                  statusFilter === pill.id
                    ? pill.isOverstayBtn
                      ? 'bg-rose-600 text-white shadow-2xs'
                      : 'bg-[var(--foreground)] text-[var(--background)] shadow-2xs'
                    : pill.isOverstayBtn && stats.overstay > 0
                      ? 'bg-rose-500/10 border border-rose-500/35 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20'
                      : 'bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                )}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={sourceFilter}
              onChange={e => onSourceFilterChange(e.target.value)}
              className="h-8 bg-[var(--background)] border border-[var(--border)] rounded-xl px-3 text-xs font-semibold text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)] cursor-pointer"
            >
              <option value="ALL">All Sources</option>
              <option value="WALKIN">Walk-in</option>
              <option value="WEBSITE">Website</option>
              <option value="DIRECT">Direct</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="BOOKING_COM">Booking.com</option>
              <option value="MMT">MakeMyTrip</option>
              <option value="GOIBIBO">Goibibo</option>
              <option value="AGODA">Agoda</option>
              <option value="AIRBNB">Airbnb</option>
              <option value="OTHER">Other / OTA</option>
            </select>

            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={e => onSearchChange(e.target.value)}
                placeholder="Search guest, code, room..."
                className="h-8 w-full bg-[var(--background)] border border-[var(--border)] rounded-xl pl-8 pr-3 text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
              />
            </div>
          </div>
        </div>
      )}

      {/* ─── RESERVATION CARDS (CLEANLY SEPARATED) ─────────────────────────── */}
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
        <div className="h-56 rounded-xl bg-[var(--card)] border border-[var(--border)] animate-pulse" />
      ) : reservations.length === 0 ? (
        <div className="p-8 rounded-xl bg-[var(--card)] border border-dashed border-[var(--border)] text-center space-y-1.5">
          <div className="text-xs font-semibold text-[var(--foreground)]">
            {selectedDate
              ? `No reservations found for ${selectedDate}.`
              : 'No reservations match your current filters.'}
          </div>
          <div className="text-[11px] text-[var(--muted-foreground)]">
            Use the date filter above to switch to another day.
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
          {/* Table Utility Strip: Count + Export + Column Visibility Selector */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border)] bg-[var(--muted)]/20">
            <span className="text-[11px] text-[var(--muted-foreground)] tabular-nums">
              Showing <strong className="text-[var(--foreground)]">{startItem}–{endItem}</strong> of{' '}
              <strong className="text-[var(--foreground)]">{totalCount}</strong>
            </span>

            <div className="flex items-center gap-2">
              <div className="relative" ref={exportMenuRef}>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => setIsExportMenuOpen(prev => !prev)}
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] text-[11px] font-semibold text-[var(--foreground)] cursor-pointer transition-colors disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--primary)]" />
                  <span>{isExporting ? 'Exporting...' : 'Export'}</span>
                </button>

                {isExportMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-44 p-1.5 rounded-xl bg-[var(--card)] border border-[var(--border)] shadow-xl z-30 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => void handleExport('excel')}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]/60 cursor-pointer transition-colors"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Export Excel (.xlsx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExport('csv')}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]/60 cursor-pointer transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      <span>Export CSV (.csv)</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="relative" ref={colsMenuRef}>
              <button
                type="button"
                onClick={() => setIsColsMenuOpen(prev => !prev)}
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] text-[11px] font-semibold text-[var(--foreground)] cursor-pointer transition-colors"
              >
                <Columns3 className="w-3.5 h-3.5 text-[var(--primary)]" />
                <span>Columns ({visibleColCount}/{RESERVATION_COLUMNS.length})</span>
              </button>

              {isColsMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-48 p-1.5 rounded-xl bg-[var(--card)] border border-[var(--border)] shadow-xl z-30 space-y-0.5">
                  <div className="flex items-center justify-between px-2 py-1 border-b border-[var(--border)] mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                      Visible Columns
                    </span>
                    <button
                      type="button"
                      onClick={resetColumns}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                    >
                      <RotateCcw className="w-2.5 h-2.5" />
                      Reset
                    </button>
                  </div>
                  {RESERVATION_COLUMNS.map(col => {
                    const checked = visibleCols[col.key];
                    return (
                      <button
                        key={col.key}
                        type="button"
                        onClick={() => toggleColumn(col.key)}
                        className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]/60 cursor-pointer transition-colors"
                      >
                        <span>{col.label}</span>
                        <span
                          className={cn(
                            'w-4 h-4 rounded flex items-center justify-center border',
                            checked
                              ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)]'
                              : 'border-[var(--border)] bg-[var(--background)]'
                          )}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[var(--muted)]/50 border-b border-[var(--border)] text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">
                <tr>
                  {visibleCols.booking && <th className="py-2.5 px-3 font-semibold text-left">Booking</th>}
                  {visibleCols.guest && <th className="py-2.5 px-3 font-semibold text-left">Guest</th>}
                  {visibleCols.room && <th className="py-2.5 px-3 font-semibold text-left">Room</th>}
                  {visibleCols.stay && <th className="py-2.5 px-3 font-semibold text-left">Stay</th>}
                  {visibleCols.tagsNotes && <th className="py-2.5 px-3 font-semibold text-left">Tags &amp; Notes</th>}
                  {visibleCols.amount && <th className="py-2.5 px-3 font-semibold text-right">Amount</th>}
                  {visibleCols.status && <th className="py-2.5 px-3 font-semibold text-left">Status</th>}
                  {visibleCols.actions && <th className="py-2.5 px-3 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {reservations.map(res => {
                  const nights = calcNights(res.checkInDate, res.checkOutDate);
                  const tags = res.specialRequests?.length
                    ? res.specialRequests
                    : res.guest.specialRequests ?? [];
                  const isUnassigned = !res.roomId;
                  const isTerminal = isTerminalStatus(res.status);

                  return (
                    <tr
                      key={res.id}
                      onClick={() => openDetailsModal(res)}
                      className="hover:bg-[var(--muted)]/30 transition-colors cursor-pointer align-middle"
                    >
                      {visibleCols.booking && (
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-[var(--foreground)]">
                          {res.reservationCode}
                        </div>
                        <span
                          className={cn(
                            'inline-block mt-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold border',
                            SOURCE_BADGE[res.bookingSource] || SOURCE_BADGE.OTHER
                          )}
                        >
                          {res.bookingSource}
                        </span>
                      </td>
                      )}

                      {visibleCols.guest && (
                      <td className="py-3.5 px-3 min-w-[140px]">
                        <div className="font-semibold text-[var(--foreground)] flex items-center gap-1.5">
                          <span className="truncate max-w-[150px]">{res.guest.fullName}</span>
                          {res.guest.vipStatus && res.guest.vipStatus !== 'STANDARD' && (
                            <span className="px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                              {res.guest.vipStatus}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--muted-foreground)]">
                          {res.guest.phone}
                        </div>
                      </td>
                      )}

                      {visibleCols.room && (
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-[var(--foreground)]">{res.categoryName}</div>
                        <div className="mt-0.5">
                          {isTerminal ? (
                            <span className="inline-flex items-center gap-1 text-[10px] text-[var(--muted-foreground)]">
                              <BedDouble className="w-3 h-3" />
                              {res.roomNumber ? `Room ${res.roomNumber}` : 'Unassigned'}
                            </span>
                          ) : isUnassigned ? (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                onAssignRoom(res);
                              }}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 font-bold text-[10px] hover:bg-amber-500/25 cursor-pointer"
                            >
                              <AlertTriangle className="w-2.5 h-2.5" />
                              <span>Assign</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                onAssignRoom(res);
                              }}
                              title="Change assigned room"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--muted)] text-[var(--foreground)] font-semibold text-[10px] hover:bg-[var(--muted)]/80 cursor-pointer"
                            >
                              <BedDouble className="w-2.5 h-2.5 text-[var(--primary)]" />
                              <span>Room {res.roomNumber}</span>
                            </button>
                          )}
                        </div>
                      </td>
                      )}

                      {visibleCols.stay && (
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-[var(--foreground)]">
                          {res.checkInDate.slice(5)} → {res.checkOutDate.slice(5)}
                        </div>
                        <div className="text-[11px] text-[var(--muted-foreground)]">
                          {res.isHourlyBooking || res.checkInDate === res.checkOutDate
                            ? `${res.bookedHours || 1}h Hourly`
                            : `${nights}N`}{' '}
                          · {res.adultsCount}A{res.childrenCount > 0 ? ` ${res.childrenCount}C` : ''}
                        </div>
                      </td>
                      )}

                      {visibleCols.tagsNotes && (
                      <td className="py-3.5 px-3 max-w-[180px]">
                        <div className="space-y-0.5 min-w-0">
                          {tags.length > 0 && (
                            <div className="flex items-center gap-1 min-w-0">
                              {tags.slice(0, 1).map(tag => (
                                <span
                                  key={tag}
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20 max-w-[130px] truncate"
                                  title={tag}
                                >
                                  <Tag className="w-2.5 h-2.5 shrink-0" />
                                  <span className="truncate">{tag}</span>
                                </span>
                              ))}
                              {tags.length > 1 && (
                                <span
                                  className="text-[10px] text-[var(--muted-foreground)] font-semibold shrink-0"
                                  title={tags.slice(1).join(', ')}
                                >
                                  +{tags.length - 1} more
                                </span>
                              )}
                            </div>
                          )}
                          {res.reservationNotes ? (
                            <div className="flex items-center gap-1 text-[11px] text-[var(--muted-foreground)] min-w-0">
                              <StickyNote className="w-3 h-3 shrink-0 text-amber-500" />
                              <span className="truncate">{res.reservationNotes}</span>
                            </div>
                          ) : (
                            tags.length === 0 && (
                              <span className="text-[11px] text-[var(--muted-foreground)]/60">—</span>
                            )
                          )}
                        </div>
                      </td>
                      )}

                      {visibleCols.amount && (
                      <td className="py-3.5 px-3 text-right whitespace-nowrap tabular-nums">
                        <div className="font-bold text-[var(--foreground)]">
                          {formatCurrency(res.grandTotal)}
                        </div>
                        {res.balanceDue > 0 ? (
                          <div className="text-[10px] font-semibold text-rose-500">
                            Due: {formatCurrency(res.balanceDue)}
                          </div>
                        ) : (
                          <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                            Paid
                          </div>
                        )}
                      </td>
                      )}

                      {visibleCols.status && (
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-full text-[10px] font-bold border',
                              STATUS_BADGE[res.status] || ''
                            )}
                          >
                            {res.status}
                          </span>
                          {res.isOverstay && (
                            <span className="px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-rose-600 text-white">
                              OVERSTAY
                            </span>
                          )}
                          {!isTerminal && res.isProfileComplete === false && (
                            <span className="px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                              KYC PENDING
                            </span>
                          )}
                        </div>
                      </td>
                      )}

                      {visibleCols.actions && (
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {res.status === 'RESERVED' && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                onCheckIn(res);
                              }}
                              className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-400 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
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
                              className="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-400 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <LogOut className="w-3 h-3" />
                              <span>Check Out</span>
                            </button>
                          )}
                          {res.status === 'WAITLISTED' && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                void (async () => {
                                  try {
                                    await promoteWaitlistReservation(res.id);
                                    toast.success(`Promoted ${res.reservationCode} to Reserved.`);
                                  } catch (err: unknown) {
                                    const msg = err instanceof Error ? err.message : 'Unable to promote waitlist booking.';
                                    toast.error(msg);
                                  }
                                })();
                              }}
                              className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
                              title="Promote waitlisted booking to Reserved"
                            >
                              Promote
                            </button>
                          )}
                          {!isTerminal && (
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
                          )}
                          {res.status === 'CHECKED_IN' && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                void (async () => {
                                  try {
                                    let tok = res.posOrderToken;
                                    if (!tok) {
                                      const data = await graphqlRequest<{ ensureGuestOrderToken: string }>(
                                        `mutation EnsureGuestOrderToken($reservationId: Int!) { ensureGuestOrderToken(reservationId: $reservationId) }`,
                                        { reservationId: res.id }
                                      );
                                      tok = data.ensureGuestOrderToken;
                                    }
                                    const url = `${window.location.origin}/guest-order/${tok}`;
                                    await navigator.clipboard?.writeText(url);
                                    setCopiedOrderLinkId(res.id);
                                    setTimeout(() => {
                                      setCopiedOrderLinkId(prev => (prev === res.id ? null : prev));
                                    }, 2000);
                                  } catch (err) {
                                    toast.error(
                                      err instanceof Error ? err.message : 'Failed to copy self-order link.'
                                    );
                                  }
                                })();
                              }}
                              className="p-1.5 rounded-lg border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 cursor-pointer"
                              title={
                                copiedOrderLinkId === res.id
                                  ? 'Copied Self-Order Link!'
                                  : 'Copy Room Service Self-Order Link'
                              }
                            >
                              {copiedOrderLinkId === res.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                              ) : (
                                <UtensilsCrossed className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          {res.status === 'RESERVED' && onCancelReservation && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                setCancelTarget(res);
                                setCancelReason('');
                                setCancelRetained('0');
                                setCancelError(null);
                              }}
                              className="px-2 py-1 rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-400 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              title="Cancel Reservation"
                            >
                              <XCircle className="w-3 h-3" />
                              <span>Cancel</span>
                            </button>
                          )}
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
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* ─── PAGINATION FOOTER ──────────────────────────────────────────── */}
          <div className="px-3.5 py-2.5 border-t border-[var(--border)] bg-[var(--muted)]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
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
        onCancelReservation={onCancelReservation}
        onMarkNoShow={onMarkNoShow}
        onFetchHistory={onFetchHistory}
      />

      {/* ─── CANCEL RESERVATION REASON DIALOG ───────────────────────────────── */}
      <Dialog
        open={Boolean(cancelTarget)}
        onOpenChange={open => {
          if (!open && !cancelSubmitting) {
            setCancelTarget(null);
            setCancelError(null);
          }
        }}
      >
        <DialogContent className="max-w-md bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] rounded-2xl p-5 space-y-4">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <XCircle className="w-4 h-4" />
              <span>Cancel Reservation {cancelTarget?.reservationCode}</span>
            </DialogTitle>
          </DialogHeader>

          {cancelError && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold">
              {cancelError}
            </div>
          )}

          <form
            onSubmit={async e => {
              e.preventDefault();
              if (!cancelTarget || !onCancelReservation) return;
              if (!cancelReason.trim()) {
                setCancelError('Please enter why this reservation is being cancelled.');
                return;
              }
              let retainedVal: number | undefined;
              const paid = Number(cancelTarget.paidAmount || 0);
              if (paid > 0) {
                const parsed = Number(cancelRetained);
                if (!Number.isFinite(parsed) || parsed < 0 || parsed > paid) {
                  setCancelError(`Retained fee must be between ₹0 and ₹${paid.toFixed(2)}.`);
                  return;
                }
                retainedVal = Number(parsed.toFixed(2));
              }
              setCancelSubmitting(true);
              setCancelError(null);
              try {
                await onCancelReservation(cancelTarget.id, cancelReason.trim(), retainedVal);
                setCancelTarget(null);
                setCancelReason('');
              } catch (err: any) {
                setCancelError(err?.message || 'Failed to cancel reservation.');
              } finally {
                setCancelSubmitting(false);
              }
            }}
            className="space-y-3 text-left"
          >
            <p className="text-xs text-[var(--muted-foreground)]">
              Guest: <strong className="text-[var(--foreground)]">{cancelTarget?.guest.fullName}</strong> (
              {cancelTarget?.checkInDate} → {cancelTarget?.checkOutDate})
            </p>
            <div>
              <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                Reason for Cancellation *
              </label>
              <Input
                value={cancelReason}
                onChange={e => setCancelReason(e.target.value)}
                placeholder="e.g. Guest travel plans changed"
                className="h-9 text-xs rounded-xl"
                autoFocus
                required
              />
            </div>

            {cancelTarget && Number(cancelTarget.paidAmount || 0) > 0 && (
              <div>
                <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                  Retained Cancellation Fee (₹0 – ₹{Number(cancelTarget.paidAmount).toFixed(2)})
                </label>
                <Input
                  type="number"
                  min="0"
                  max={Number(Number(cancelTarget.paidAmount).toFixed(2))}
                  step="0.01"
                  value={cancelRetained}
                  onChange={e => setCancelRetained(e.target.value)}
                  className="h-9 text-xs font-mono rounded-xl"
                  required
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCancelTarget(null)}
                disabled={cancelSubmitting}
                className="rounded-xl text-xs cursor-pointer"
              >
                Keep Booking
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={cancelSubmitting}
                className="rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
              >
                {cancelSubmitting ? 'Cancelling...' : 'Confirm Cancel'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
