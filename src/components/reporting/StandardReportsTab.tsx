import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  FileSpreadsheet,
  FileText,
  Download,
  Play,
  Printer,
  Check,
  FolderOpen,
  Calendar,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { getTodayIsoDate } from '../../lib/bookingValidation';
import { graphqlRequest } from '../../lib/graphql';
import { useUser } from '../../hooks/useUser';
import { useOutlets, outletLabel } from '../../hooks/useOutlets';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface StandardReportResult {
  reportCode: string;
  columns: string[];
  rows: string[][];
  summary: string[];
}

const RUN_STANDARD_REPORT_QUERY = `
  query RunStandardReport(
    $reportCode: String!
    $fromDate: String!
    $toDate: String!
    $includeRates: Boolean!
  ) {
    runStandardReport(
      reportCode: $reportCode
      fromDate: $fromDate
      toDate: $toDate
      includeRates: $includeRates
    ) {
      reportCode
      columns
      rows
      summary
    }
  }
`;

import { exportReportToPdf } from '../../lib/exportReportPdf';

export type StandardReportCategory =
  | 'FRONT_DESK'
  | 'CASHIERING'
  | 'MANAGER_MIS'
  | 'HOUSEKEEPING'
  | 'POS_FNB';

export interface StandardReportDef {
  code: string;
  name: string;
  category: StandardReportCategory;
  description: string;
  columns: string[];
  supportsRateToggle?: boolean;
}

const CATEGORY_LABELS: Array<{ id: StandardReportCategory; label: string }> = [
  { id: 'FRONT_DESK', label: 'Front Desk & Reservations' },
  { id: 'CASHIERING', label: 'Cashiering & GST' },
  { id: 'MANAGER_MIS', label: 'Manager & MIS' },
  { id: 'HOUSEKEEPING', label: 'Housekeeping' },
  { id: 'POS_FNB', label: 'POS & F&B' },
];

const STANDARD_REPORTS: StandardReportDef[] = [
  // Front Desk & Reservations (REPT07 + REPT08 + REPT00)
  {
    code: 'IH',
    name: 'In-House Guest List',
    category: 'FRONT_DESK',
    description: 'All currently checked-in guests with room, stay dates, pax & balance.',
    columns: ['Res Code', 'Room', 'Guest Name', 'Phone', 'Check-In', 'Check-Out', 'Pax', 'Meal Plan', 'Balance'],
    supportsRateToggle: true,
  },
  {
    code: 'RV01',
    name: 'Pre Check-In Arrivals',
    category: 'FRONT_DESK',
    description: 'Expected arrivals for the selected date range (with or without room rates).',
    columns: ['Res Code', 'Guest Name', 'Category', 'Room', 'Check-In', 'Nights', 'Source', 'Rate/Nt', 'Advance'],
    supportsRateToggle: true,
  },
  {
    code: 'RV83',
    name: 'Departure List',
    category: 'FRONT_DESK',
    description: 'Expected and completed check-outs with pending folio balances.',
    columns: ['Res Code', 'Room', 'Guest Name', 'Check-In', 'Check-Out', 'Status', 'Total', 'Paid', 'Balance Due'],
  },
  {
    code: 'CICOIH',
    name: 'Check-In / Check-Out / In-House',
    category: 'FRONT_DESK',
    description: 'Combined daily front-desk movement register.',
    columns: ['Movement', 'Res Code', 'Room', 'Guest Name', 'Check-In', 'Check-Out', 'Adults', 'Children', 'Status'],
  },
  {
    code: 'POLICE',
    name: 'Police / C-Form Guest Report',
    category: 'FRONT_DESK',
    description: 'Guest identity, ID number, nationality, origin & visit purpose register.',
    columns: ['Room', 'Guest Name', 'Phone', 'Nationality', 'ID Type', 'ID Number', 'City/State', 'Purpose', 'Check-In'],
  },
  {
    code: 'RV01A',
    name: 'Reservations Taken Today',
    category: 'FRONT_DESK',
    description: 'Bookings created during the selected date range by booking source.',
    columns: ['Res Code', 'Created At', 'Guest Name', 'Source', 'Category', 'Stay Dates', 'Total'],
    supportsRateToggle: true,
  },
  {
    code: 'RV01E',
    name: 'Cancelled Reservations',
    category: 'FRONT_DESK',
    description: 'Cancelled bookings with cancellation reason, fee & refund status.',
    columns: ['Res Code', 'Guest Name', 'Stay Dates', 'Cancelled At', 'Reason', 'Cancel Fee', 'Refund'],
  },
  {
    code: 'RV01G',
    name: 'No-Show Guest List',
    category: 'FRONT_DESK',
    description: 'Reservations marked No-Show with retained deposit details.',
    columns: ['Res Code', 'Guest Name', 'Phone', 'Expected Check-In', 'Category', 'Retained Fee'],
  },
  {
    code: 'FD96',
    name: 'Repeat Guest Details',
    category: 'FRONT_DESK',
    description: 'Returning guests with total stays, loyalty tier & lifetime spend.',
    columns: ['Guest Name', 'Phone', 'VIP Tier', 'Total Stays', 'Last Stay', 'Total Revenue'],
  },

  // Cashiering & GST (REPT03 + REPT00)
  {
    code: 'CS',
    name: 'Cash Summary',
    category: 'CASHIERING',
    description: 'Payments collected grouped by Cash, Card, UPI & Bank Transfer.',
    columns: ['Date', 'Receipt #', 'Res Code', 'Guest Name', 'Payment Method', 'Amount'],
  },
  {
    code: 'FCN01',
    name: 'Transaction Register',
    category: 'CASHIERING',
    description: 'All folio line-item postings (Room, Food, Laundry, Spa, Minibar).',
    columns: ['Posted At', 'Folio #', 'Room', 'Category', 'Description', 'Amount', 'Tax', 'Total'],
  },
  {
    code: 'FCN02',
    name: 'Settlements Report',
    category: 'CASHIERING',
    description: 'All folio settlements and advance deposits for the date range.',
    columns: ['Payment Date', 'Receipt #', 'Folio #', 'Guest Name', 'Method', 'Amount'],
  },
  {
    code: 'OBL',
    name: 'Outstanding Balance Report',
    category: 'CASHIERING',
    description: 'Open guest folios with unpaid balances due.',
    columns: ['Folio #', 'Res Code', 'Room', 'Guest Name', 'Status', 'Grand Total', 'Paid', 'Balance Due'],
  },
  {
    code: 'GSTR1',
    name: 'GSTR-1 Tax Summary',
    category: 'CASHIERING',
    description: 'GST tax breakdown by rate slab (5%, 12%, 18%), SAC code & guest GSTIN.',
    columns: ['Date', 'Folio #', 'Guest Name', 'Guest GSTIN', 'SAC', 'Taxable Value', 'GST %', 'CGST', 'SGST', 'Total'],
  },
  {
    code: 'TAX',
    name: 'Tax Register',
    category: 'CASHIERING',
    description: 'Detailed item-wise tax register across rooms and services.',
    columns: ['Date', 'Charge Category', 'Description', 'Taxable Amt', 'Tax Rate %', 'Tax Amt', 'Gross Total'],
  },
  {
    code: 'RATV',
    name: 'Room Rate Variance Report',
    category: 'CASHIERING',
    description: 'Compares category rack rate vs actual charged nightly rate.',
    columns: ['Res Code', 'Room', 'Category', 'Rack Rate', 'Charged Rate', 'Variance', 'Guest Name'],
  },

  // Manager & MIS (REPT05)
  {
    code: 'MFN12',
    name: 'Daily Business Report',
    category: 'MANAGER_MIS',
    description: 'Occupancy %, ADR, RevPAR, room revenue, F&B & collections summary.',
    columns: ['Metric', 'Today', 'Month-to-Date', 'Year-to-Date'],
  },
  {
    code: 'ROOMS_ON_BOOKS',
    name: 'Rooms on Books (Forecast)',
    category: 'MANAGER_MIS',
    description: 'Day-by-day committed room nights, occupancy % & projected revenue.',
    columns: ['Date', 'Total Rooms', 'Booked', 'Available', 'Occupancy %', 'Projected Revenue'],
  },
  {
    code: 'MFN08',
    name: 'Meal Type & Kitchen Count',
    category: 'MANAGER_MIS',
    description: 'Daily Breakfast, Lunch & Dinner guest counts from active meal plans.',
    columns: ['Date', 'Meal Plan', 'Meal Type', 'Rooms', 'Adults', 'Children', 'Total Pax'],
  },
  {
    code: 'MFN06',
    name: 'MIS Revenue Summary',
    category: 'MANAGER_MIS',
    description: 'Revenue breakdown by charge head and booking source.',
    columns: ['Revenue Head', 'Transactions', 'Net Amount', 'Tax', 'Gross Total'],
  },

  // Housekeeping (REPT04)
  {
    code: 'HK02',
    name: 'Housekeeping Status',
    category: 'HOUSEKEEPING',
    description: 'Current room readiness, occupancy & housekeeping task status.',
    columns: ['Room', 'Floor', 'Category', 'Room Status', 'Task Status', 'Assigned To', 'Notes'],
  },
  {
    code: 'HK04',
    name: 'Out of Order Rooms',
    category: 'HOUSEKEEPING',
    description: 'Rooms blocked for maintenance with blocked date range & reason.',
    columns: ['Room', 'Category', 'Blocked From', 'Blocked To', 'Reason', 'Status'],
  },
  {
    code: 'HK14B',
    name: 'Room Cleaning Schedule',
    category: 'HOUSEKEEPING',
    description: 'Daily departure & stayover cleaning schedule.',
    columns: ['Room', 'Floor', 'Task Type', 'Priority', 'Assigned Staff', 'Status'],
  },

  // POS & F&B (POSR01 + POSR02)
  {
    code: 'POSR01001',
    name: 'POS Day Summary',
    category: 'POS_FNB',
    description: 'Daily restaurant/POS sales, discounts, taxes & settlement summary.',
    columns: ['Outlet', 'Checks', 'Gross Sales', 'Discounts', 'Net Sales', 'Tax', 'Total'],
  },
  {
    code: 'POSR01002',
    name: 'POS Item Sales Summary',
    category: 'POS_FNB',
    description: 'Menu item quantity sold & revenue contribution.',
    columns: ['Item Name', 'Category', 'Qty Sold', 'Gross Amount', 'Tax', 'Net Total'],
  },
  {
    code: 'POSR01006',
    name: 'Covers Summary Report',
    category: 'POS_FNB',
    description: 'Total F&B covers served and average check per cover.',
    columns: ['Date', 'Outlet', 'Checks', 'Covers', 'Net Sales', 'Avg Per Cover'],
  },
  {
    code: 'POSR01025',
    name: 'F&B Daily Sales Register',
    category: 'POS_FNB',
    description: 'Bill-by-bill F&B register with payment mode & room-charge settlement.',
    columns: ['Check #', 'Date/Time', 'Table/Room', 'Covers', 'Subtotal', 'Tax', 'Total', 'Settlement'],
  },
];

export const StandardReportsTab: React.FC = () => {
  const { user } = useUser();
  const { outlets } = useOutlets(Boolean(user));
  const activeOutlet = outlets.find(o => o.id === Number(user?.active_outlet_id));
  const activeOutletName = activeOutlet ? outletLabel(activeOutlet) : undefined;
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | StandardReportCategory>('ALL');
  const [search, setSearch] = useState('');
  const [selectedCode, setSelectedCode] = useState<string>(STANDARD_REPORTS[0].code);

  const [today] = useState(() => getTodayIsoDate());
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [includeRates, setIncludeRates] = useState(true);
  const [reportData, setReportData] = useState<StandardReportResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const activeOutletId = user?.active_outlet_id ?? null;
  const [prevOutletId, setPrevOutletId] = useState(activeOutletId);
  if (activeOutletId !== prevOutletId) {
    setPrevOutletId(activeOutletId);
    setReportData(null);
    setRunError(null);
  }

  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isExportMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isExportMenuOpen]);

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    return STANDARD_REPORTS.filter(r => {
      if (selectedCategory !== 'ALL' && r.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, search]);

  const activeReport =
    STANDARD_REPORTS.find(r => r.code === selectedCode) ?? filteredReports[0] ?? STANDARD_REPORTS[0];

  const runReport = async (
    codeOverride?: string,
    fromOverride?: string,
    toOverride?: string,
    ratesOverride?: boolean
  ) => {
    const code = codeOverride ?? activeReport.code;
    const fDate = fromOverride ?? fromDate;
    const tDate = toOverride ?? toDate;
    const rates = ratesOverride ?? includeRates;
    setIsRunning(true);
    setRunError(null);
    try {
      const res = await graphqlRequest<{ runStandardReport: StandardReportResult }>(
        RUN_STANDARD_REPORT_QUERY,
        {
          reportCode: code,
          fromDate: fDate,
          toDate: tDate,
          includeRates: rates,
        }
      );
      setReportData(res.runStandardReport);
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Failed to run report');
      setReportData(null);
    } finally {
      setIsRunning(false);
    }
  };

  const escapeCsvCell = (val: string) => {
    if (/[",\r\n]/.test(val)) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const handleExport = async (format: 'excel' | 'csv' | 'pdf') => {
    setIsExportMenuOpen(false);
    const fileBase = `report-${activeReport.code.toLowerCase()}-${fromDate}-to-${toDate}`;
    const headers =
      reportData && reportData.reportCode === activeReport.code
        ? reportData.columns
        : activeReport.columns.filter(col => includeRates || !col.toLowerCase().includes('rate'));
    const rows =
      reportData && reportData.reportCode === activeReport.code ? reportData.rows : [];

    if (format === 'pdf') {
      await exportReportToPdf({
        title: activeReport.name,
        outletName: activeOutletName,
        subtitle: `${fromDate} → ${toDate}`,
        columns: headers,
        rows,
        summary: reportData?.summary,
      });
      return;
    }

    if (format === 'csv') {
      const lines = [
        headers.map(escapeCsvCell).join(','),
        ...rows.map(row => row.map(cell => escapeCsvCell(String(cell ?? ''))).join(',')),
      ];
      const blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${fileBase}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } else {
      const XLSX = await import('xlsx');
      const aoa = [headers, ...rows];
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = headers.map((h, idx) => {
        const maxCell = rows.reduce((m, r) => Math.max(m, String(r[idx] ?? '').length), h.length);
        return { wch: Math.min(Math.max(maxCell + 4, 14), 42) };
      });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, activeReport.code.slice(0, 31));
      XLSX.writeFile(wb, `${fileBase}.xlsx`);
    }
  };

  return (
    <div className="space-y-4 text-left">
      {/* Category Pills + Search */}
      <div className="p-3 rounded-2xl bg-[var(--card)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={cn(
              'h-8 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer',
              selectedCategory === 'ALL'
                ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                : 'bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            )}
          >
            All ({STANDARD_REPORTS.length})
          </button>
          {CATEGORY_LABELS.map(cat => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={cn(
                'h-8 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer',
                selectedCategory === cat.id
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                  : 'bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-60">
          <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search report name or code..."
            className="h-8 pl-8 text-xs rounded-xl bg-[var(--background)]"
          />
        </div>
      </div>

      {/* Main Split: Left Catalog + Right Runner & Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)] gap-4 items-start">
        {/* Left Report Catalog */}
        <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-[var(--border)] bg-[var(--muted)]/40 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
              Report Catalog
            </span>
            <span className="text-[10px] font-mono text-[var(--muted-foreground)] tabular-nums">
              {filteredReports.length} reports
            </span>
          </div>

          <div className="max-h-[560px] overflow-y-auto divide-y divide-[var(--border)]/60">
            {filteredReports.length === 0 ? (
              <div className="p-4 text-xs text-[var(--muted-foreground)]">
                No matching reports found.
              </div>
            ) : (
              filteredReports.map(rep => {
                const isSelected = rep.code === activeReport.code;
                return (
                  <button
                    key={rep.code}
                    type="button"
                    onClick={() => {
                      setSelectedCode(rep.code);
                      setReportData(null);
                      setRunError(null);
                      void runReport(rep.code);
                    }}
                    className={cn(
                      'w-full px-3.5 py-2.5 text-left transition-colors border-l-2 cursor-pointer',
                      isSelected
                        ? 'border-l-[var(--primary)] bg-[var(--primary)]/10'
                        : 'border-l-transparent hover:bg-[var(--muted)]/40'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'text-xs truncate',
                          isSelected
                            ? 'font-bold text-[var(--primary)]'
                            : 'font-semibold text-[var(--foreground)]'
                        )}
                      >
                        {rep.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[var(--muted)] text-[9px] font-mono font-bold text-[var(--muted-foreground)] shrink-0">
                        {rep.code}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--muted-foreground)] line-clamp-1 mt-0.5">
                      {rep.description}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Report Runner + Preview */}
        <div className="space-y-4 min-w-0">
          {/* Selected Report Header & Filter Bar */}
          <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--border)]/60">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-[var(--foreground)]">
                    {activeReport.name}
                  </h3>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--primary)]/12 text-[var(--primary)] border border-[var(--primary)]/25 font-mono text-[10px] font-bold">
                    {activeReport.code}
                  </span>
                </div>
                <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                  {activeReport.description}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  className="h-8 px-2.5 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </Button>

                <div className="relative" ref={exportMenuRef}>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsExportMenuOpen(prev => !prev)}
                    className="h-8 px-2.5 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[var(--primary)]" />
                    <span>Export</span>
                  </Button>

                  {isExportMenuOpen && (
                    <div className="absolute right-0 mt-1.5 w-44 p-1.5 rounded-xl bg-[var(--card)] border border-[var(--border)] shadow-xl z-30 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => void handleExport('excel')}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]/60 cursor-pointer"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Export Excel (.xlsx)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExport('csv')}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]/60 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                        <span>Export CSV (.csv)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExport('pdf')}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)]/60 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                        <span>Export PDF (.pdf)</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Filter Inputs */}
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                    From Date
                  </label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      type="date"
                      value={fromDate}
                      onChange={e => setFromDate(e.target.value)}
                      className="h-8 pl-8 w-36 text-xs rounded-xl bg-[var(--background)] tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
                    To Date
                  </label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      type="date"
                      value={toDate}
                      min={fromDate}
                      onChange={e => setToDate(e.target.value)}
                      className="h-8 pl-8 w-36 text-xs rounded-xl bg-[var(--background)] tabular-nums"
                    />
                  </div>
                </div>

                {activeReport.supportsRateToggle && (
                  <button
                    type="button"
                    onClick={() => setIncludeRates(v => !v)}
                    className={cn(
                      'h-8 px-3 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer',
                      includeRates
                        ? 'bg-[var(--primary)]/10 border-[var(--primary)]/40 text-[var(--foreground)]'
                        : 'bg-[var(--background)] border-[var(--border)] text-[var(--muted-foreground)]'
                    )}
                  >
                    <span
                      className={cn(
                        'w-4 h-4 rounded-md border flex items-center justify-center',
                        includeRates
                          ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)]'
                          : 'border-[var(--border)] bg-[var(--card)]'
                      )}
                    >
                      {includeRates && <Check className="w-3 h-3" />}
                    </span>
                    <span>Include Room Rates</span>
                  </button>
                )}
              </div>

              <Button
                type="button"
                size="sm"
                disabled={isRunning}
                onClick={() => void runReport()}
                className="h-8 px-4 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] font-bold text-xs gap-1.5 cursor-pointer"
              >
                {isRunning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>{isRunning ? 'Running...' : 'Run Report'}</span>
              </Button>
            </div>
          </div>

          {/* Summary Strip */}
          {reportData &&
            reportData.reportCode === activeReport.code &&
            reportData.summary.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {reportData.summary.map((item, idx) => (
                  <span
                    key={`${item}-${idx}`}
                    className="px-2.5 py-1 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[11px] font-semibold text-[var(--foreground)] tabular-nums"
                  >
                    {item}
                  </span>
                ))}
              </div>
            )}

          {runError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{runError}</span>
            </div>
          )}

          {/* Preview Table */}
          {(() => {
            const hasLive = reportData && reportData.reportCode === activeReport.code;
            const columns = hasLive
              ? reportData.columns
              : activeReport.columns.filter(col => includeRates || !col.toLowerCase().includes('rate'));
            const rows = hasLive ? reportData.rows : [];
            return (
              <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[var(--muted)]/40 border-b border-[var(--border)] text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">
                      <tr>
                        {columns.map(col => (
                          <th key={col} className="py-2.5 px-3 text-left font-semibold whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]/60">
                      {isRunning ? (
                        <tr>
                          <td colSpan={columns.length} className="py-12 px-4 text-center">
                            <Loader2 className="w-6 h-6 text-[var(--primary)] animate-spin mx-auto mb-2" />
                            <div className="text-xs font-semibold text-[var(--foreground)]">
                              Generating {activeReport.name}...
                            </div>
                          </td>
                        </tr>
                      ) : !hasLive ? (
                        <tr>
                          <td colSpan={columns.length} className="py-12 px-4 text-center">
                            <FolderOpen className="w-8 h-8 text-[var(--muted-foreground)]/50 mx-auto mb-2" />
                            <div className="text-xs font-semibold text-[var(--foreground)]">
                              Select filters and click Run Report to view {activeReport.name}
                            </div>
                            <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                              Date Range: <span className="font-mono">{fromDate}</span> →{' '}
                              <span className="font-mono">{toDate}</span>
                            </div>
                          </td>
                        </tr>
                      ) : rows.length === 0 ? (
                        <tr>
                          <td colSpan={columns.length} className="py-12 px-4 text-center">
                            <FolderOpen className="w-8 h-8 text-[var(--muted-foreground)]/50 mx-auto mb-2" />
                            <div className="text-xs font-semibold text-[var(--foreground)]">
                              No records found for {activeReport.name}
                            </div>
                            <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                              Try expanding the date range (<span className="font-mono">{fromDate}</span> →{' '}
                              <span className="font-mono">{toDate}</span>).
                            </div>
                          </td>
                        </tr>
                      ) : (
                        rows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-[var(--muted)]/30 transition-colors">
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="py-2 px-3 text-[var(--foreground)] whitespace-nowrap tabular-nums"
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
