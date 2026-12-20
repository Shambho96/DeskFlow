import React, { useMemo, useRef, useState, useEffect } from 'react';
import useSWR from 'swr';
import {
  Search,
  History,
  Receipt,
  Printer,
  Download,
  FileSpreadsheet,
  FileText,
  CheckCircle2,
  Building2,
  UtensilsCrossed,
  Loader2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { graphqlRequest } from '../../lib/graphql';
import { GET_POS_ORDER_HISTORY_QUERY } from '../../lib/posGraphql';
import { getTodayIsoDate, addDaysToIsoDate } from '../../lib/bookingValidation';
import { useUser } from '../../hooks/useUser';
import { usePos } from '../../hooks/usePos';
import { usePosRealtime } from '../../hooks/usePosRealtime';
import { ThermalReceiptModal } from '../../components/pos/ThermalReceiptModal';
import { SettleOrderModal } from '../../components/pos/SettleOrderModal';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { DatePicker } from '../../components/ui/DatePicker';
import type { PosOrder } from '../../types/pos';

function escapeCsvCell(val: string): string {
  if (/[",\r\n]/.test(val)) return `"${val.replace(/"/g, '""')}"`;
  return val;
}

function getChannelBadge(ord: PosOrder): { label: string; cls: string } {
  if (ord.channel === 'GUEST_QR' || ord.channel === 'ROOM_SERVICE') {
    return {
      label: ord.roomNumber ? `In-House • Rm ${ord.roomNumber}` : 'Room Service',
      cls: 'bg-purple-500/15 text-purple-600 dark:text-purple-300 border-purple-500/30',
    };
  }
  if (ord.channel === 'DINE_IN') {
    return {
      label: ord.roomNumber
        ? `Table ${ord.tableNumber || ''} • Rm ${ord.roomNumber}`
        : `Dine-In • ${ord.tableNumber || 'Table'}`,
      cls: ord.roomNumber
        ? 'bg-purple-500/15 text-purple-600 dark:text-purple-300 border-purple-500/30'
        : 'bg-blue-500/15 text-blue-600 dark:text-blue-300 border-blue-500/30',
    };
  }
  return {
    label: 'Takeaway / Bar',
    cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  };
}

function getKitchenStatusDisplay(ord: PosOrder): { label: string; cls: string } {
  if (ord.guestReceivedAt) {
    return {
      label: 'SERVED',
      cls: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400',
    };
  }
  if (
    ord.status === 'SERVED' &&
    (ord.channel === 'GUEST_QR' || ord.channel === 'ROOM_SERVICE')
  ) {
    return {
      label: 'ON THE WAY',
      cls: 'bg-indigo-500/15 border-indigo-500/30 text-indigo-600 dark:text-indigo-300',
    };
  }
  return {
    label: ord.status,
    cls: 'bg-[var(--muted)] border-[var(--border)] text-[var(--foreground)]',
  };
}

interface PosOrderHistoryResp {
  posOrderHistory: {
    totalCount: number;
    hasMore: boolean;
    summary: {
      totalOrders: number;
      totalRevenue: number;
      roomFolioTotal: number;
      directPaidTotal: number;
      unpaidAmount: number;
    };
    orders: PosOrder[];
  };
}

export const FoodHistoryPage: React.FC = () => {
  const { user } = useUser();
  const { settleOrder } = usePos({
    inHouse: false,
    menu: false,
    floorPlan: false,
    orders: false,
    kots: false,
    realtime: false,
  });
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : 1;
  const hasOutlet = Boolean(user?.active_outlet_id);

  usePosRealtime(outletId, hasOutlet);

  const today = useMemo(() => getTodayIsoDate(), []);
  const [fromDate, setFromDate] = useState<string>(() => addDaysToIsoDate(getTodayIsoDate(), -7));
  const [toDate, setToDate] = useState<string>(today);
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [page, setPage] = useState(0);
  const pageSize = 50;
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);

  const { data, isLoading, mutate } = useSWR<PosOrderHistoryResp>(
    hasOutlet
      ? [
          'pos_order_history',
          outletId,
          fromDate,
          toDate,
          channelFilter,
          statusFilter,
          paymentFilter,
          search.trim(),
          page,
        ]
      : null,
    () =>
      graphqlRequest<PosOrderHistoryResp>(GET_POS_ORDER_HISTORY_QUERY, {
        fromDate: fromDate || null,
        toDate: toDate || null,
        channel: channelFilter,
        status: statusFilter,
        paymentMethod: paymentFilter,
        search: search.trim() || null,
        limit: pageSize,
        offset: page * pageSize,
      }),
    { revalidateOnFocus: true, dedupingInterval: 2000 }
  );

  const [receiptOrder, setReceiptOrder] = useState<PosOrder | null>(null);
  const [settleTargetOrder, setSettleTargetOrder] = useState<PosOrder | null>(null);

  const [isExportOpen, setIsExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isExportOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setIsExportOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isExportOpen]);

  const filteredOrders: PosOrder[] = useMemo(
    () => data?.posOrderHistory?.orders ?? [],
    [data]
  );

  const summary = useMemo(() => {
    const s = data?.posOrderHistory?.summary;
    return {
      count: s?.totalOrders ?? 0,
      totalSales: s?.totalRevenue ?? 0,
      roomFolioTotal: s?.roomFolioTotal ?? 0,
      directPaidTotal: s?.directPaidTotal ?? 0,
    };
  }, [data]);

  const totalCount = data?.posOrderHistory?.totalCount ?? 0;
  const hasMore = data?.posOrderHistory?.hasMore ?? false;

  const handleExport = async (format: 'excel' | 'csv') => {
    setIsExportOpen(false);
    const headers = [
      'Order #',
      'Date/Time',
      'Channel',
      'Room / Table',
      'Guest Name',
      'Phone',
      'Items',
      'Subtotal',
      'Tax',
      'Grand Total',
      'Order Status',
      'Payment Status',
      'Payment Method',
    ];
    const rows = filteredOrders.map(o => [
      o.orderNumber,
      new Date(o.createdAt).toLocaleString(),
      o.channel,
      o.roomNumber ? `Room ${o.roomNumber}` : o.tableNumber || 'Counter',
      o.guestName || 'Walk-in Guest',
      o.guestPhone || '',
      o.items.map(i => `${i.quantity}x ${i.itemName}`).join('; '),
      o.subtotal.toFixed(2),
      o.taxAmount.toFixed(2),
      o.grandTotal.toFixed(2),
      o.status,
      o.paymentStatus,
      o.paymentMethod || 'UNPAID',
    ]);
    const fileBase = `food-history-${fromDate || 'all'}-to-${toDate || today}`;

    if (format === 'csv') {
      const lines = [
        headers.map(escapeCsvCell).join(','),
        ...rows.map(r => r.map(c => escapeCsvCell(String(c))).join(',')),
      ];
      const blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileBase}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } else {
      const XLSX = await import('xlsx');
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      ws['!cols'] = headers.map((h, idx) => ({
        wch: Math.min(Math.max(rows.reduce((m, r) => Math.max(m, String(r[idx]).length), h.length) + 3, 12), 40),
      }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Food History');
      XLSX.writeFile(wb, `${fileBase}.xlsx`);
    }
  };

  return (
    <div className="space-y-5 text-left pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)] flex items-center gap-2">
            <History className="w-5 h-5 text-[var(--primary)]" />
            <span>Food Order History</span>
          </h1>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            Outlet-scoped dining, room service, Guest QR &amp; takeaway order logs and settlements
          </p>
        </div>

        <div className="relative self-start sm:self-auto" ref={exportRef}>
          <button
            type="button"
            onClick={() => setIsExportOpen(v => !v)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--muted)] text-xs font-semibold text-[var(--foreground)] cursor-pointer shadow-xs"
          >
            <Download className="w-3.5 h-3.5 text-[var(--primary)]" />
            <span>Export</span>
          </button>
          {isExportOpen && (
            <div className="absolute right-0 mt-1.5 w-44 p-1.5 rounded-xl bg-[var(--card)] border border-[var(--border)] shadow-xl z-30 space-y-0.5">
              <button
                type="button"
                onClick={() => void handleExport('excel')}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]/60 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
                <span>Export Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExport('csv')}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]/60 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-sky-500" />
                <span>Export CSV (.csv)</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-1">
          <span className="text-[11px] font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
            Total Orders
          </span>
          <p className="text-xl font-black text-[var(--foreground)] tabular-nums">{summary.count}</p>
        </div>
        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-1">
          <span className="text-[11px] font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
            Total F&amp;B Sales
          </span>
          <p className="text-xl font-black text-[var(--primary)] tabular-nums">
            ₹{summary.totalSales.toFixed(2)}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-1">
          <span className="text-[11px] font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
            Posted to Room Folio
          </span>
          <p className="text-xl font-black text-purple-600 dark:text-purple-400 tabular-nums">
            ₹{summary.roomFolioTotal.toFixed(2)}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-1">
          <span className="text-[11px] font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
            Direct Paid (Cash/Card/UPI)
          </span>
          <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
            ₹{summary.directPaidTotal.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="p-3 rounded-xl bg-[var(--card)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--background)] border border-[var(--border)] text-xs w-60">
            <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={e => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Order #, guest, room, dish..."
              className="w-full bg-transparent text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none"
            />
          </div>

          <div className="flex items-center gap-1 bg-[var(--muted)] p-1 rounded-xl border border-[var(--border)] text-[11px] font-bold">
            {[
              { label: 'Today', days: 0 },
              { label: '7D', days: -7 },
              { label: '30D', days: -30 },
            ].map(p => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setFromDate(addDaysToIsoDate(today, p.days));
                  setToDate(today);
                  setPage(0);
                }}
                className="px-2.5 py-1 rounded-lg hover:bg-[var(--card)] text-[var(--foreground)] cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <DatePicker
              value={fromDate}
              onChange={val => {
                setFromDate(val);
                setPage(0);
              }}
              max={toDate || undefined}
              variant="inline"
              ariaLabel="From date"
              className="h-7 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs tabular-nums hover:border-[var(--primary)]/50"
            />
            <span className="text-[var(--muted-foreground)]">→</span>
            <DatePicker
              value={toDate}
              onChange={val => {
                setToDate(val);
                setPage(0);
              }}
              min={fromDate || undefined}
              variant="inline"
              ariaLabel="To date"
              className="h-7 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs tabular-nums hover:border-[var(--primary)]/50"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <SearchableSelect
            value={channelFilter}
            onChange={val => {
              setChannelFilter(val);
              setPage(0);
            }}
            searchPlaceholder="Filter channel..."
            className="min-w-[145px]"
            menuClassName="w-52"
            options={[
              { value: 'ALL', label: 'All Channels' },
              { value: 'DINE_IN', label: 'Dine-In' },
              { value: 'ROOM_SERVICE', label: 'Room Service' },
              { value: 'GUEST_QR', label: 'Guest QR' },
              { value: 'TAKEAWAY', label: 'Takeaway / Bar' },
            ]}
          />

          <SearchableSelect
            value={statusFilter}
            onChange={val => {
              setStatusFilter(val);
              setPage(0);
            }}
            searchPlaceholder="Filter status..."
            className="min-w-[140px]"
            menuClassName="w-48"
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'NEW', label: 'New' },
              { value: 'PREPARING', label: 'Preparing' },
              { value: 'READY', label: 'Ready' },
              { value: 'ON_THE_WAY', label: 'On the Way' },
              { value: 'SERVED', label: 'Served' },
              { value: 'BILLED', label: 'Billed' },
            ]}
          />

          <SearchableSelect
            value={paymentFilter}
            onChange={val => {
              setPaymentFilter(val);
              setPage(0);
            }}
            align="right"
            searchPlaceholder="Filter payment..."
            className="min-w-[145px]"
            menuClassName="w-48"
            options={[
              { value: 'ALL', label: 'All Payments' },
              { value: 'UPI', label: 'UPI' },
              { value: 'CARD', label: 'Card' },
              { value: 'CASH', label: 'Cash' },
              { value: 'ROOM_FOLIO', label: 'Room Folio' },
              { value: 'UNPAID', label: 'Unpaid' },
            ]}
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--muted)]/50 border-b border-[var(--border)] text-[10px] uppercase tracking-wider text-[var(--muted-foreground)] font-bold">
              <tr>
                <th className="py-3 px-4">Order #</th>
                <th className="py-3 px-3">Channel / Location</th>
                <th className="py-3 px-3">Guest</th>
                <th className="py-3 px-3">Items</th>
                <th className="py-3 px-3 text-right">Amount</th>
                <th className="py-3 px-3">Kitchen Status</th>
                <th className="py-3 px-3">Payment</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]/70">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[var(--muted-foreground)]">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[var(--primary)]" />
                    Loading food order history...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[var(--muted-foreground)]">
                    <UtensilsCrossed className="w-7 h-7 mx-auto mb-2 opacity-40" />
                    No food orders match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredOrders.map(ord => {
                  const badge = getChannelBadge(ord);
                  const isExpanded = expandedOrderId === ord.id;
                  const firstItem = ord.items[0];
                  const moreCount = Math.max(0, ord.items.length - 1);
                  return (
                    <React.Fragment key={ord.id}>
                      <tr
                        onClick={() => setExpandedOrderId(isExpanded ? null : ord.id)}
                        className="hover:bg-[var(--muted)]/30 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-bold text-[var(--foreground)] font-mono">
                            {ord.orderNumber}
                          </div>
                          <div className="text-[10px] text-[var(--muted-foreground)] tabular-nums">
                            {new Date(ord.createdAt).toLocaleString()}
                          </div>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border uppercase ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>

                        <td className="py-3 px-3">
                          <div className="font-semibold text-[var(--foreground)]">
                            {ord.guestName || 'Walk-in Guest'}
                          </div>
                          {ord.guestPhone && (
                            <div className="text-[10px] text-[var(--muted-foreground)] font-mono">
                              {ord.guestPhone}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-[var(--foreground)] truncate max-w-[190px]">
                              {firstItem ? `${firstItem.quantity}x ${firstItem.itemName}` : '—'}
                            </span>
                            {moreCount > 0 && (
                              <span className="text-[10px] font-semibold text-[var(--primary)] shrink-0">
                                +{moreCount} more
                              </span>
                            )}
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 text-[var(--muted-foreground)] shrink-0" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-[var(--muted-foreground)] shrink-0" />
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums">
                          <div className="font-black text-[var(--foreground)]">
                            ₹{ord.grandTotal.toFixed(2)}
                          </div>
                          <div className="text-[10px] text-[var(--muted-foreground)]">
                            GST ₹{ord.taxAmount.toFixed(2)}
                          </div>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {(() => {
                            const st = getKitchenStatusDisplay(ord);
                            return (
                              <div className="flex flex-col items-start gap-1">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${st.cls}`}
                                >
                                  {st.label}
                                </span>
                                {ord.guestReceivedAt && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Guest Confirmed
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {ord.paymentStatus === 'POSTED_TO_ROOM' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/30">
                              <Building2 className="w-3 h-3" />
                              Room Folio
                            </span>
                          ) : ord.paymentStatus === 'PAID' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                              PAID • {ord.paymentMethod}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                              UNPAID
                            </span>
                          )}
                        </td>

                        <td
                          className="py-3 px-4 text-right whitespace-nowrap"
                          onClick={e => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            {ord.paymentStatus === 'UNPAID' && ord.status !== 'CANCELLED' && (
                              <button
                                type="button"
                                onClick={() => setSettleTargetOrder(ord)}
                                className="px-2.5 py-1 rounded-lg bg-[var(--primary)] text-white text-[11px] font-bold hover:opacity-90 cursor-pointer inline-flex items-center gap-1"
                              >
                                <Receipt className="w-3 h-3" />
                                <span>Settle</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setReceiptOrder(ord)}
                              title="View / Print Slip"
                              className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] text-[var(--foreground)] cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-[var(--muted)]/20">
                          <td colSpan={8} className="px-6 py-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                              {ord.items.map(it => (
                                <div
                                  key={it.id}
                                  className="px-3 py-2 rounded-lg bg-[var(--card)] border border-[var(--border)] flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <div className="font-semibold text-[var(--foreground)] truncate">
                                      {it.quantity}x {it.itemName}
                                    </div>
                                    <div className="text-[10px] text-[var(--muted-foreground)]">
                                      {it.station} • {it.status}
                                      {it.specialInstructions ? ` • "${it.specialInstructions}"` : ''}
                                    </div>
                                  </div>
                                  <span className="font-bold text-[var(--foreground)] tabular-nums shrink-0">
                                    ₹{it.totalAmount.toFixed(2)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {totalCount > 0 && (
          <div className="px-4 py-2.5 border-t border-[var(--border)] flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span className="tabular-nums">
              Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, totalCount)} of {totalCount}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage(p => Math.max(0, p - 1))}
                className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={!hasMore}
                onClick={() => setPage(p => p + 1)}
                className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <ThermalReceiptModal
        isOpen={Boolean(receiptOrder)}
        onClose={() => setReceiptOrder(null)}
        order={receiptOrder}
        type="BILL"
      />

      <SettleOrderModal
        isOpen={Boolean(settleTargetOrder)}
        onClose={() => setSettleTargetOrder(null)}
        order={settleTargetOrder}
        onSettle={async (orderId, method, tableNum, ref) => {
          const settled = await settleOrder(orderId, method, tableNum, ref);
          await mutate();
          return settled;
        }}
        onShowReceipt={ord => setReceiptOrder(ord)}
      />
    </div>
  );
};
