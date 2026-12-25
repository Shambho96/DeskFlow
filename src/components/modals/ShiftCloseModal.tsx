import React, { useState } from 'react';
import {
  DollarSign,
  CreditCard,
  QrCode,
  Landmark,
  Lock,
  Printer,
  CheckCircle2,
  AlertTriangle,
  History,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { useModal } from '../../context/ModalContext';
import { useUser } from '../../hooks/useUser';
import { useNightAudit } from '../../hooks/useOperations';
import { getTodayIsoDate } from '../../lib/bookingValidation';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { cn, formatCurrency } from '../../lib/utils';

export const ShiftCloseModal: React.FC = () => {
  const { isShiftCloseOpen, closeShiftClose } = useModal();
  const { user } = useUser();
  const todayIso = getTodayIsoDate();

  const [activeTab, setActiveTab] = useState<'audit' | 'history'>('audit');
  const [auditDate, setAuditDate] = useState<string>(todayIso);
  const { preview, history, isPreviewLoading, runNightAudit } = useNightAudit(
    auditDate,
    isShiftCloseOpen
  );

  const [selectedNoShowIds, setSelectedNoShowIds] = useState<number[]>([]);
  const [selectedOverstayIds, setSelectedOverstayIds] = useState<number[]>([]);
  const [voidNoShowBalance, setVoidNoShowBalance] = useState<boolean>(false);
  const [discrepancy, setDiscrepancy] = useState<number>(0);
  const [closingNotes, setClosingNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [closed, setClosed] = useState(false);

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

  const toggleId = (list: number[], id: number, setter: (next: number[]) => void) => {
    setter(list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  };

  const handleAuditDateChange = (nextDate: string) => {
    setAuditDate(nextDate || todayIso);
    setSelectedNoShowIds([]);
    setSelectedOverstayIds([]);
  };

  const handleCloseShift = async () => {
    setSubmitting(true);
    try {
      const noteParts: string[] = [];
      if (discrepancy !== 0) {
        noteParts.push(`Cash Discrepancy: ${discrepancy > 0 ? '+' : ''}${formatCurrency(discrepancy)}`);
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
      toast.success(`Night audit completed for ${preview?.auditDate || auditDate}.`);
      setSelectedNoShowIds([]);
      setSelectedOverstayIds([]);
      setDiscrepancy(0);
      setClosingNotes('');
      setClosed(true);
      setTimeout(() => {
        setClosed(false);
        closeShiftClose();
      }, 1500);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to run night audit.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={isShiftCloseOpen} onOpenChange={(open) => !open && closeShiftClose()}>
      <DialogContent className="max-w-2xl bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] p-0 overflow-hidden shadow-2xl">
        <div className="p-5 bg-[var(--muted)] border-b border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <Lock className="w-5 h-5 text-[var(--primary)]" /> Night Audit &amp; Business Day Close
            </DialogTitle>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Staff: <span className="font-bold text-[var(--foreground)]">{staffName}</span>
            </p>
          </DialogHeader>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--background)] border border-[var(--border)] text-xs font-bold shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('audit')}
              className={cn(
                'px-3 py-1 rounded-lg transition-colors cursor-pointer',
                activeTab === 'audit'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
            >
              Run Audit
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={cn(
                'px-3 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1',
                activeTab === 'history'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
            >
              <History className="w-3.5 h-3.5" />
              History ({history.length})
            </button>
          </div>
        </div>

        {activeTab === 'history' ? (
          <div className="p-5 max-h-[65vh] overflow-y-auto space-y-2.5 text-xs">
            {history.length === 0 ? (
              <div className="py-10 text-center text-[var(--muted-foreground)]">
                No completed Night Audits recorded yet.
              </div>
            ) : (
              history.map(item => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-[var(--background)] border border-[var(--border)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-sm font-mono">{item.auditDate}</div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                      {item.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    <div>
                      <span className="text-[var(--muted-foreground)] block">Occupancy</span>
                      <strong>
                        {item.occupiedRooms}/{item.totalRooms} ({item.occupancyPct}%)
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--muted-foreground)] block">Room + POS Rev</span>
                      <strong>
                        {formatCurrency(item.roomRevenue)} + {formatCurrency(item.posRevenue ?? 0)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--muted-foreground)] block">Tax / Net Paid</span>
                      <strong>
                        {formatCurrency(item.taxRevenue ?? 0)} / {formatCurrency(item.paymentsCollected ?? 0)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--muted-foreground)] block">ADR / RevPAR</span>
                      <strong>
                        {formatCurrency(item.adr)} / {formatCurrency(item.revpar)}
                      </strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted-foreground)] pt-1 border-t border-[var(--border)]">
                    <span>
                      No-Shows Marked: <strong className="text-[var(--foreground)]">{item.noShowsMarked}</strong> ·
                      Overstays Extended: <strong className="text-[var(--foreground)]">{item.overstaysExtended}</strong>
                    </span>
                    {item.notes && <span className="truncate max-w-xs italic">{item.notes}</span>}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="p-5 space-y-4 text-left text-xs max-h-[65vh] overflow-y-auto">
            {/* Business Date Selector & Status */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--muted)]/40 border border-[var(--border)]">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[var(--muted-foreground)]">Business Date:</span>
                <Input
                  type="date"
                  value={auditDate}
                  max={todayIso}
                  onChange={e => handleAuditDateChange(e.target.value)}
                  className="h-8 w-36 text-xs font-mono"
                />
              </div>
              <span
                className={cn(
                  'px-2.5 py-1 rounded-full text-[11px] font-bold border',
                  preview?.isClosed
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                )}
              >
                {isPreviewLoading ? 'Loading...' : preview?.isClosed ? 'Audit Completed' : 'Pending Close'}
              </span>
            </div>

            {/* Operations & Revenue Breakdown */}
            {preview && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-[var(--background)] border border-[var(--border)]">
                  <div className="text-[11px] text-[var(--muted-foreground)]">Occupancy</div>
                  <div className="text-sm font-extrabold font-mono mt-0.5">
                    {preview.occupiedRooms}/{preview.totalRooms} ({preview.occupancyPct}%)
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--background)] border border-[var(--border)]">
                  <div className="text-[11px] text-[var(--muted-foreground)]">Room Revenue</div>
                  <div className="text-sm font-extrabold font-mono mt-0.5">
                    {formatCurrency(preview.roomRevenue)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--background)] border border-[var(--border)]">
                  <div className="text-[11px] text-[var(--muted-foreground)]">POS / Tax</div>
                  <div className="text-sm font-extrabold font-mono mt-0.5">
                    {formatCurrency(preview.posRevenue ?? 0)} / {formatCurrency(preview.taxRevenue ?? 0)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--background)] border border-[var(--border)]">
                  <div className="text-[11px] text-[var(--muted-foreground)]">ADR / RevPAR</div>
                  <div className="text-sm font-extrabold font-mono mt-0.5">
                    {formatCurrency(preview.adr)} / {formatCurrency(preview.revpar)}
                  </div>
                </div>
              </div>
            )}

            {/* Payments Reconciliation */}
            <div className="p-4 rounded-xl bg-[var(--background)] border border-[var(--border)] space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                Payment Reconciliation ({auditDate})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5"><DollarSign className="w-3.5 h-3.5 text-[var(--primary)]" /> Cash:</span>
                  <span className="font-mono font-bold">{formatCurrency(cashCollected)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5"><CreditCard className="w-3.5 h-3.5 text-[var(--muted-foreground)]" /> Card:</span>
                  <span className="font-mono font-bold">{formatCurrency(cardCollected)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5"><QrCode className="w-3.5 h-3.5 text-[var(--muted-foreground)]" /> UPI QR:</span>
                  <span className="font-mono font-bold">{formatCurrency(upiCollected)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5"><Landmark className="w-3.5 h-3.5 text-[var(--muted-foreground)]" /> Bank Transfer:</span>
                  <span className="font-mono font-bold">{formatCurrency(bankCollected)}</span>
                </div>
                {refundsIssued > 0 && (
                  <div className="flex justify-between items-center text-rose-600 dark:text-rose-400">
                    <span className="flex items-center gap-1.5"><RotateCcw className="w-3.5 h-3.5" /> Refunds Issued:</span>
                    <span className="font-mono font-bold">- {formatCurrency(refundsIssued)}</span>
                  </div>
                )}
              </div>
              <div className="pt-2 border-t border-[var(--border)] flex justify-between items-center text-sm font-extrabold">
                <span>Net Payments Collected:</span>
                <span className="text-[var(--primary)] font-mono">{formatCurrency(totalPayments)}</span>
              </div>
            </div>

            {/* Stayflexi-style Validation Checklist */}
            {preview && !preview.isClosed && (
              <div className="space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Validation Checklist
                </div>

                {preview.openPosCount > 0 && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      <strong>{preview.openPosCount}</strong> open POS order(s) are still unsettled.
                    </span>
                  </div>
                )}

                {/* Pending Arrivals / No-Show Candidates */}
                {noShowCandidates.length > 0 && (
                  <div className="p-3 rounded-xl bg-[var(--background)] border border-amber-500/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-700 dark:text-amber-400">
                        Pending Arrivals / No-Shows ({noShowCandidates.length})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedNoShowIds(
                            selectedNoShowIds.length === noShowCandidates.length
                              ? []
                              : noShowCandidates.map(r => r.id)
                          )
                        }
                        className="text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                      >
                        {selectedNoShowIds.length === noShowCandidates.length ? 'Clear All' : 'Select All No-Show'}
                      </button>
                    </div>
                    <div className="space-y-1 max-h-28 overflow-y-auto">
                      {noShowCandidates.map(r => (
                        <label
                          key={r.id}
                          className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-[var(--muted)]/50 cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={selectedNoShowIds.includes(r.id)}
                              onChange={() => toggleId(selectedNoShowIds, r.id, setSelectedNoShowIds)}
                              className="accent-[var(--primary)]"
                            />
                            <span className="font-mono font-semibold">{r.reservationCode}</span>
                            <span>{r.guest.fullName}</span>
                            {r.roomNumber && <span className="text-[var(--muted-foreground)]">· Rm {r.roomNumber}</span>}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
                            Paid {formatCurrency(r.paidAmount ?? 0)}
                          </span>
                        </label>
                      ))}
                    </div>
                    {selectedNoShowIds.length > 0 && (
                      <label className="flex items-center gap-2 pt-1 text-[11px] text-[var(--muted-foreground)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={voidNoShowBalance}
                          onChange={e => setVoidNoShowBalance(e.target.checked)}
                          className="accent-[var(--primary)]"
                        />
                        <span>Void paid balance (₹0 retention) if no cancellation policy is configured</span>
                      </label>
                    )}
                  </div>
                )}

                {/* Overstays / Pending Departures */}
                {overstays.length > 0 && (
                  <div className="p-3 rounded-xl bg-[var(--background)] border border-rose-500/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-rose-700 dark:text-rose-400">
                        Pending Departures / Overstays ({overstays.length})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedOverstayIds(
                            selectedOverstayIds.length === overstays.length ? [] : overstays.map(r => r.id)
                          )
                        }
                        className="text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                      >
                        {selectedOverstayIds.length === overstays.length ? 'Clear All' : 'Extend All +1 Night'}
                      </button>
                    </div>
                    <div className="space-y-1 max-h-28 overflow-y-auto">
                      {overstays.map(r => (
                        <label
                          key={r.id}
                          className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-[var(--muted)]/50 cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={selectedOverstayIds.includes(r.id)}
                              onChange={() => toggleId(selectedOverstayIds, r.id, setSelectedOverstayIds)}
                              className="accent-[var(--primary)]"
                            />
                            <span className="font-mono font-semibold">{r.reservationCode}</span>
                            <span>{r.guest.fullName}</span>
                            {r.roomNumber && <span className="text-[var(--muted-foreground)]">· Rm {r.roomNumber}</span>}
                          </span>
                          <span className="font-mono text-[11px] text-rose-600 dark:text-rose-400">
                            Due {formatCurrency(r.balanceDue)}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {/* Pending Folio Balances */}
                {pendingFolioBalances.length > 0 && (
                  <div className="p-3 rounded-xl bg-[var(--background)] border border-[var(--border)] space-y-1.5">
                    <div className="font-bold text-[var(--foreground)]">
                      Pending Folio Balances ({pendingFolioBalances.length})
                    </div>
                    <div className="space-y-1 max-h-24 overflow-y-auto text-[11px]">
                      {pendingFolioBalances.map(r => (
                        <div key={r.id} className="flex items-center justify-between">
                          <span>
                            <strong className="font-mono">{r.reservationCode}</strong> · {r.guest.fullName}
                            {r.roomNumber ? ` (Rm ${r.roomNumber})` : ''}
                          </span>
                          <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                            {formatCurrency(r.balanceDue)} due
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {noShowCandidates.length === 0 &&
                  overstays.length === 0 &&
                  pendingFolioBalances.length === 0 &&
                  preview.openPosCount === 0 && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      All pre-audit checks passed. Ready to close business day.
                    </div>
                  )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                  Cash Counted Discrepancy (₹)
                </label>
                <Input
                  type="number"
                  placeholder="0 (Match)"
                  value={discrepancy}
                  onChange={e => setDiscrepancy(Number(e.target.value || 0))}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted-foreground)] mb-1">
                  Handover Note for Night Auditor
                </label>
                <Input
                  placeholder="e.g. Room 201 guest arriving late..."
                  value={closingNotes}
                  onChange={e => setClosingNotes(e.target.value)}
                />
              </div>
            </div>
          </div>
        )}

        <div className="p-4 bg-[var(--muted)] border-t border-[var(--border)] flex justify-between items-center gap-3">
          {closed ? (
            <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--primary)]/15 border border-[var(--primary)]/30 text-[var(--primary)] font-semibold text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Night Audit Closed by {staffName}! Closing...
            </div>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (document.fullscreenElement) {
                    document.exitFullscreen().then(() => setTimeout(() => window.print(), 200)).catch(() => window.print());
                  } else {
                    window.print();
                  }
                }}
                className="gap-1.5"
              >
                <Printer className="w-4 h-4" /> Print Audit
              </Button>

              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={closeShiftClose}>
                  Close
                </Button>
                {activeTab === 'audit' && (
                  <Button
                    size="sm"
                    disabled={submitting || Boolean(preview?.isClosed)}
                    className="bg-[var(--destructive)] hover:opacity-90 text-[var(--destructive-foreground)] font-bold gap-1.5 shadow-md"
                    onClick={handleCloseShift}
                  >
                    <CheckCircle2 className="w-4 h-4" />{' '}
                    {submitting
                      ? 'Running Audit...'
                      : preview?.isClosed
                        ? 'Already Closed'
                        : 'Lock & Close Day'}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
