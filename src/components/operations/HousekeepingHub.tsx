import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Play,
  Layers,
  BedDouble,
  ShieldCheck,
  Check,
  Loader2,
  Filter,
  Search,
  ChevronLeft,
  ChevronRight,
  Wrench,
  Plus
} from 'lucide-react';
import { toast } from 'sonner';
import { useMaintenanceTickets } from '../../hooks/useOperations';
import { useRooms } from '../../hooks/useRooms';
import { getTodayIsoDate } from '../../lib/bookingValidation';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/Dialog';
import { HousekeepingSkeleton } from '../skeletons';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../ui/Select';
import { cn } from '../../lib/utils';
import type { HousekeepingBoardPayload, HousekeepingTaskRecord } from '../../types/operations';

export type HousekeepingStatusFilter = 'ALL' | 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'INSPECTED';

interface HousekeepingHubProps {
  housekeeping?: HousekeepingBoardPayload;
  floors: Array<{ id: number; name: string; floorNumber?: number | null }>;
  selectedFloorId: string;
  onFloorChange: (floorId: string) => void;
  selectedStatus: HousekeepingStatusFilter;
  onStatusChange: (status: HousekeepingStatusFilter) => void;
  searchQuery?: string;
  hideFilterBar?: boolean;
  onUpdateTask: (taskId: number, status: string, notes?: string) => Promise<void> | void;
  isLoading?: boolean;
}

interface PendingTaskConfirm {
  task: HousekeepingTaskRecord;
  nextStatus: 'IN_PROGRESS' | 'COMPLETED' | 'INSPECTED';
  title: string;
  description: string;
  actionLabel: string;
}

const HK_PAGE_SIZE = 10;

export const HousekeepingHub: React.FC<HousekeepingHubProps> = ({
  housekeeping,
  floors,
  selectedFloorId,
  onFloorChange,
  selectedStatus,
  onStatusChange,
  searchQuery: externalSearchQuery,
  hideFilterBar = false,
  onUpdateTask,
  isLoading
}) => {
  const [confirmAction, setConfirmAction] = useState<PendingTaskConfirm | null>(null);
  const [confirmNotes, setConfirmNotes] = useState<string>('');
  const [busyTaskId, setBusyTaskId] = useState<number | null>(null);
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const { tickets: maintenanceTickets, createTicket, resolveTicket } = useMaintenanceTickets('OPEN');
  const { allRooms } = useRooms(true);
  const [oooModalOpen, setOooModalOpen] = useState(false);
  const [oooRoomId, setOooRoomId] = useState<string>('');
  const [oooFromDate, setOooFromDate] = useState<string>(() => getTodayIsoDate());
  const [oooToDate, setOooToDate] = useState<string>(() => getTodayIsoDate());
  const [oooIssue, setOooIssue] = useState<string>('');
  const [oooSeverity, setOooSeverity] = useState<string>('MAJOR');
  const [oooSubmitting, setOooSubmitting] = useState(false);

  const handleScheduleOoo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oooRoomId || !oooIssue.trim()) {
      toast.error('Please select a room and enter the maintenance issue.');
      return;
    }
    setOooSubmitting(true);
    try {
      await createTicket({
        roomId: Number(oooRoomId),
        issueTitle: oooIssue.trim(),
        severity: oooSeverity,
        blockedFromDate: oooFromDate,
        blockedToDate: oooToDate,
      });
      toast.success('Scheduled OOO maintenance block.');
      setOooModalOpen(false);
      setOooIssue('');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to schedule OOO block.');
    } finally {
      setOooSubmitting(false);
    }
  };

  const searchQuery = externalSearchQuery !== undefined ? externalSearchQuery : localSearchQuery;
  const filterKey = `${searchQuery}|${selectedFloorId}|${selectedStatus}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  const tasks = useMemo(() => housekeeping?.tasks || [], [housekeeping?.tasks]);
  const dirtyCount = housekeeping?.dirtyCount || 0;
  const cleanCount = housekeeping?.cleanCount || 0;
  const occupiedCount = housekeeping?.occupiedCount || 0;
  const oooCount = housekeeping?.oooCount || 0;

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter(
      t =>
        (t.roomNumber || '').toLowerCase().includes(q) ||
        (t.taskType || '').toLowerCase().replace('_', ' ').includes(q) ||
        (t.priority || '').toLowerCase().includes(q) ||
        (t.status || '').toLowerCase().replace('_', ' ').includes(q) ||
        (t.notes || '').toLowerCase().includes(q)
    );
  }, [tasks, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / HK_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedTasks = useMemo(() => {
    const start = (safePage - 1) * HK_PAGE_SIZE;
    return filteredTasks.slice(start, start + HK_PAGE_SIZE);
  }, [filteredTasks, safePage]);

  const pageNumbers = useMemo(() => {
    const list: Array<number | 'ellipsis'> = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) list.push(i);
      return list;
    }
    list.push(1);
    if (safePage > 3) list.push('ellipsis');
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let i = start; i <= end; i++) list.push(i);
    if (safePage < totalPages - 2) list.push('ellipsis');
    list.push(totalPages);
    return list;
  }, [safePage, totalPages]);

  const startIdx = filteredTasks.length === 0 ? 0 : (safePage - 1) * HK_PAGE_SIZE + 1;
  const endIdx = Math.min(filteredTasks.length, safePage * HK_PAGE_SIZE);

  if (isLoading && tasks.length === 0) {
    return <HousekeepingSkeleton />;
  }

  const requestTaskUpdate = (
    task: HousekeepingTaskRecord,
    nextStatus: 'IN_PROGRESS' | 'COMPLETED' | 'INSPECTED'
  ) => {
    const config =
      nextStatus === 'IN_PROGRESS'
        ? {
            title: `Start Cleaning Room ${task.roomNumber}?`,
            description: `Mark ${task.taskType.replace('_', ' ')} for Room ${task.roomNumber} as In Progress now.`,
            actionLabel: 'Confirm & Start Cleaning',
          }
        : nextStatus === 'COMPLETED'
          ? {
              title: `Mark Room ${task.roomNumber} Cleaned?`,
              description:
                task.roomStatus === 'AVAILABLE'
                  ? `Completing this service task marks it as Cleaned. Room ${task.roomNumber} is already AVAILABLE for guests.`
                  : `Completing this task will release Room ${task.roomNumber} from CLEANING to AVAILABLE for guest check-in.`,
              actionLabel: 'Confirm & Mark Cleaned',
            }
          : {
              title: `Mark Room ${task.roomNumber} Inspected?`,
              description: `Room ${task.roomNumber} is already AVAILABLE for guests. Supervisor sign-off marks this task as Inspected & Verified.`,
              actionLabel: 'Confirm Inspection',
            };
    setConfirmNotes(task.notes || '');
    setConfirmAction({ task, nextStatus, ...config });
  };

  const handleConfirmUpdate = async () => {
    if (!confirmAction) return;
    const { task, nextStatus } = confirmAction;
    const notesToSend = confirmNotes.trim() || undefined;
    setConfirmAction(null);
    setBusyTaskId(task.id);
    try {
      await onUpdateTask(task.id, nextStatus, notesToSend);
    } finally {
      setBusyTaskId(null);
    }
  };

  const getTaskStatusBadge = (status: HousekeepingTaskRecord['status']) => {
    switch (status) {
      case 'PENDING':
        return { label: 'Pending', className: 'bg-[var(--destructive)]/15 text-[var(--destructive)] border-[var(--destructive)]/30' };
      case 'IN_PROGRESS':
        return { label: 'In Progress', className: 'bg-[var(--secondary)] text-[var(--secondary-foreground)] border-[var(--border)]' };
      case 'COMPLETED':
        return { label: 'Cleaned', className: 'bg-[var(--primary)]/15 text-[var(--primary)] border-[var(--primary)]/30' };
      case 'INSPECTED':
      default:
        return { label: 'Inspected & Ready', className: 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]' };
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority.toUpperCase()) {
      case 'HIGH':
        return 'bg-[var(--destructive)] text-[var(--destructive-foreground)]';
      case 'MEDIUM':
        return 'bg-[var(--secondary)] text-[var(--secondary-foreground)]';
      case 'LOW':
      default:
        return 'bg-[var(--muted)] text-[var(--muted-foreground)]';
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] text-left shadow-2xs">
          <div className="flex items-center justify-between text-[var(--destructive)]">
            <span className="text-xs font-bold uppercase tracking-wider">Dirty / Turnover</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black text-[var(--destructive)] mt-1">{dirtyCount}</p>
          <p className="text-[10px] text-[var(--muted-foreground)] mt-0.5">Rooms requiring immediate cleaning</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] text-left shadow-2xs">
          <div className="flex items-center justify-between text-[var(--primary)]">
            <span className="text-xs font-bold uppercase tracking-wider">Clean & Inspected</span>
            <Sparkles className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black text-[var(--primary)] mt-1">{cleanCount}</p>
          <p className="text-[10px] text-[var(--muted-foreground)] mt-0.5">Ready for instant guest check-in</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] text-left shadow-2xs">
          <div className="flex items-center justify-between text-[var(--foreground)]">
            <span className="text-xs font-bold uppercase tracking-wider">In-House Stays</span>
            <BedDouble className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black text-[var(--foreground)] mt-1">{occupiedCount}</p>
          <p className="text-[10px] text-[var(--muted-foreground)] mt-0.5">Daily stay-over cleaning</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] text-left shadow-2xs">
          <div className="flex items-center justify-between text-[var(--muted-foreground)]">
            <span className="text-xs font-bold uppercase tracking-wider">Maintenance (OOO)</span>
            <Clock className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black text-[var(--foreground)] mt-1">{oooCount}</p>
          <p className="text-[10px] text-[var(--muted-foreground)] mt-0.5">Technical / repair service blocked</p>
        </div>
      </div>

      {/* Task List Header + Filter Bar (hidden when rendered in unified top tape) */}
      {!hideFilterBar && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-[var(--card)] border border-[var(--border)]">
          <div>
            <h3 className="text-sm font-bold text-[var(--foreground)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--primary)]" />
              Housekeeping Dispatch & Task Queue
            </h3>
            <p className="text-xs text-[var(--muted-foreground)]">
              Manage room turnover, daily refresh, and supervisor inspections
            </p>
          </div>

          {/* Search + Floor + Status Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]" />
              <Input
                placeholder="Search room, task, notes..."
                value={localSearchQuery}
                onChange={e => {
                  setLocalSearchQuery(e.target.value);
                  setPage(1);
                }}
                className="h-9 pl-8 text-xs rounded-xl bg-[var(--background)]"
              />
            </div>

            <div className="w-40">
              <Select
                value={selectedFloorId}
                onValueChange={val => {
                  onFloorChange(val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-9 text-xs font-semibold rounded-xl">
                  <Layers className="w-3.5 h-3.5 mr-1 text-[var(--primary)] shrink-0" />
                  <SelectValue placeholder="All Floors" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Floors</SelectItem>
                  {floors.map(f => (
                    <SelectItem key={f.id} value={String(f.id)}>
                      {f.name
                        ? /floor/i.test(f.name)
                          ? f.name
                          : `Floor ${f.name}`
                        : `Floor ${f.floorNumber}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-44">
              <Select
                value={selectedStatus}
                onValueChange={val => {
                  onStatusChange(val as HousekeepingStatusFilter);
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-9 text-xs font-semibold rounded-xl">
                  <Filter className="w-3.5 h-3.5 mr-1 text-[var(--primary)] shrink-0" />
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  <SelectItem value="PENDING">Pending</SelectItem>
                  <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                  <SelectItem value="COMPLETED">Cleaned</SelectItem>
                  <SelectItem value="INSPECTED">Inspected &amp; Ready</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      )}

      {/* Tasks Table (10 per page with pagination) */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden shadow-xs">
        {filteredTasks.length === 0 ? (
          <div className="p-12 text-center text-xs text-[var(--muted-foreground)]">
            <Sparkles className="w-8 h-8 text-[var(--primary)] mx-auto mb-2 opacity-60" />
            <p className="font-bold text-sm text-[var(--foreground)]">
              {searchQuery.trim()
                ? 'No Matching Housekeeping Requests'
                : selectedStatus === 'ALL'
                  ? 'All Rooms Clean & Ready'
                  : 'No Matching Housekeeping Tasks'}
            </p>
            <p className="mt-1">
              {searchQuery.trim()
                ? `No housekeeping requests match "${searchQuery.trim()}".`
                : selectedStatus === 'ALL'
                  ? 'No checked-out rooms are awaiting cleaning for the selected filters.'
                  : 'Try switching the status, floor, or date filter above.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {paginatedTasks.map(t => {
              const statusBadge = getTaskStatusBadge(t.status);

              return (
                <div
                  key={t.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 hover:bg-[var(--muted)]/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[var(--muted)] border border-[var(--border)] flex flex-col items-center justify-center shrink-0">
                      <span className="text-[10px] text-[var(--muted-foreground)] leading-none">Room</span>
                      <span className="text-xs font-black text-[var(--foreground)]">{t.roomNumber}</span>
                    </div>

                    <div className="text-left space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-[var(--foreground)]">
                          {t.taskType.replace('_', ' ')}
                        </span>
                        <span className={cn('px-1.5 py-0.2 text-[9px] font-extrabold uppercase rounded', getPriorityBadge(t.priority))}>
                          {t.priority}
                        </span>
                        <span className={cn('px-2 py-0.5 rounded text-[10px] font-bold border', statusBadge.className)}>
                          {statusBadge.label}
                        </span>
                        {t.hasArrivalToday && (t.status === 'PENDING' || t.status === 'IN_PROGRESS') && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-rose-600 text-white shadow-2xs">
                            ARRIVAL TODAY · RUSH{t.arrivalGuestName ? ` (${t.arrivalGuestName})` : ''}
                          </span>
                        )}
                        {t.roomStatus === 'AVAILABLE' && (t.status === 'PENDING' || t.status === 'IN_PROGRESS') && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25">
                            Room Ready · Service Task
                          </span>
                        )}
                      </div>
                      {t.notes && (
                        <p className="text-[11px] text-[var(--muted-foreground)] italic">{t.notes}</p>
                      )}
                    </div>
                  </div>

                  {/* Status Progression Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {t.status === 'PENDING' && (
                      <Button
                        size="sm"
                        disabled={busyTaskId === t.id}
                        onClick={() => requestTaskUpdate(t, 'IN_PROGRESS')}
                        className="h-8 px-3 text-xs font-bold bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] gap-1.5 rounded-xl shadow-xs cursor-pointer"
                      >
                        {busyTaskId === t.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        {busyTaskId === t.id ? 'Starting...' : 'Start Cleaning'}
                      </Button>
                    )}

                    {t.status === 'IN_PROGRESS' && (
                      <Button
                        size="sm"
                        disabled={busyTaskId === t.id}
                        onClick={() => requestTaskUpdate(t, 'COMPLETED')}
                        className="h-8 px-3 text-xs font-bold bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] gap-1.5 rounded-xl shadow-xs cursor-pointer"
                      >
                        {busyTaskId === t.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        {busyTaskId === t.id ? 'Updating...' : 'Mark Cleaned'}
                      </Button>
                    )}

                    {t.status === 'COMPLETED' && (
                      <Button
                        size="sm"
                        disabled={busyTaskId === t.id}
                        onClick={() => requestTaskUpdate(t, 'INSPECTED')}
                        className="h-8 px-3 text-xs font-bold bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] gap-1.5 rounded-xl shadow-xs cursor-pointer"
                      >
                        {busyTaskId === t.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5" />
                        )}
                        {busyTaskId === t.id ? 'Updating...' : 'Mark Inspected'}
                      </Button>
                    )}

                    {t.status === 'INSPECTED' && (
                      <span className="text-xs font-bold text-[var(--primary)] flex items-center gap-1.5 py-1">
                        <CheckCircle2 className="w-4 h-4" /> Room Verified Ready
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Housekeeping Pagination Bar (shown when > 10 requests) */}
      {filteredTasks.length > HK_PAGE_SIZE && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-2.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xs">
          <span className="text-xs text-[var(--muted-foreground)] font-medium">
            Showing <strong className="text-[var(--foreground)]">{startIdx}–{endIdx}</strong> of{' '}
            <strong className="text-[var(--foreground)]">{filteredTasks.length}</strong> requests
          </span>

          <div className="flex items-center gap-1 flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
              className="h-8 px-2.5 text-xs font-semibold rounded-xl gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </Button>

            {pageNumbers.map((num, idx) =>
              num === 'ellipsis' ? (
                <span key={`e-${idx}`} className="px-1.5 text-xs text-[var(--muted-foreground)]">
                  …
                </span>
              ) : (
                <button
                  key={num}
                  type="button"
                  onClick={() => setPage(num)}
                  className={cn(
                    'h-8 min-w-[32px] px-2 rounded-xl text-xs font-bold transition-colors cursor-pointer',
                    safePage === num
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-2xs'
                      : 'bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                  )}
                >
                  {num}
                </button>
              )
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              className="h-8 px-2.5 text-xs font-semibold rounded-xl gap-1 cursor-pointer"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Scheduled Date-Range OOO Maintenance Blocks */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden shadow-xs">
        <div className="px-4 py-3 border-b border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[var(--muted)]/20">
          <div>
            <h3 className="text-sm font-bold text-[var(--foreground)] flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-500" />
              Scheduled Room Maintenance (OOO Blocks)
            </h3>
            <p className="text-xs text-[var(--muted-foreground)]">
              Block rooms for specific repair dates without closing non-overlapping dates
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => setOooModalOpen(true)}
            className="h-8 px-3 rounded-xl text-xs font-bold gap-1.5 bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Schedule OOO Block
          </Button>
        </div>
        {maintenanceTickets.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--muted-foreground)]">
            No active scheduled OOO maintenance blocks.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {maintenanceTickets.map(ticket => (
              <div key={ticket.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[var(--foreground)]">Room {ticket.roomNumber}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                      {ticket.severity}
                    </span>
                    {ticket.blockedFromDate && ticket.blockedToDate && (
                      <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
                        {ticket.blockedFromDate} → {ticket.blockedToDate}
                      </span>
                    )}
                  </div>
                  <p className="text-[var(--muted-foreground)]">{ticket.issueTitle}</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    try {
                      await resolveTicket(ticket.id, 'RESOLVED');
                      toast.success(`Resolved OOO block for Room ${ticket.roomNumber}.`);
                    } catch (err: unknown) {
                      toast.error(err instanceof Error ? err.message : 'Failed to resolve ticket.');
                    }
                  }}
                  className="h-7 px-3 rounded-lg text-[11px] font-semibold cursor-pointer self-start sm:self-center"
                >
                  Resolve &amp; Release
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Schedule OOO Maintenance Dialog */}
      <Dialog open={oooModalOpen} onOpenChange={setOooModalOpen}>
        <DialogContent className="max-w-md bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] rounded-2xl p-5 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-500" />
              Schedule OOO Maintenance Block
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--muted-foreground)]">
              Blocks the selected room only for the chosen date range (prevents bookings during repair).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleScheduleOoo} className="space-y-3 mt-2 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-[var(--foreground)]">Room</label>
              <select
                value={oooRoomId}
                onChange={e => setOooRoomId(e.target.value)}
                required
                className="w-full h-9 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-xs text-[var(--foreground)]"
              >
                <option value="">Select a room...</option>
                {allRooms.filter(r => r.isActive !== false).map(r => (
                  <option key={r.id} value={String(r.id)}>
                    Room {r.roomNumber}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="font-semibold text-[var(--foreground)]">From Date</label>
                <Input
                  type="date"
                  value={oooFromDate}
                  onChange={e => setOooFromDate(e.target.value)}
                  required
                  className="h-9 rounded-xl text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-[var(--foreground)]">To Date</label>
                <Input
                  type="date"
                  value={oooToDate}
                  min={oooFromDate}
                  onChange={e => setOooToDate(e.target.value)}
                  required
                  className="h-9 rounded-xl text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2 space-y-1">
                <label className="font-semibold text-[var(--foreground)]">Issue / Reason</label>
                <Input
                  value={oooIssue}
                  onChange={e => setOooIssue(e.target.value)}
                  placeholder="e.g. AC compressor repair"
                  required
                  className="h-9 rounded-xl text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-[var(--foreground)]">Severity</label>
                <select
                  value={oooSeverity}
                  onChange={e => setOooSeverity(e.target.value)}
                  className="w-full h-9 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2 text-xs text-[var(--foreground)]"
                >
                  <option value="MINOR">Minor</option>
                  <option value="MAJOR">Major</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <Button type="button" variant="outline" size="sm" onClick={() => setOooModalOpen(false)} className="h-8 rounded-xl text-xs">
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={oooSubmitting} className="h-8 rounded-xl text-xs font-bold bg-[var(--primary)] text-[var(--primary-foreground)]">
                {oooSubmitting ? 'Scheduling...' : 'Confirm OOO Block'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog for Housekeeping Status Changes */}
      <Dialog open={Boolean(confirmAction)} onOpenChange={open => { if (!open) setConfirmAction(null); }}>
        <DialogContent
          className="max-w-md bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] rounded-2xl p-5 shadow-2xl"
          onPointerDownOutside={e => e.preventDefault()}
          onInteractOutside={e => e.preventDefault()}
          onEscapeKeyDown={e => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--primary)] shrink-0" />
              <span>{confirmAction?.title}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--muted-foreground)] pt-1">
              {confirmAction?.description}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5 pt-2 text-left">
            <label className="block text-[11px] font-semibold text-[var(--muted-foreground)]">
              Housekeeping Notes (Optional)
            </label>
            <Input
              value={confirmNotes}
              onChange={e => setConfirmNotes(e.target.value)}
              placeholder="Add cleaning / inspection remarks..."
              className="h-8 text-xs rounded-xl bg-[var(--background)]"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmAction(null)}
              className="h-8 px-3 text-xs font-semibold rounded-xl cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleConfirmUpdate}
              className="h-8 px-3.5 text-xs font-bold rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 cursor-pointer"
            >
              {confirmAction?.actionLabel}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
