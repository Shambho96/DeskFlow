import React from 'react';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Mail,
  MessageSquare,
  FileDown,
} from 'lucide-react';
import type { ReportAutomation, ReportAutomationLog } from '../../types/reportAutomation';

interface AutomationLogDrawerProps {
  automation: ReportAutomation | null;
  logs: ReportAutomationLog[];
  onClose: () => void;
}

function formatDateTime(iso: string) {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const AutomationLogDrawer: React.FC<AutomationLogDrawerProps> = ({
  automation,
  logs,
  onClose,
}) => {
  if (!automation) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex justify-end">
      <div className="w-full max-w-md bg-[var(--card)] border-l border-[var(--border)] h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="p-5 border-b border-[var(--border)] flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[var(--foreground)]">Execution History</h3>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{automation.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] shadow-2xs hover:bg-[var(--muted)] hover:border-[var(--foreground)]/30 transition-colors cursor-pointer shrink-0"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Logs List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {logs.length === 0 ? (
            <div className="text-center py-12 text-xs text-[var(--muted-foreground)]">
              No execution logs yet. This automation will run at its next scheduled slot.
            </div>
          ) : (
            logs.map(log => {
              const statusIcon =
                log.status === 'SUCCESS' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : log.status === 'PARTIAL' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-500" />
                );

              const statusClass =
                log.status === 'SUCCESS'
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                  : log.status === 'PARTIAL'
                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25';

              return (
                <div
                  key={log.id}
                  className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--background)] space-y-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold text-[var(--foreground)]">
                      {statusIcon}
                      <span>{formatDateTime(log.triggered_at)}</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusClass}`}
                    >
                      {log.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted-foreground)]">
                    {log.duration_ms != null && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {(log.duration_ms / 1000).toFixed(2)}s
                      </span>
                    )}
                    {log.channels_dispatched.email && (
                      <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
                        <Mail className="w-3 h-3" />
                        Email sent
                      </span>
                    )}
                    {log.channels_dispatched.whatsapp && (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <MessageSquare className="w-3 h-3" />
                        WhatsApp sent
                      </span>
                    )}
                  </div>

                  {log.file_urls.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {log.file_urls.map(url => {
                        const fileName = url.split('/').pop() || 'report';
                        return (
                          <span
                            key={url}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--card)] border border-[var(--border)] text-[10px] font-mono text-[var(--muted-foreground)]"
                            title={url}
                          >
                            <FileDown className="w-3 h-3 text-[var(--primary)]" />
                            {fileName}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {log.error_details && (
                    <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300">
                      {log.error_details}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
