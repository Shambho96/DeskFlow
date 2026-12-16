import React, { useState, useMemo } from 'react';
import {
  X,
  Check,
  Clock,
  Calendar,
  BarChart3,
  Mail,
  MessageSquare,
  FileSpreadsheet,
  FileText,
  ArrowRight,
  ArrowLeft,
  Search,
  Plus,
  AlertCircle,
  Lock,
} from 'lucide-react';
import {
  AVAILABLE_METRICS,
  REPORT_TYPE_TEMPLATES,
  type DatePreset,
  type GroupBy,
} from '../../types/reporting';
import {
  AUTOMATION_DATE_PRESETS,
  FIXED_SCHEDULE_META,
  type AutomationFrequency,
  type CreateReportAutomationInput,
  type ExportFormat,
  type ReportAutomation,
} from '../../types/reportAutomation';

interface CreateAutomationModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialAutomation?: ReportAutomation | null;
  outletId?: number;
  onSave: (input: CreateReportAutomationInput) => Promise<void>;
}

const METRIC_CATEGORIES = [
  { id: 'ALL', label: 'All Metrics' },
  { id: 'REVENUE', label: 'Revenue' },
  { id: 'YIELD', label: 'Yield & Rates' },
  { id: 'PAYMENT', label: 'Payments' },
  { id: 'OPERATIONS', label: 'Operations' },
  { id: 'GUEST', label: 'Guest & Loyalty' },
  { id: 'CHANNELS', label: 'Channels & Cancels' },
  { id: 'HOUSEKEEPING', label: 'Housekeeping' },
] as const;

const FREQUENCIES: AutomationFrequency[] = ['DAILY', 'WEEKLY', 'MONTHLY'];

export const CreateAutomationModal: React.FC<CreateAutomationModalProps> = ({
  isOpen,
  onClose,
  initialAutomation,
  outletId,
  onSave,
}) => {
  const isEditing = Boolean(initialAutomation);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState(initialAutomation?.name ?? '');
  const [description, setDescription] = useState(initialAutomation?.description ?? '');
  const [frequency, setFrequency] = useState<AutomationFrequency>(
    initialAutomation?.frequency ?? 'DAILY'
  );
  const [dateRangePreset, setDateRangePreset] = useState<DatePreset>(
    initialAutomation?.date_range_preset ?? 'yesterday'
  );

  const [reportType, setReportType] = useState(
    initialAutomation?.report_type ?? REPORT_TYPE_TEMPLATES[0].code
  );
  const [selectedMetrics, setSelectedMetrics] = useState<string[]>(
    initialAutomation?.selected_metrics ?? ['room_revenue', 'occupancy_pct', 'adr']
  );
  const [groupBy, setGroupBy] = useState<GroupBy>(initialAutomation?.group_by ?? 'daily');
  const [metricCategory, setMetricCategory] = useState<string>('ALL');
  const [metricSearch, setMetricSearch] = useState('');

  const [exportFormats, setExportFormats] = useState<ExportFormat[]>(
    initialAutomation?.export_formats ?? ['excel']
  );
  const [emailEnabled, setEmailEnabled] = useState(initialAutomation?.email_enabled ?? true);
  const [emailRecipients, setEmailRecipients] = useState<string[]>(
    initialAutomation?.email_recipients ?? []
  );
  const [emailInput, setEmailInput] = useState('');

  const [whatsappEnabled, setWhatsappEnabled] = useState(
    initialAutomation?.whatsapp_enabled ?? false
  );
  const [whatsappRecipients, setWhatsappRecipients] = useState<string[]>(
    initialAutomation?.whatsapp_recipients ?? []
  );
  const [whatsappInput, setWhatsappInput] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const filteredMetrics = useMemo(() => {
    const q = metricSearch.trim().toLowerCase();
    return AVAILABLE_METRICS.filter(m => {
      const catOk = metricCategory === 'ALL' || m.category === metricCategory;
      const searchOk = !q || m.label.toLowerCase().includes(q) || m.key.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [metricCategory, metricSearch]);

  if (!isOpen) return null;

  const handleSelectFrequency = (nextFreq: AutomationFrequency) => {
    setFrequency(nextFreq);
    if (!isEditing) {
      const meta = FIXED_SCHEDULE_META[nextFreq];
      setDateRangePreset(meta.defaultDatePreset);
      setGroupBy(meta.defaultGroupBy);
    }
  };

  const handleSelectTemplate = (code: string) => {
    setReportType(code);
    const tpl = REPORT_TYPE_TEMPLATES.find(t => t.code === code);
    if (tpl) {
      setSelectedMetrics(tpl.defaultMetrics);
    }
  };

  const toggleMetric = (key: string) => {
    setSelectedMetrics(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const toggleFormat = (fmt: ExportFormat) => {
    setExportFormats(prev => {
      if (prev.includes(fmt)) {
        return prev.length > 1 ? prev.filter(f => f !== fmt) : prev;
      }
      return [...prev, fmt];
    });
  };

  const handleAddEmail = () => {
    const cleaned = emailInput.trim().toLowerCase();
    if (!cleaned) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!emailRecipients.includes(cleaned)) {
      setEmailRecipients(prev => [...prev, cleaned]);
    }
    setEmailInput('');
    setErrorMsg(null);
  };

  const handleAddWhatsapp = () => {
    const cleaned = whatsappInput.trim().replace(/\s+/g, '');
    if (!cleaned) return;
    if (!/^\+?[0-9]{10,15}$/.test(cleaned)) {
      setErrorMsg('Enter a valid phone number with country code (e.g. +919876543210).');
      return;
    }
    if (!whatsappRecipients.includes(cleaned)) {
      setWhatsappRecipients(prev => [...prev, cleaned]);
    }
    setWhatsappInput('');
    setErrorMsg(null);
  };

  const handleNext = () => {
    setErrorMsg(null);
    if (step === 1) {
      if (!name.trim()) {
        setErrorMsg('Please enter an automation name.');
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (selectedMetrics.length === 0) {
        setErrorMsg('Select at least one metric to include in the report.');
        return;
      }
      setStep(3);
    }
  };

  const handleSaveClick = async () => {
    setErrorMsg(null);

    if (!emailEnabled && !whatsappEnabled) {
      setErrorMsg('Enable at least one delivery channel (Email or WhatsApp).');
      return;
    }
    if (emailEnabled && emailRecipients.length === 0) {
      setErrorMsg('Add at least one email recipient or disable Email delivery.');
      return;
    }
    if (whatsappEnabled && whatsappRecipients.length === 0) {
      setErrorMsg('Add at least one WhatsApp number or disable WhatsApp delivery.');
      return;
    }

    try {
      setIsSaving(true);
      await onSave({
        name: name.trim(),
        description: description.trim() || null,
        frequency,
        report_type: reportType,
        selected_metrics: selectedMetrics,
        group_by: groupBy,
        date_range_preset: dateRangePreset,
        export_formats: exportFormats,
        email_enabled: emailEnabled,
        email_recipients: emailRecipients,
        whatsapp_enabled: whatsappEnabled,
        whatsapp_recipients: whatsappRecipients,
        outlet_id: outletId,
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save report automation.');
    } finally {
      setIsSaving(false);
    }
  };

  const activeScheduleMeta = FIXED_SCHEDULE_META[frequency];

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl text-[var(--card-foreground)] overflow-hidden">
        {/* ─── HEADER ────────────────────────────────────────────────────────── */}
        <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-bold text-[var(--foreground)]">
              {isEditing ? 'Edit Report Automation' : 'New Report Automation'}
            </h2>
            <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
              Configure metrics, export format, and automated Email / WhatsApp delivery
            </p>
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

        {/* ─── STEPPER BAR ───────────────────────────────────────────────────── */}
        <div className="px-6 py-3 bg-[var(--muted)]/40 border-b border-[var(--border)] flex items-center gap-3 text-xs shrink-0">
          {[
            { num: 1 as const, label: 'Schedule & Info', icon: Clock },
            { num: 2 as const, label: 'Metrics & Data', icon: BarChart3 },
            { num: 3 as const, label: 'Format & Delivery', icon: Mail },
          ].map((s, idx) => {
            const Icon = s.icon;
            const active = step === s.num;
            const done = step > s.num;
            return (
              <React.Fragment key={s.num}>
                <button
                  type="button"
                  onClick={() => {
                    if (done || isEditing) setStep(s.num);
                  }}
                  className={`flex items-center gap-2 px-2.5 py-1 rounded-lg transition-colors ${
                    active
                      ? 'bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)] font-bold shadow-2xs'
                      : done
                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold cursor-pointer'
                      : 'text-[var(--muted-foreground)] font-medium'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                      done
                        ? 'bg-emerald-500 text-white'
                        : active
                        ? 'bg-[var(--primary)] text-white'
                        : 'bg-[var(--muted)] text-[var(--muted-foreground)]'
                    }`}
                  >
                    {done ? <Check className="w-3 h-3" /> : <Icon className="w-3 h-3" />}
                  </span>
                  <span className="hidden sm:inline">{s.label}</span>
                </button>
                {idx < 2 && <div className="flex-1 h-px bg-[var(--border)]" />}
              </React.Fragment>
            );
          })}
        </div>

        {/* ─── BODY ──────────────────────────────────────────────────────────── */}
        <form onSubmit={e => e.preventDefault()} className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {errorMsg && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 p-3 rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* ══ STEP 1: SCHEDULE & INFO ══════════════════════════════════════ */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="space-y-1.5">
                <label className="block font-semibold text-[var(--foreground)] uppercase tracking-wider text-[11px]">
                  Automation Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. Morning GM Revenue & Occupancy"
                  className="w-full bg-[var(--background)] border border-[var(--border)] rounded-xl px-3.5 py-2.5 text-sm text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-semibold text-[var(--foreground)] uppercase tracking-wider text-[11px]">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Short note on what this automated report covers"
                  className="w-full bg-[var(--background)] border border-[var(--border)] rounded-xl px-3.5 py-2 text-xs text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-[var(--foreground)] uppercase tracking-wider text-[11px]">
                    Delivery Frequency
                  </label>
                  <span className="inline-flex items-center gap-1 text-[10px] text-[var(--muted-foreground)] bg-[var(--muted)] px-2 py-0.5 rounded-full">
                    <Lock className="w-2.5 h-2.5" />
                    Fixed platform schedule
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {FREQUENCIES.map(freq => {
                    const meta = FIXED_SCHEDULE_META[freq];
                    const selected = frequency === freq;
                    return (
                      <button
                        key={freq}
                        type="button"
                        onClick={() => handleSelectFrequency(freq)}
                        className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                          selected
                            ? 'border-[var(--primary)] bg-[var(--primary)]/8 ring-1 ring-[var(--primary)]'
                            : 'border-[var(--border)] bg-[var(--background)] hover:border-[var(--muted-foreground)]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm text-[var(--foreground)]">
                            {meta.label}
                          </span>
                          {selected && (
                            <span className="w-4 h-4 rounded-full bg-[var(--primary)] text-white flex items-center justify-center">
                              <Check className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--muted-foreground)] mt-1">
                          {meta.fixedTimingText}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-semibold text-[var(--foreground)] uppercase tracking-wider text-[11px]">
                  Data Period Included in Each Run
                </label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={dateRangePreset}
                    onChange={e => setDateRangePreset(e.target.value as DatePreset)}
                    className="w-full bg-[var(--background)] border border-[var(--border)] rounded-xl pl-9 pr-3.5 py-2.5 text-xs font-medium text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                  >
                    {AUTOMATION_DATE_PRESETS.map(p => (
                      <option key={p.value} value={p.value}>
                        {p.label} — {p.hint}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-[11px] text-[var(--muted-foreground)]">
                  Schedule: <strong className="text-[var(--foreground)]">{activeScheduleMeta.fixedTimingText}</strong>
                </p>
              </div>
            </div>
          )}

          {/* ══ STEP 2: METRICS & DATA ═══════════════════════════════════════ */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block font-semibold text-[var(--foreground)] uppercase tracking-wider text-[11px]">
                    Report Template
                  </label>
                  <select
                    value={reportType}
                    onChange={e => handleSelectTemplate(e.target.value)}
                    className="w-full bg-[var(--background)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs font-medium text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                  >
                    {REPORT_TYPE_TEMPLATES.map(t => (
                      <option key={t.code} value={t.code}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-semibold text-[var(--foreground)] uppercase tracking-wider text-[11px]">
                    Row Grouping
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 bg-[var(--background)] p-1 rounded-xl border border-[var(--border)]">
                    {(['daily', 'weekly', 'monthly'] as GroupBy[]).map(g => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGroupBy(g)}
                        className={`py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                          groupBy === g
                            ? 'bg-[var(--primary)] text-white'
                            : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="font-semibold text-[var(--foreground)] uppercase tracking-wider text-[11px]">
                    Select Metrics ({selectedMetrics.length} selected)
                  </label>
                  <div className="relative w-full sm:w-52">
                    <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={metricSearch}
                      onChange={e => setMetricSearch(e.target.value)}
                      placeholder="Filter metrics..."
                      className="w-full bg-[var(--background)] border border-[var(--border)] rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[var(--primary)]"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {METRIC_CATEGORIES.map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setMetricCategory(cat.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer transition-colors ${
                        metricCategory === cat.id
                          ? 'bg-[var(--foreground)] text-[var(--background)]'
                          : 'bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                  {filteredMetrics.map(m => {
                    const checked = selectedMetrics.includes(m.key);
                    return (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => toggleMetric(m.key)}
                        className={`flex items-center justify-between p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          checked
                            ? 'border-[var(--primary)] bg-[var(--primary)]/8'
                            : 'border-[var(--border)] bg-[var(--background)] hover:border-[var(--muted-foreground)]/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: m.color }}
                          />
                          <div className="truncate">
                            <div className="font-semibold text-[var(--foreground)] truncate">
                              {m.label}
                            </div>
                            <div className="text-[10px] text-[var(--muted-foreground)]">
                              {m.category} · {m.unit}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                              : 'border-[var(--border)]'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ══ STEP 3: FORMAT & DELIVERY ════════════════════════════════════ */}
          {step === 3 && (
            <div className="space-y-5">
              {/* Export Formats */}
              <div className="space-y-2">
                <label className="block font-semibold text-[var(--foreground)] uppercase tracking-wider text-[11px]">
                  File Format
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    {
                      id: 'excel' as ExportFormat,
                      label: 'Excel (.xlsx)',
                      sub: 'Formatted workbook with summary & sheets',
                      icon: FileSpreadsheet,
                    },
                    {
                      id: 'csv' as ExportFormat,
                      label: 'CSV (.csv)',
                      sub: 'Lightweight raw table for imports',
                      icon: FileText,
                    },
                  ].map(fmt => {
                    const Icon = fmt.icon;
                    const active = exportFormats.includes(fmt.id);
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => toggleFormat(fmt.id)}
                        className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                          active
                            ? 'border-[var(--primary)] bg-[var(--primary)]/8'
                            : 'border-[var(--border)] bg-[var(--background)]'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-[var(--foreground)]">{fmt.label}</div>
                          <div className="text-[10px] text-[var(--muted-foreground)] mt-0.5">
                            {fmt.sub}
                          </div>
                        </div>
                        <span
                          className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                              : 'border-[var(--border)]'
                          }`}
                        >
                          {active && <Check className="w-3 h-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Email Delivery */}
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--background)] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[var(--primary)]" />
                    <span className="font-bold text-sm text-[var(--foreground)]">Email Delivery</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={emailEnabled}
                    onClick={() => setEmailEnabled(v => !v)}
                    className={`w-10 h-5 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                      emailEnabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full bg-white shadow-sm absolute top-0.5 left-0.5 transition-transform ${
                        emailEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {emailEnabled && (
                  <div className="space-y-2.5">
                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={emailInput}
                        onChange={e => setEmailInput(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddEmail();
                          }
                        }}
                        placeholder="gm@hotel.com"
                        className="flex-1 bg-[var(--card)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[var(--primary)]"
                      />
                      <button
                        type="button"
                        onClick={handleAddEmail}
                        className="px-3 py-2 rounded-xl bg-[var(--muted)] hover:bg-[var(--muted)]/80 font-semibold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </div>
                    {emailRecipients.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {emailRecipients.map(email => (
                          <span
                            key={email}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--card)] border border-[var(--border)] text-[11px] font-medium"
                          >
                            {email}
                            <button
                              type="button"
                              onClick={() =>
                                setEmailRecipients(prev => prev.filter(e => e !== email))
                              }
                              className="text-[var(--muted-foreground)] hover:text-rose-500 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* WhatsApp Delivery */}
              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--background)] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-emerald-500" />
                    <span className="font-bold text-sm text-[var(--foreground)]">
                      WhatsApp Delivery
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={whatsappEnabled}
                    onClick={() => setWhatsappEnabled(v => !v)}
                    className={`w-10 h-5 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                      whatsappEnabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full bg-white shadow-sm absolute top-0.5 left-0.5 transition-transform ${
                        whatsappEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {whatsappEnabled && (
                  <div className="space-y-2.5">
                    <div className="flex gap-2">
                      <input
                        type="tel"
                        value={whatsappInput}
                        onChange={e => setWhatsappInput(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddWhatsapp();
                          }
                        }}
                        placeholder="+919876543210"
                        className="flex-1 bg-[var(--card)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[var(--primary)]"
                      />
                      <button
                        type="button"
                        onClick={handleAddWhatsapp}
                        className="px-3 py-2 rounded-xl bg-[var(--muted)] hover:bg-[var(--muted)]/80 font-semibold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </div>
                    {whatsappRecipients.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {whatsappRecipients.map(phone => (
                          <span
                            key={phone}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--card)] border border-[var(--border)] text-[11px] font-medium"
                          >
                            {phone}
                            <button
                              type="button"
                              onClick={() =>
                                setWhatsappRecipients(prev => prev.filter(p => p !== phone))
                              }
                              className="text-[var(--muted-foreground)] hover:text-rose-500 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ─── FOOTER ACTIONS ──────────────────────────────────────────────── */}
          <div className="pt-4 border-t border-[var(--border)] flex items-center justify-between">
            <div>
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setStep(s => (s === 3 ? 2 : 1));
                  }}
                  className="px-3.5 py-2 rounded-xl border border-[var(--border)] text-xs font-semibold hover:bg-[var(--muted)] flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
              >
                Cancel
              </button>

              {step < 3 ? (
                <button
                  key="btn-next"
                  type="button"
                  onClick={handleNext}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--primary)] text-white hover:opacity-90 flex items-center gap-1.5 cursor-pointer"
                >
                  Next
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  key="btn-save"
                  type="button"
                  onClick={handleSaveClick}
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[var(--primary)] text-white hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  {isSaving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Automation'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
