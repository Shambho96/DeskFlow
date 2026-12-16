import React, { useState, useMemo } from 'react';
import {
  Plus,
  Clock,
  Mail,
  MessageSquare,
  FileSpreadsheet,
  FileText,
  Edit3,
  Trash2,
  History,
  Search,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  Sparkles,
} from 'lucide-react';
import { AVAILABLE_METRICS } from '../../types/reporting';
import {
  FIXED_SCHEDULE_META,
  type AutomationFrequency,
  type CreateReportAutomationInput,
  type ReportAutomation,
} from '../../types/reportAutomation';
import {
  useReportAutomationLogs,
  useReportAutomations,
} from '../../hooks/useReportAutomations';
import { CreateAutomationModal } from './CreateAutomationModal';
import { AutomationLogDrawer } from './AutomationLogDrawer';

interface ReportAutomationTabProps {
  outletId?: number;
}

type FrequencyFilter = 'ALL' | AutomationFrequency;

const METRIC_LABEL_MAP = new Map(AVAILABLE_METRICS.map(m => [m.key, m]));

function formatRelativeRun(iso?: string | null) {
  if (!iso) return 'Not run yet';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const ReportAutomationTab: React.FC<ReportAutomationTabProps> = ({ outletId }) => {
  const {
    automations,
    isLoading,
    createAutomation,
    updateAutomation,
    toggleAutomation,
    deleteAutomation,
  } = useReportAutomations(outletId);

  const [freqFilter, setFreqFilter] = useState<FrequencyFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAutomation, setEditingAutomation] = useState<ReportAutomation | null>(null);
  const [logsTarget, setLogsTarget] = useState<ReportAutomation | null>(null);
  const { logs: drawerLogs } = useReportAutomationLogs(logsTarget?.id ?? null);

  const counts = useMemo(() => {
    const active = automations.filter(a => a.is_active).length;
    const daily = automations.filter(a => a.frequency === 'DAILY').length;
    const weekly = automations.filter(a => a.frequency === 'WEEKLY').length;
    const monthly = automations.filter(a => a.frequency === 'MONTHLY').length;
    return { total: automations.length, active, daily, weekly, monthly };
  }, [automations]);

  const filteredAutomations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return automations.filter(item => {
      const freqOk = freqFilter === 'ALL' || item.frequency === freqFilter;
      const searchOk =
        !q ||
        item.name.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        item.selected_metrics.some(m => m.toLowerCase().includes(q));
      return freqOk && searchOk;
    });
  }, [automations, freqFilter, searchQuery]);

  const handleOpenCreate = () => {
    setEditingAutomation(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: ReportAutomation) => {
    setEditingAutomation(item);
    setIsModalOpen(true);
  };

  const handleSave = async (input: CreateReportAutomationInput) => {
    if (editingAutomation) {
      await updateAutomation(editingAutomation.id, input);
    } else {
      await createAutomation(input);
    }
  };

  const handleDelete = async (item: ReportAutomation) => {
    if (window.confirm(`Delete automation "${item.name}"?`)) {
      await deleteAutomation(item.id);
    }
  };

  return (
    <div className="space-y-5">
      {/* ─── TOP KPI STRIP ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Active Schedules', value: `${counts.active} / ${counts.total}`, sub: 'Running automatically' },
          { label: 'Daily Reports', value: counts.daily, sub: 'Sent at 9:00 AM IST' },
          { label: 'Weekly Reports', value: counts.weekly, sub: 'Sent Mon 9:00 AM IST' },
          { label: 'Monthly Reports', value: counts.monthly, sub: 'Sent 1st 9:00 AM IST' },
        ].map(stat => (
          <div
            key={stat.label}
            className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xs"
          >
            <div className="text-[11px] font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
              {stat.label}
            </div>
            <div className="text-xl font-bold text-[var(--foreground)] mt-1">{stat.value}</div>
            <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* ─── FILTER BAR & CREATE BUTTON ──────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {(['ALL', 'DAILY', 'WEEKLY', 'MONTHLY'] as FrequencyFilter[]).map(freq => (
            <button
              key={freq}
              type="button"
              onClick={() => setFreqFilter(freq)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                freqFilter === freq
                  ? 'bg-[var(--foreground)] text-[var(--background)] shadow-2xs'
                  : 'bg-[var(--card)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              {freq === 'ALL' ? `All (${counts.total})` : FIXED_SCHEDULE_META[freq].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 md:w-60">
            <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search automations or metrics..."
              className="w-full bg-[var(--card)] border border-[var(--border)] rounded-xl pl-8 pr-3 py-2 text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--primary)] text-white shadow-md hover:opacity-90 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Automation</span>
          </button>
        </div>
      </div>

      {/* ─── FIXED SCHEDULE INFO BANNER ──────────────────────────────────────── */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl px-4 py-3 flex items-center gap-2.5 text-xs text-[var(--muted-foreground)]">
        <Info className="w-4 h-4 text-[var(--primary)] shrink-0" />
        <span>
          <strong className="text-[var(--foreground)]">Fixed Dispatch Windows:</strong> Daily reports send at{' '}
          <strong className="text-[var(--foreground)]">9:00 AM IST</strong>, Weekly every{' '}
          <strong className="text-[var(--foreground)]">Monday 9:00 AM IST</strong>, and Monthly on the{' '}
          <strong className="text-[var(--foreground)]">1st at 9:00 AM IST</strong>.
        </span>
      </div>

      {/* ─── AUTOMATIONS LIST ────────────────────────────────────────────────── */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map(i => (
            <div
              key={i}
              className="h-28 rounded-2xl bg-[var(--card)] border border-[var(--border)] animate-pulse"
            />
          ))}
        </div>
      ) : filteredAutomations.length === 0 ? (
        <div className="bg-[var(--card)] border border-dashed border-[var(--border)] rounded-3xl p-10 text-center flex flex-col items-center justify-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--muted)] flex items-center justify-center">
            <Sparkles className="w-6 h-6 text-[var(--primary)]" />
          </div>
          <div>
            <h3 className="font-bold text-base text-[var(--foreground)]">No Report Automations</h3>
            <p className="text-xs text-[var(--muted-foreground)] max-w-sm mt-1">
              Schedule recurring Excel or CSV reports delivered straight to your management Email &amp; WhatsApp.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--primary)] text-white shadow-md hover:opacity-90 flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Automation</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredAutomations.map(item => {
            const schedule = FIXED_SCHEDULE_META[item.frequency];
            return (
              <div
                key={item.id}
                className={`p-4 sm:p-5 rounded-2xl bg-[var(--card)] border transition-all ${
                  item.is_active
                    ? 'border-[var(--border)]'
                    : 'border-[var(--border)] opacity-70'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Left: Info & Metrics */}
                  <div className="space-y-2.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-sm text-[var(--foreground)]">{item.name}</h3>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${schedule.badgeClass}`}
                      >
                        <Clock className="w-2.5 h-2.5" />
                        {schedule.shortLabel}
                      </span>
                      {!item.is_active && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--muted)] text-[var(--muted-foreground)]">
                          Paused
                        </span>
                      )}
                    </div>

                    {item.description && (
                      <p className="text-xs text-[var(--muted-foreground)]">{item.description}</p>
                    )}

                    {/* Metrics Tags */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.selected_metrics.map(key => {
                        const def = METRIC_LABEL_MAP.get(key);
                        return (
                          <span
                            key={key}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[11px] font-medium text-[var(--foreground)]"
                          >
                            {def && (
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: def.color }}
                              />
                            )}
                            {def?.label || key}
                          </span>
                        );
                      })}
                    </div>

                    {/* Channels & Formats & Last Run */}
                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--muted-foreground)] pt-0.5">
                      <div className="flex items-center gap-1.5">
                        {item.export_formats.includes('excel') && (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                            Excel
                          </span>
                        )}
                        {item.export_formats.includes('csv') && (
                          <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-semibold">
                            <FileText className="w-3.5 h-3.5" />
                            CSV
                          </span>
                        )}
                      </div>

                      {item.email_enabled && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5" />
                          {item.email_recipients.length} email
                          {item.email_recipients.length === 1 ? '' : 's'}
                        </span>
                      )}

                      {item.whatsapp_enabled && (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <MessageSquare className="w-3.5 h-3.5" />
                          {item.whatsapp_recipients.length} WhatsApp
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1">
                        {item.last_status === 'SUCCESS' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        ) : item.last_status === 'PARTIAL' ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                        ) : item.last_status === 'FAILED' ? (
                          <XCircle className="w-3.5 h-3.5 text-rose-500" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        Last run: {formatRelativeRun(item.last_run_at)}
                      </span>
                    </div>
                  </div>

                  {/* Right: Toggle + Actions */}
                  <div className="flex items-center gap-2 shrink-0 self-end lg:self-center">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.is_active}
                      onClick={() => toggleAutomation(item.id, !item.is_active)}
                      title={item.is_active ? 'Pause automation' : 'Enable automation'}
                      className={`w-10 h-5 rounded-full transition-colors relative shrink-0 cursor-pointer mr-1 ${
                        item.is_active
                          ? 'bg-emerald-500'
                          : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full bg-white shadow-sm absolute top-0.5 left-0.5 transition-transform ${
                          item.is_active ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => setLogsTarget(item)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      title="View execution history"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>Logs</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEdit(item)}
                      className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                      title="Edit automation"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-rose-500/10 text-[var(--muted-foreground)] hover:text-rose-500 cursor-pointer"
                      title="Delete automation"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ─── MODALS & DRAWERS ────────────────────────────────────────────────── */}
      {isModalOpen && (
        <CreateAutomationModal
          key={editingAutomation ? `edit-${editingAutomation.id}` : 'create-new'}
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          initialAutomation={editingAutomation}
          outletId={outletId}
          onSave={handleSave}
        />
      )}

      <AutomationLogDrawer
        automation={logsTarget}
        logs={drawerLogs}
        onClose={() => setLogsTarget(null)}
      />
    </div>
  );
};
