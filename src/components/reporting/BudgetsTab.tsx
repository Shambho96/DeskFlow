import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Save,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Calculator,
  CheckCircle2,
  AlertCircle,
  Check,
  Download,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import {
  saveBudgetsApi,
  useBudgetItems,
  useBudgetMatrix,
  type BudgetDimension,
  type BudgetMonthRow,
} from '../../hooks/useBudgets';
import { useUser } from '../../hooks/useUser';

const DIMENSIONS: Array<{ id: BudgetDimension; label: string }> = [
  { id: 'OCCUPANCY', label: 'Occupancy' },
  { id: 'REVENUE', label: 'Revenue' },
  { id: 'MARKET_SEGMENT', label: 'Market Segment' },
  { id: 'COVERS', label: 'Covers' },
];

function getCurrentFiscalYear(): number {
  const now = new Date();
  return now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
}

export const BudgetsTab: React.FC = () => {
  const { user } = useUser();
  const activeOutletId = user?.active_outlet_id ?? '';
  const [dimension, setDimension] = useState<BudgetDimension>('REVENUE');
  const [fiscalYear, setFiscalYear] = useState<number>(() => getCurrentFiscalYear());
  const [search, setSearch] = useState('');
  const [selectedItemKey, setSelectedItemKey] = useState<string | null>(null);

  // Local edited rows keyed by `${dimension}:${itemKey}:${fiscalYear}`
  const [editedRows, setEditedRows] = useState<BudgetMonthRow[] | null>(null);
  const [editContextKey, setEditContextKey] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isExportMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isExportMenuOpen]);

  // Utilities calculator state
  const [utilBasis, setUtilBasis] = useState<'LAST_YEAR' | 'FIRST_MONTH' | 'EVEN'>('LAST_YEAR');
  const [utilOp, setUtilOp] = useState<'ADD' | 'SUBTRACT' | 'SAME'>('ADD');
  const [utilPct, setUtilPct] = useState<number>(10);
  const [utilEvenTotal, setUtilEvenTotal] = useState<number>(600000);
  const [utilRef, setUtilRef] = useState<'BUDGET' | 'ACTUAL'>('ACTUAL');
  const [applyCurrentYear, setApplyCurrentYear] = useState(true);
  const [applyNextYear, setApplyNextYear] = useState(false);

  const { items, isLoading: itemsLoading } = useBudgetItems(dimension);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      it => it.label.toLowerCase().includes(q) || it.code.toLowerCase().includes(q)
    );
  }, [items, search]);

  const activeItemKey =
    selectedItemKey && items.some(i => i.code === selectedItemKey)
      ? selectedItemKey
      : items[0]?.code ?? null;

  const activeItem = items.find(i => i.code === activeItemKey) ?? null;

  const {
    matrix,
    isLoading: matrixLoading,
    refreshMatrix,
  } = useBudgetMatrix(dimension, activeItemKey, fiscalYear);

  const contextKey = `${activeOutletId}:${dimension}:${activeItemKey ?? ''}:${fiscalYear}`;
  const rows: BudgetMonthRow[] = useMemo(
    () => (editedRows && editContextKey === contextKey ? editedRows : matrix?.rows ?? []),
    [editedRows, editContextKey, contextKey, matrix?.rows]
  );

  const isUnitCount = dimension === 'OCCUPANCY' || dimension === 'COVERS';
  const fmtVal = (n: number) =>
    isUnitCount ? Math.round(n).toLocaleString('en-IN') : formatCurrency(n);

  const updateCell = (
    month: number,
    field: 'currentYearBudget' | 'nextYearBudget',
    value: number
  ) => {
    const safeVal = Number.isFinite(value) && value >= 0 ? value : 0;
    const baseRows = rows.map(r => (r.month === month ? { ...r, [field]: safeVal } : r));
    setEditContextKey(contextKey);
    setEditedRows(baseRows);
    setFeedback(null);
  };

  const handlePopulate = () => {
    if (rows.length === 0) return;
    const multiplier =
      utilOp === 'ADD'
        ? 1 + (utilPct || 0) / 100
        : utilOp === 'SUBTRACT'
          ? Math.max(0, 1 - (utilPct || 0) / 100)
          : 1;

    const firstRow = rows[0];
    const nextRows = rows.map(r => {
      let computed = 0;
      if (utilBasis === 'LAST_YEAR') {
        const base = utilRef === 'BUDGET' ? r.lastYearBudget : r.lastYearActual;
        computed = Number((base * multiplier).toFixed(isUnitCount ? 0 : 2));
      } else if (utilBasis === 'FIRST_MONTH') {
        const base = applyCurrentYear ? firstRow.currentYearBudget : firstRow.nextYearBudget;
        computed = Number((base * multiplier).toFixed(isUnitCount ? 0 : 2));
      } else {
        computed = Number(((utilEvenTotal || 0) / 12).toFixed(isUnitCount ? 0 : 2));
      }

      return {
        ...r,
        currentYearBudget: applyCurrentYear ? computed : r.currentYearBudget,
        nextYearBudget: applyNextYear ? computed : r.nextYearBudget,
      };
    });

    setEditContextKey(contextKey);
    setEditedRows(nextRows);
    setFeedback(null);
  };

  const handleClear = () => {
    if (rows.length === 0) return;
    const nextRows = rows.map(r => ({
      ...r,
      currentYearBudget: applyCurrentYear ? 0 : r.currentYearBudget,
      nextYearBudget: applyNextYear ? 0 : r.nextYearBudget,
    }));
    setEditContextKey(contextKey);
    setEditedRows(nextRows);
    setFeedback(null);
  };

  const handleSave = async () => {
    if (!activeItemKey || rows.length === 0) return;
    setIsSaving(true);
    setFeedback(null);
    try {
      const cells = rows.flatMap(r => [
        { fiscalYear, month: r.month, amount: r.currentYearBudget },
        { fiscalYear: fiscalYear + 1, month: r.month, amount: r.nextYearBudget },
      ]);
      await saveBudgetsApi({ dimension, itemKey: activeItemKey, cells });
      setEditedRows(null);
      await refreshMatrix();
      setFeedback({ type: 'success', text: `Saved budgets for ${activeItem?.label || activeItemKey}.` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save budgets.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        lyB: acc.lyB + r.lastYearBudget,
        lyA: acc.lyA + r.lastYearActual,
        cyB: acc.cyB + r.currentYearBudget,
        cyA: acc.cyA + r.currentYearActual,
        nyB: acc.nyB + r.nextYearBudget,
      }),
      { lyB: 0, lyA: 0, cyB: 0, cyA: 0, nyB: 0 }
    );
  }, [rows]);

  const handleExport = async (format: 'excel' | 'csv') => {
    setIsExportMenuOpen(false);
    if (!activeItemKey || rows.length === 0) return;

    const fyPrevLabel = `${fiscalYear - 1}-${String(fiscalYear).slice(-2)}`;
    const fyCurrLabel = `${fiscalYear}-${String(fiscalYear + 1).slice(-2)}`;
    const fyNextLabel = `${fiscalYear + 1}-${String(fiscalYear + 2).slice(-2)}`;

    const headers = [
      'Month',
      `Budget (${fyPrevLabel})`,
      `Actual (${fyPrevLabel})`,
      `Budget (${fyCurrLabel})`,
      `Actual (${fyCurrLabel})`,
      `Budget (${fyNextLabel})`,
    ];

    const dataRows: Array<Array<string | number>> = rows.map(r => [
      r.monthName,
      r.lastYearBudget,
      r.lastYearActual,
      r.currentYearBudget,
      r.currentYearActual,
      r.nextYearBudget,
    ]);
    dataRows.push(['Total', totals.lyB, totals.lyA, totals.cyB, totals.cyA, totals.nyB]);

    const safeKey = activeItemKey.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
    const fileBase = `budget-${dimension.toLowerCase()}-${safeKey}-fy${fiscalYear}`;

    if (format === 'csv') {
      const escapeCsv = (val: string | number) => {
        const str = String(val ?? '');
        return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
      };
      const csvLines = [headers, ...dataRows].map(line => line.map(escapeCsv).join(','));
      const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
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
      const sheetObjects = dataRows.map(r => {
        const obj: Record<string, string | number> = {};
        headers.forEach((h, idx) => {
          obj[h] = r[idx];
        });
        return obj;
      });
      const ws = XLSX.utils.json_to_sheet(sheetObjects);
      ws['!cols'] = headers.map((h, idx) => ({
        wch: Math.max(h.length + 2, ...dataRows.map(r => String(r[idx]).length + 2), 14),
      }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Budgets');
      XLSX.writeFile(wb, `${fileBase}.xlsx`);
    }
  };

  return (
    <div className="space-y-4 text-left">
      {/* Top Toolbar: Dimensions + Search + Year Switcher + Save */}
      <div className="p-3 rounded-2xl bg-[var(--card)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {DIMENSIONS.map(d => (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                setDimension(d.id);
                setSelectedItemKey(null);
                setEditedRows(null);
                setFeedback(null);
              }}
              className={cn(
                'h-8 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer',
                dimension === d.id
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                  : 'bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-48">
            <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Filter metrics..."
              className="h-8 pl-8 text-xs rounded-xl bg-[var(--background)]"
            />
          </div>

          <div className="inline-flex items-center h-8 bg-[var(--background)] border border-[var(--border)] rounded-xl px-1">
            <button
              type="button"
              onClick={() => {
                setFiscalYear(y => y - 1);
                setEditedRows(null);
              }}
              className="h-6 w-6 flex items-center justify-center rounded-lg hover:bg-[var(--muted)] cursor-pointer"
              title="Previous Fiscal Year"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2.5 text-xs font-bold tabular-nums">
              FY {fiscalYear}–{String(fiscalYear + 1).slice(-2)}
            </span>
            <button
              type="button"
              onClick={() => {
                setFiscalYear(y => y + 1);
                setEditedRows(null);
              }}
              className="h-6 w-6 flex items-center justify-center rounded-lg hover:bg-[var(--muted)] cursor-pointer"
              title="Next Fiscal Year"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refreshMatrix()}
            className="h-8 px-2.5 rounded-xl text-xs cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>

          <div className="relative" ref={exportMenuRef}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={rows.length === 0}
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

          <Button
            type="button"
            size="sm"
            disabled={isSaving || !activeItemKey}
            onClick={() => void handleSave()}
            className="h-8 px-3.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] font-bold text-xs gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Save Budgets'}</span>
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={cn(
            'p-3 rounded-xl border text-xs font-semibold flex items-center gap-2',
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
          )}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Main Split: Left Metric List + Right Monthly Grid & Utilities */}
      <div className="grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)] gap-4 items-start">
        {/* Left Metric List */}
        <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-[var(--border)] bg-[var(--muted)]/40 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
              {DIMENSIONS.find(d => d.id === dimension)?.label} Heads
            </span>
          </div>

          <div className="max-h-[540px] overflow-y-auto divide-y divide-[var(--border)]/60">
            {itemsLoading ? (
              <div className="p-4 text-xs text-[var(--muted-foreground)]">Loading heads...</div>
            ) : filteredItems.length === 0 ? (
              <div className="p-4 text-xs text-[var(--muted-foreground)]">No matching items.</div>
            ) : (
              filteredItems.map(item => {
                const isSelected = item.code === activeItemKey;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => {
                      setSelectedItemKey(item.code);
                      setEditedRows(null);
                      setFeedback(null);
                    }}
                    className={cn(
                      'w-full px-3.5 py-2.5 text-left transition-colors flex items-center justify-between gap-2 cursor-pointer border-l-2',
                      isSelected
                        ? 'border-l-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)] font-bold'
                        : 'border-l-transparent hover:bg-[var(--muted)]/40 text-[var(--foreground)]'
                    )}
                  >
                    <div className="min-w-0">
                      <div className="text-xs truncate">{item.label}</div>
                      <div className="text-[10px] font-mono text-[var(--muted-foreground)]">
                        {item.code}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: 12-Month Matrix + Utilities */}
        <div className="space-y-4 min-w-0">
          <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--muted)]/40 flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--foreground)]">
                Budgets For: {activeItem ? `${activeItem.label} (${activeItem.code})` : '—'}
              </span>
              {editedRows && editContextKey === contextKey && (
                <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                  Unsaved changes
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[var(--muted)]/30 border-b border-[var(--border)] text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">
                  <tr>
                    <th className="py-2.5 px-3 text-left font-semibold">Month</th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      Budget ({fiscalYear - 1}-{String(fiscalYear).slice(-2)})
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      Actual ({fiscalYear - 1}-{String(fiscalYear).slice(-2)})
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold text-[var(--primary)]">
                      Budget ({fiscalYear}-{String(fiscalYear + 1).slice(-2)})
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">
                      Actual ({fiscalYear}-{String(fiscalYear + 1).slice(-2)})
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold text-[var(--primary)]">
                      Budget ({fiscalYear + 1}-{String(fiscalYear + 2).slice(-2)})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] tabular-nums">
                  {matrixLoading ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[var(--muted-foreground)]">
                        Loading fiscal year matrix...
                      </td>
                    </tr>
                  ) : (
                    rows.map(row => (
                      <tr key={row.month} className="hover:bg-[var(--muted)]/20">
                        <td className="py-2 px-3 font-semibold text-[var(--foreground)]">
                          {row.monthName}
                        </td>
                        <td className="py-2 px-3 text-right text-[var(--muted-foreground)]">
                          {fmtVal(row.lastYearBudget)}
                        </td>
                        <td className="py-2 px-3 text-right text-[var(--muted-foreground)]">
                          {fmtVal(row.lastYearActual)}
                        </td>
                        <td className="py-1.5 px-2 text-right">
                          <Input
                            type="number"
                            min={0}
                            step={isUnitCount ? 1 : 100}
                            value={row.currentYearBudget}
                            onChange={e =>
                              updateCell(row.month, 'currentYearBudget', Number(e.target.value))
                            }
                            className="h-8 w-28 ml-auto text-right text-xs font-bold rounded-lg bg-[var(--background)] border-[var(--primary)]/35 focus-visible:ring-[var(--primary)]/25 tabular-nums"
                          />
                        </td>
                        <td className="py-2 px-3 text-right font-medium text-[var(--foreground)]">
                          {fmtVal(row.currentYearActual)}
                        </td>
                        <td className="py-1.5 px-2 text-right">
                          <Input
                            type="number"
                            min={0}
                            step={isUnitCount ? 1 : 100}
                            value={row.nextYearBudget}
                            onChange={e =>
                              updateCell(row.month, 'nextYearBudget', Number(e.target.value))
                            }
                            className="h-8 w-28 ml-auto text-right text-xs font-bold rounded-lg bg-[var(--background)] border-[var(--primary)]/35 focus-visible:ring-[var(--primary)]/25 tabular-nums"
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {rows.length > 0 && (
                  <tfoot className="bg-[var(--muted)]/40 border-t border-[var(--border)] font-bold tabular-nums">
                    <tr>
                      <td className="py-2.5 px-3">Total</td>
                      <td className="py-2.5 px-3 text-right">{fmtVal(totals.lyB)}</td>
                      <td className="py-2.5 px-3 text-right">{fmtVal(totals.lyA)}</td>
                      <td className="py-2.5 px-3 text-right text-[var(--primary)]">
                        {fmtVal(totals.cyB)}
                      </td>
                      <td className="py-2.5 px-3 text-right">{fmtVal(totals.cyA)}</td>
                      <td className="py-2.5 px-3 text-right text-[var(--primary)]">
                        {fmtVal(totals.nyB)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Utilities Auto-Populate Box */}
          <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-3.5">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border)]/60">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--foreground)]">
                <span className="w-6 h-6 rounded-lg bg-[var(--primary)]/12 border border-[var(--primary)]/25 flex items-center justify-center shrink-0">
                  <Calculator className="w-3.5 h-3.5 text-[var(--primary)]" />
                </span>
                <span>Utilities — Bulk Populate Targets</span>
              </div>
              <span className="text-[11px] text-[var(--muted-foreground)]">
                Auto-fill monthly cells before saving
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Basis
                </div>
                <div className="space-y-1.5">
                  {(
                    [
                      { id: 'LAST_YEAR', label: 'Based on Last Year' },
                      { id: 'FIRST_MONTH', label: 'Based on First Month (April)' },
                      { id: 'EVEN', label: 'Evenly Distribute Annual Target' },
                    ] as const
                  ).map(opt => {
                    const active = utilBasis === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setUtilBasis(opt.id)}
                        className={cn(
                          'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer',
                          active
                            ? 'bg-[var(--primary)]/10 border-[var(--primary)]/40 text-[var(--foreground)] font-semibold'
                            : 'bg-[var(--background)] border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                        )}
                      >
                        <span
                          className={cn(
                            'w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0',
                            active
                              ? 'border-[var(--primary)]'
                              : 'border-[var(--muted-foreground)]/50'
                          )}
                        >
                          {active && <span className="w-2 h-2 rounded-full bg-[var(--primary)]" />}
                        </span>
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                {utilBasis === 'EVEN' ? (
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)] mb-1.5">
                      Annual Target
                    </div>
                    <Input
                      type="number"
                      min={0}
                      value={utilEvenTotal}
                      onChange={e => setUtilEvenTotal(Number(e.target.value) || 0)}
                      className="h-9 text-xs font-bold rounded-xl bg-[var(--background)] tabular-nums"
                    />
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                        Adjustment
                      </div>
                      <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--muted)] border border-[var(--border)]">
                        {(
                          [
                            { id: 'ADD', label: 'Add' },
                            { id: 'SUBTRACT', label: 'Subtract' },
                            { id: 'SAME', label: 'Keep Same' },
                          ] as const
                        ).map(op => (
                          <button
                            key={op.id}
                            type="button"
                            onClick={() => setUtilOp(op.id)}
                            className={cn(
                              'px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer',
                              utilOp === op.id
                                ? 'bg-[var(--card)] text-[var(--foreground)] shadow-2xs'
                                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                            )}
                          >
                            {op.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {utilOp !== 'SAME' && (
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min={0}
                          max={500}
                          value={utilPct}
                          onChange={e => setUtilPct(Number(e.target.value) || 0)}
                          className="h-8 w-24 text-xs font-bold rounded-xl bg-[var(--background)] tabular-nums"
                        />
                        <span className="text-xs font-semibold text-[var(--muted-foreground)]">%</span>
                      </div>
                    )}

                    {utilBasis === 'LAST_YEAR' && (
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                          Compare Against
                        </div>
                        <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--muted)] border border-[var(--border)]">
                          {(
                            [
                              { id: 'BUDGET', label: 'Last Yr Budget' },
                              { id: 'ACTUAL', label: 'Last Yr Actual' },
                            ] as const
                          ).map(refOpt => (
                            <button
                              key={refOpt.id}
                              type="button"
                              onClick={() => setUtilRef(refOpt.id)}
                              className={cn(
                                'px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer',
                                utilRef === refOpt.id
                                  ? 'bg-[var(--card)] text-[var(--foreground)] shadow-2xs'
                                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                              )}
                            >
                              {refOpt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                    Apply To
                  </div>
                  {(
                    [
                      {
                        checked: applyCurrentYear,
                        toggle: () => setApplyCurrentYear(v => !v),
                        label: `Current Year (${fiscalYear}-${String(fiscalYear + 1).slice(-2)})`,
                      },
                      {
                        checked: applyNextYear,
                        toggle: () => setApplyNextYear(v => !v),
                        label: `Next Year (${fiscalYear + 1}-${String(fiscalYear + 2).slice(-2)})`,
                      },
                    ] as const
                  ).map(target => (
                    <button
                      key={target.label}
                      type="button"
                      onClick={target.toggle}
                      className={cn(
                        'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer',
                        target.checked
                          ? 'bg-[var(--primary)]/10 border-[var(--primary)]/40 text-[var(--foreground)] font-semibold'
                          : 'bg-[var(--background)] border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                      )}
                    >
                      <span
                        className={cn(
                          'w-4 h-4 rounded-md border flex items-center justify-center shrink-0',
                          target.checked
                            ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)]'
                            : 'border-[var(--border)] bg-[var(--card)]'
                        )}
                      >
                        {target.checked && <Check className="w-3 h-3" />}
                      </span>
                      <span>{target.label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handlePopulate}
                    className="flex-1 h-8 px-3 rounded-xl bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] font-bold text-xs cursor-pointer"
                  >
                    Populate
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleClear}
                    className="h-8 px-3 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Clear
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
