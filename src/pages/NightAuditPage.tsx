import React, { useState } from 'react';
import {
  Lock,
  Printer,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  History,
  DollarSign,
  CreditCard,
  QrCode,
  Landmark,
  RotateCcw,
  BedDouble,
  TrendingUp,
  Receipt,
  Wallet,
  ShieldCheck,
  ClipboardCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useUser } from '../hooks/useUser';
import { useNightAudit } from '../hooks/useOperations';
import { getTodayIsoDate } from '../lib/bookingValidation';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { DatePicker } from '../components/ui/DatePicker';
import { Badge } from '../components/ui/Badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/Tabs';
import { cn, formatCurrency } from '../lib/utils';

export const NightAuditPage: React.FC = () => {
  const { user } = useUser();
  const todayIso = getTodayIsoDate();

  const [activeTab, setActiveTab] = useState<'audit' | 'history'>('audit');
  const [auditDate, setAuditDate] = useState<string>(todayIso);
  const {
    preview,
    history,
    isPreviewLoading,
    isHistoryLoading,
    refreshPreview,
    refreshHistory,
    runNightAudit,
  } = useNightAudit(auditDate, true, activeTab === 'history');

  const [selectedNoShowIds, setSelectedNoShowIds] = useState<number[]>([]);
  const [selectedOverstayIds, setSelectedOverstayIds] = useState<number[]>([]);
  const [voidNoShowBalance, setVoidNoShowBalance] = useState<boolean>(false);
  const [discrepancy, setDiscrepancy] = useState<string>('0');
  const [closingNotes, setClosingNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const activeOutletId = user?.active_outlet_id ?? null;
  const [prevOutletId, setPrevOutletId] = useState(activeOutletId);
  if (activeOutletId !== prevOutletId) {
    setPrevOutletId(activeOutletId);
    setSelectedNoShowIds([]);
    setSelectedOverstayIds([]);
    setVoidNoShowBalance(false);
    setDiscrepancy('0');
    setClosingNotes('');
  }

  const staffName = user?.name || user?.email || 'Front Desk';
  const cashCollected = preview?.cashCollected ?? 0;
  const cardCollected = preview?.cardCollected ?? 0;
  const upiCollected = preview?.upiCollected ?? 0;
  const bankCollected = preview?.bankTransferCollected ?? 0;
  const refundsIssued = preview?.refundsIssued ?? 0;
  const totalPayments = preview?.totalPayments ?? 0;

  const noShowCandidates = preview?.noShowCandidates ?? [];
  const overstays = preview?.overstays ?? [];
  const pendingFolioBalances = preview?.pendingFolioBalances ?? [];
  const openPosCount = preview?.openPosCount ?? 0;

  const totalWarnings =
    noShowCandidates.length + overstays.length + pendingFolioBalances.length + (openPosCount > 0 ? 1 : 0);

  const toggleId = (list: number[], id: number, setter: (next: number[]) => void) => {
    setter(list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  };

  const handleAuditDateChange = (nextDate: string) => {
    setAuditDate(nextDate || todayIso);
    setSelectedNoShowIds([]);
    setSelectedOverstayIds([]);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      if (activeTab === 'history') {
        await refreshHistory();
      } else {
        await refreshPreview();
      }
      toast.success('Night Audit data refreshed.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleCloseDay = async () => {
    setSubmitting(true);
    try {
      const parsedDisc = Number(discrepancy || 0);
      const noteParts: string[] = [];
      if (Number.isFinite(parsedDisc) && parsedDisc !== 0) {
        noteParts.push(`Cash Discrepancy: ${parsedDisc > 0 ? '+' : ''}${formatCurrency(parsedDisc)}`);
      }
      if (closingNotes.trim()) {
        noteParts.push(closingNotes.trim());
      }
      await runNightAudit({
        auditDate: preview?.auditDate || auditDate,
        markNoShowIds: selectedNoShowIds.length > 0 ? selectedNoShowIds : undefined,
        extendOverstayIds: selectedOverstayIds.length > 0 ? selectedOverstayIds : undefined,
        notes: noteParts.length > 0 ? noteParts.join(' | ') : undefined,
        voidNoShowBalance,
      });
      toast.success(`Night Audit completed and locked for ${preview?.auditDate || auditDate}.`);
      setSelectedNoShowIds([]);
      setSelectedOverstayIds([]);
      setDiscrepancy('0');
      setClosingNotes('');
      setVoidNoShowBalance(false);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to run Night Audit.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[var(--primary)]/12 border border-[var(--primary)]/25 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[var(--primary)]" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-extrabold tracking-tight text-[var(--foreground)]">
                  Night Audit &amp; Business Day Close
                </h1>
                <Badge
                  variant={preview?.isClosed ? 'clean' : 'dirty'}
                  className={cn(
                    'text-[11px] font-bold px-2.5 py-0.5 rounded-full border',
                    preview?.isClosed
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                  )}
                >
                  {isPreviewLoading ? 'Loading...' : preview?.isClosed ? 'Audit Completed' : 'Pending Close'}
                </Badge>
              </div>
              <p className="text-xs text-[var(--muted-foreground)] mt-1">
                Validate arrivals, departures &amp; folio balances, reconcile daily collections, and lock the business day.
                <span className="ml-2 font-semibold text-[var(--foreground)]">Auditor: {staffName}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="w-44">
              <DatePicker
                value={auditDate}
                max={todayIso}
                onChange={handleAuditDateChange}
                variant="input"
                align="end"
                ariaLabel="Night audit business date"
                className="h-9 text-xs font-semibold rounded-xl"
              />
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={refreshing}
              onClick={handleRefresh}
              className="h-9 px-3 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', refreshing && 'animate-spin')} />
              <span>Refresh</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="h-9 px-3 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </Button>

            {activeTab === 'audit' && (
              <Button
                type="button"
                size="sm"
                disabled={submitting || isPreviewLoading || Boolean(preview?.isClosed)}
                onClick={handleCloseDay}
                className="h-9 px-4 rounded-xl text-xs font-bold gap-1.5 bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 shadow-sm cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {submitting
                    ? 'Running Audit...'
                    : preview?.isClosed
                      ? 'Day Closed'
                      : 'Lock & Close Day'}
                </span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main Workspace Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={val => setActiveTab(val as 'audit' | 'history')}
        className="w-full space-y-5"
      >
        <div className="border-b border-[var(--border)]">
          <TabsList className="bg-transparent p-0 h-auto gap-1 rounded-none">
            <TabsTrigger
              value="audit"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-[var(--primary)] data-[state=active]:bg-[var(--primary)]/5 data-[state=active]:text-[var(--primary)] data-[state=active]:shadow-none text-xs font-bold gap-1.5 px-4 py-2.5 cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Run Audit ({auditDate})</span>
            </TabsTrigger>
            <TabsTrigger
              value="history"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-[var(--primary)] data-[state=active]:bg-[var(--primary)]/5 data-[state=active]:text-[var(--primary)] data-[state=active]:shadow-none text-xs font-bold gap-1.5 px-4 py-2.5 cursor-pointer"
            >
              <History className="w-4 h-4" />
              <span>Audit History</span>
              <span className="ml-1 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-[var(--muted)] text-[var(--foreground)] tabular-nums">
                {history.length}
              </span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: Current Business Day Audit */}
        <TabsContent value="audit" className="mt-0 space-y-6">
          {/* 4-Column KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--muted-foreground)]">
                <span>Occupancy</span>
                <BedDouble className="w-4 h-4 text-[var(--primary)]" />
              </div>
              <div className="text-2xl font-extrabold font-mono tracking-tight text-[var(--foreground)] tabular-nums">
                {preview ? `${preview.occupiedRooms} / ${preview.totalRooms}` : '—'}
              </div>
              <div className="space-y-1.5">
                <div className="h-1.5 w-full rounded-full bg-[var(--muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--primary)] transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, preview?.occupancyPct ?? 0))}%` }}
                  />
                </div>
                <div className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                  {preview ? `${preview.occupancyPct}% rooms occupied` : 'Loading occupancy...'}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--muted-foreground)]">
                <span>Room Revenue</span>
                <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="text-2xl font-extrabold font-mono tracking-tight text-[var(--foreground)] tabular-nums">
                {formatCurrency(preview?.roomRevenue ?? 0)}
              </div>
              <div className="text-[11px] font-semibold text-[var(--muted-foreground)] font-mono">
                ADR: <strong className="text-[var(--foreground)]">{formatCurrency(preview?.adr ?? 0)}</strong> · RevPAR:{' '}
                <strong className="text-[var(--foreground)]">{formatCurrency(preview?.revpar ?? 0)}</strong>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--muted-foreground)]">
                <span>POS &amp; Tax Revenue</span>
                <Receipt className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="text-2xl font-extrabold font-mono tracking-tight text-[var(--foreground)] tabular-nums">
                {formatCurrency(preview?.posRevenue ?? 0)}
              </div>
              <div className="text-[11px] font-semibold text-[var(--muted-foreground)] font-mono">
                GST / Taxes: <strong className="text-[var(--foreground)]">{formatCurrency(preview?.taxRevenue ?? 0)}</strong>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--muted-foreground)]">
                <span>Net Payments Collected</span>
                <Wallet className="w-4 h-4 text-[var(--primary)]" />
              </div>
              <div className="text-2xl font-extrabold font-mono tracking-tight text-[var(--primary)] tabular-nums">
                {formatCurrency(totalPayments)}
              </div>
              <div className="text-[11px] font-semibold text-[var(--muted-foreground)] font-mono">
                {refundsIssued > 0
                  ? `After ${formatCurrency(refundsIssued)} refund(s)`
                  : 'All settled folio receipts'}
              </div>
            </div>
          </div>

          {/* 12-Column Split Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 Cols: Validation Checklist */}
            <div className="lg:col-span-7 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-6 space-y-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
                <div>
                  <h2 className="text-sm font-extrabold text-[var(--foreground)]">
                    Pre-Audit Validation Checklist
                  </h2>
                  <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                    Review open arrivals, overstays, unsettled folios, and POS tabs before closing {auditDate}.
                  </p>
                </div>
                <span
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[11px] font-bold border',
                    totalWarnings === 0
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                  )}
                >
                  {totalWarnings === 0 ? 'All Checks Passed' : `${totalWarnings} Item(s) to Review`}
                </span>
              </div>

              {preview?.isClosed ? (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 flex items-center gap-3 text-xs font-semibold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>
                    Night Audit for <strong className="font-mono">{preview.auditDate}</strong> is already locked and completed. Switch to the Audit History tab to inspect the finalized snapshot.
                  </span>
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  {openPosCount > 0 && (
                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>
                          <strong>{openPosCount}</strong> open POS dining / room-service order(s) remain unsettled.
                        </span>
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500/20">
                        Warning
                      </span>
                    </div>
                  )}

                  {/* Pending Arrivals / No-Show Candidates */}
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] overflow-hidden">
                    <div className="px-4 py-3 bg-[var(--muted)]/40 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[var(--foreground)]">
                          Pending Arrivals / No-Show Candidates
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400">
                          {noShowCandidates.length}
                        </span>
                      </div>
                      {noShowCandidates.length > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setSelectedNoShowIds(
                              selectedNoShowIds.length === noShowCandidates.length
                                ? []
                                : noShowCandidates.map(r => r.id)
                            )
                          }
                          className="h-7 px-2.5 text-[11px] font-bold text-[var(--primary)] cursor-pointer"
                        >
                          {selectedNoShowIds.length === noShowCandidates.length
                            ? 'Clear Selection'
                            : 'Select All No-Show'}
                        </Button>
                      )}
                    </div>
                    {noShowCandidates.length === 0 ? (
                      <div className="px-4 py-3 text-[var(--muted-foreground)] flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        No pending arrivals remaining for {auditDate}.
                      </div>
                    ) : (
                      <div className="p-3 space-y-2">
                        <div className="max-h-52 overflow-y-auto divide-y divide-[var(--border)]">
                          {noShowCandidates.map(r => (
                            <label
                              key={r.id}
                              htmlFor={`na-ns-${r.id}`}
                              className="flex items-center justify-between gap-3 py-2 px-2 rounded-lg hover:bg-[var(--muted)]/40 cursor-pointer transition-colors"
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <input
                                  id={`na-ns-${r.id}`}
                                  name={`no_show_${r.id}`}
                                  type="checkbox"
                                  checked={selectedNoShowIds.includes(r.id)}
                                  onChange={() => toggleId(selectedNoShowIds, r.id, setSelectedNoShowIds)}
                                  className="w-4 h-4 accent-[var(--primary)] shrink-0"
                                />
                                <span className="font-mono font-bold text-[var(--foreground)] shrink-0">
                                  {r.reservationCode}
                                </span>
                                <span className="truncate font-medium">{r.guest.fullName}</span>
                                {r.roomNumber && (
                                  <span className="text-[var(--muted-foreground)] shrink-0">· Rm {r.roomNumber}</span>
                                )}
                              </span>
                              <span className="font-mono text-[11px] text-[var(--muted-foreground)] shrink-0">
                                Paid {formatCurrency(r.paidAmount ?? 0)}
                              </span>
                            </label>
                          ))}
                        </div>
                        {selectedNoShowIds.length > 0 && (
                          <label
                            htmlFor="na-void-no-show-balance"
                            className="flex items-center gap-2 pt-2.5 px-2 border-t border-[var(--border)] text-[11px] font-medium text-[var(--muted-foreground)] cursor-pointer"
                          >
                            <input
                              id="na-void-no-show-balance"
                              name="voidNoShowBalance"
                              type="checkbox"
                              checked={voidNoShowBalance}
                              onChange={e => setVoidNoShowBalance(e.target.checked)}
                              className="w-4 h-4 accent-[var(--primary)]"
                            />
                            <span>
                              Void paid balance (₹0 retention) for selected no-shows if no cancellation policy is configured
                            </span>
                          </label>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Pending Departures / Overstays */}
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] overflow-hidden">
                    <div className="px-4 py-3 bg-[var(--muted)]/40 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[var(--foreground)]">
                          Pending Departures / Overstays
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-400">
                          {overstays.length}
                        </span>
                      </div>
                      {overstays.length > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setSelectedOverstayIds(
                              selectedOverstayIds.length === overstays.length
                                ? []
                                : overstays.map(r => r.id)
                            )
                          }
                          className="h-7 px-2.5 text-[11px] font-bold text-[var(--primary)] cursor-pointer"
                        >
                          {selectedOverstayIds.length === overstays.length
                            ? 'Clear Selection'
                            : 'Extend All +1 Night'}
                        </Button>
                      )}
                    </div>
                    {overstays.length === 0 ? (
                      <div className="px-4 py-3 text-[var(--muted-foreground)] flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        No overdue departures or overstays found.
                      </div>
                    ) : (
                      <div className="p-3 max-h-52 overflow-y-auto divide-y divide-[var(--border)]">
                        {overstays.map(r => (
                          <label
                            key={r.id}
                            htmlFor={`na-os-${r.id}`}
                            className="flex items-center justify-between gap-3 py-2 px-2 rounded-lg hover:bg-[var(--muted)]/40 cursor-pointer transition-colors"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <input
                                id={`na-os-${r.id}`}
                                name={`overstay_${r.id}`}
                                type="checkbox"
                                checked={selectedOverstayIds.includes(r.id)}
                                onChange={() => toggleId(selectedOverstayIds, r.id, setSelectedOverstayIds)}
                                className="w-4 h-4 accent-[var(--primary)] shrink-0"
                              />
                              <span className="font-mono font-bold text-[var(--foreground)] shrink-0">
                                {r.reservationCode}
                              </span>
                              <span className="truncate font-medium">{r.guest.fullName}</span>
                              {r.roomNumber && (
                                <span className="text-[var(--muted-foreground)] shrink-0">· Rm {r.roomNumber}</span>
                              )}
                            </span>
                            <span className="font-mono text-[11px] font-semibold text-rose-600 dark:text-rose-400 shrink-0">
                              Due {formatCurrency(r.balanceDue)}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Pending Folio Balances */}
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] overflow-hidden">
                    <div className="px-4 py-3 bg-[var(--muted)]/40 border-b border-[var(--border)] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[var(--foreground)]">Pending Folio Balances</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--muted)] text-[var(--foreground)]">
                          {pendingFolioBalances.length}
                        </span>
                      </div>
                    </div>
                    {pendingFolioBalances.length === 0 ? (
                      <div className="px-4 py-3 text-[var(--muted-foreground)] flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        All departure folios are settled.
                      </div>
                    ) : (
                      <div className="p-3 max-h-48 overflow-y-auto divide-y divide-[var(--border)]">
                        {pendingFolioBalances.map(r => (
                          <div
                            key={r.id}
                            className="flex items-center justify-between gap-3 py-2 px-2 text-[11px]"
                          >
                            <div className="min-w-0 truncate">
                              <strong className="font-mono text-[var(--foreground)]">{r.reservationCode}</strong>
                              <span className="mx-1.5 text-[var(--muted-foreground)]">·</span>
                              <span className="font-medium">{r.guest.fullName}</span>
                              {r.roomNumber && (
                                <span className="text-[var(--muted-foreground)]"> (Rm {r.roomNumber})</span>
                              )}
                            </div>
                            <span className="font-mono font-bold text-amber-600 dark:text-amber-400 shrink-0">
                              {formatCurrency(r.balanceDue)} due
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Right 5 Cols: Payment Reconciliation & Close Controls */}
            <div className="lg:col-span-5 space-y-5">
              {/* Payment Reconciliation */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-6 space-y-4 shadow-2xs">
                <div className="pb-3 border-b border-[var(--border)]">
                  <h2 className="text-sm font-extrabold text-[var(--foreground)]">
                    Payment Reconciliation
                  </h2>
                  <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                    Folio collections &amp; refunds recorded on {auditDate}.
                  </p>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between py-1">
                    <span className="flex items-center gap-2 text-[var(--muted-foreground)] font-medium">
                      <DollarSign className="w-4 h-4 text-[var(--primary)]" /> Cash Drawer
                    </span>
                    <span className="font-mono font-bold text-[var(--foreground)]">
                      {formatCurrency(cashCollected)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="flex items-center gap-2 text-[var(--muted-foreground)] font-medium">
                      <CreditCard className="w-4 h-4 text-[var(--muted-foreground)]" /> Card Terminals
                    </span>
                    <span className="font-mono font-bold text-[var(--foreground)]">
                      {formatCurrency(cardCollected)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="flex items-center gap-2 text-[var(--muted-foreground)] font-medium">
                      <QrCode className="w-4 h-4 text-[var(--muted-foreground)]" /> UPI / QR Receipts
                    </span>
                    <span className="font-mono font-bold text-[var(--foreground)]">
                      {formatCurrency(upiCollected)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="flex items-center gap-2 text-[var(--muted-foreground)] font-medium">
                      <Landmark className="w-4 h-4 text-[var(--muted-foreground)]" /> Bank Transfer
                    </span>
                    <span className="font-mono font-bold text-[var(--foreground)]">
                      {formatCurrency(bankCollected)}
                    </span>
                  </div>
                  {refundsIssued > 0 && (
                    <div className="flex items-center justify-between py-1 text-rose-600 dark:text-rose-400">
                      <span className="flex items-center gap-2 font-medium">
                        <RotateCcw className="w-4 h-4" /> Refunds Issued
                      </span>
                      <span className="font-mono font-bold">- {formatCurrency(refundsIssued)}</span>
                    </div>
                  )}

                  <div className="pt-3 mt-1 border-t border-[var(--border)] flex items-center justify-between text-sm font-extrabold">
                    <span>Net Payments Collected</span>
                    <span className="font-mono text-[var(--primary)]">{formatCurrency(totalPayments)}</span>
                  </div>
                </div>
              </div>

              {/* Shift Handover & Close Form */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-6 space-y-4 shadow-2xs">
                <div className="pb-3 border-b border-[var(--border)]">
                  <h2 className="text-sm font-extrabold text-[var(--foreground)]">
                    Shift Handover &amp; Lock
                  </h2>
                  <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                    Record drawer variance and handover instructions before locking the day.
                  </p>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div>
                    <label
                      htmlFor="na-cash-discrepancy"
                      className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1.5"
                    >
                      Cash Counted Discrepancy (₹)
                    </label>
                    <Input
                      id="na-cash-discrepancy"
                      name="cashDiscrepancy"
                      type="number"
                      step="0.01"
                      placeholder="0 (Exact Match)"
                      value={discrepancy}
                      disabled={Boolean(preview?.isClosed)}
                      onChange={e => setDiscrepancy(e.target.value)}
                      className="h-9 rounded-xl text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="na-handover-notes"
                      className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1.5"
                    >
                      Handover Note for Morning Shift
                    </label>
                    <textarea
                      id="na-handover-notes"
                      name="handoverNotes"
                      rows={3}
                      placeholder="e.g. Room 201 arriving late, cash envelope sealed in safe..."
                      value={closingNotes}
                      disabled={Boolean(preview?.isClosed)}
                      onChange={e => setClosingNotes(e.target.value)}
                      className="w-full p-3 rounded-xl border border-[var(--border)] bg-[var(--background)] text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:border-[var(--primary)] transition-colors disabled:opacity-50"
                    />
                  </div>

                  {(selectedNoShowIds.length > 0 || selectedOverstayIds.length > 0) && !preview?.isClosed && (
                    <div className="p-3 rounded-xl bg-[var(--primary)]/10 border border-[var(--primary)]/25 text-[11px] font-semibold text-[var(--foreground)]">
                      Queued on close:
                      {selectedNoShowIds.length > 0 && ` Mark ${selectedNoShowIds.length} No-Show(s)`}
                      {selectedNoShowIds.length > 0 && selectedOverstayIds.length > 0 && ' ·'}
                      {selectedOverstayIds.length > 0 && ` Extend ${selectedOverstayIds.length} Overstay(s) +1 Night`}
                    </div>
                  )}

                  <Button
                    type="button"
                    disabled={submitting || isPreviewLoading || Boolean(preview?.isClosed)}
                    onClick={handleCloseDay}
                    className="w-full h-10 rounded-xl text-xs font-bold gap-2 bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 shadow-sm cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    <span>
                      {submitting
                        ? 'Closing Business Day...'
                        : preview?.isClosed
                          ? `Audit Locked for ${preview.auditDate}`
                          : `Lock & Close Night Audit (${auditDate})`}
                    </span>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Tab 2: Audit History */}
        <TabsContent value="history" className="mt-0">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden shadow-2xs">
            <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-[var(--foreground)]">Completed Night Audits</h2>
                <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                  Immutable end-of-day financial snapshots for this property.
                </p>
              </div>
            </div>

            {isHistoryLoading ? (
              <div className="p-10 text-center text-xs text-[var(--muted-foreground)]">
                Loading Night Audit history...
              </div>
            ) : history.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <History className="w-8 h-8 text-[var(--muted-foreground)]/50 mx-auto" />
                <div className="text-sm font-bold text-[var(--foreground)]">No Completed Night Audits Yet</div>
                <p className="text-xs text-[var(--muted-foreground)]">
                  Close your first business day from the Run Audit tab to generate a permanent snapshot here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--muted)]/40 text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                      <th className="py-3 px-4">Business Date</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Occupancy</th>
                      <th className="py-3 px-4 text-right">Room Rev</th>
                      <th className="py-3 px-4 text-right">POS Rev</th>
                      <th className="py-3 px-4 text-right">Tax</th>
                      <th className="py-3 px-4 text-right">Net Paid</th>
                      <th className="py-3 px-4 text-right">ADR / RevPAR</th>
                      <th className="py-3 px-4">NS / OS</th>
                      <th className="py-3 px-4">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {history.map(item => (
                      <tr key={item.id} className="hover:bg-[var(--muted)]/30 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-[var(--foreground)] whitespace-nowrap">
                          {item.auditDate}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                            {item.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono whitespace-nowrap">
                          {item.occupiedRooms}/{item.totalRooms} ({item.occupancyPct}%)
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold whitespace-nowrap">
                          {formatCurrency(item.roomRevenue)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono whitespace-nowrap">
                          {formatCurrency(item.posRevenue ?? 0)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono whitespace-nowrap">
                          {formatCurrency(item.taxRevenue ?? 0)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-[var(--primary)] whitespace-nowrap">
                          {formatCurrency(item.paymentsCollected ?? 0)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono whitespace-nowrap">
                          {formatCurrency(item.adr)} / {formatCurrency(item.revpar)}
                        </td>
                        <td className="py-3 px-4 font-mono whitespace-nowrap">
                          {item.noShowsMarked} NS · {item.overstaysExtended} OS
                        </td>
                        <td className="py-3 px-4 text-[var(--muted-foreground)] max-w-[220px] truncate" title={item.notes || ''}>
                          {item.notes || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};
