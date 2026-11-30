import type { DatePreset, GroupBy } from './reporting';

export type AutomationFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY';
export type AutomationStatus = 'SUCCESS' | 'FAILED' | 'PARTIAL' | 'RUNNING';
export type ExportFormat = 'excel' | 'csv';

export interface ReportAutomation {
  id: number;
  client_id: number;
  outlet_id: number;
  created_by_user_id: number;
  name: string;
  description?: string | null;
  frequency: AutomationFrequency;
  report_type: string;
  selected_metrics: string[];
  group_by: GroupBy;
  date_range_preset: DatePreset;
  export_formats: ExportFormat[];
  email_enabled: boolean;
  email_recipients: string[];
  whatsapp_enabled: boolean;
  whatsapp_recipients: string[];
  is_active: boolean;
  last_run_at?: string | null;
  last_status?: AutomationStatus | null;
  created_at: string;
  updated_at: string;
}

export interface ReportAutomationLog {
  id: number;
  automation_id: number;
  triggered_at: string;
  completed_at?: string | null;
  duration_ms?: number | null;
  status: AutomationStatus;
  channels_dispatched: {
    email?: boolean;
    whatsapp?: boolean;
  };
  file_urls: string[];
  error_details?: string | null;
  created_at: string;
}

export interface CreateReportAutomationInput {
  name: string;
  description?: string | null;
  frequency: AutomationFrequency;
  report_type: string;
  selected_metrics: string[];
  group_by: GroupBy;
  date_range_preset: DatePreset;
  export_formats: ExportFormat[];
  email_enabled: boolean;
  email_recipients: string[];
  whatsapp_enabled: boolean;
  whatsapp_recipients: string[];
  outlet_id?: number;
}

export interface ScheduleMeta {
  label: string;
  shortLabel: string;
  fixedTimingText: string;
  defaultDatePreset: DatePreset;
  defaultGroupBy: GroupBy;
  badgeClass: string;
}

export const FIXED_SCHEDULE_META: Record<AutomationFrequency, ScheduleMeta> = {
  DAILY: {
    label: 'Daily',
    shortLabel: 'Daily · 9:00 AM',
    fixedTimingText: 'Runs every day at 9:00 AM IST',
    defaultDatePreset: 'yesterday',
    defaultGroupBy: 'daily',
    badgeClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/25',
  },
  WEEKLY: {
    label: 'Weekly',
    shortLabel: 'Weekly · Mon 9:00 AM',
    fixedTimingText: 'Runs every Monday at 9:00 AM IST',
    defaultDatePreset: 'last_7_days',
    defaultGroupBy: 'daily',
    badgeClass: 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/25',
  },
  MONTHLY: {
    label: 'Monthly',
    shortLabel: 'Monthly · 1st 9:00 AM',
    fixedTimingText: 'Runs on the 1st of every month at 9:00 AM IST',
    defaultDatePreset: 'last_30_days',
    defaultGroupBy: 'weekly',
    badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25',
  },
};

export const AUTOMATION_DATE_PRESETS: Array<{ value: DatePreset; label: string; hint: string }> = [
  { value: 'yesterday', label: 'Yesterday', hint: 'Best for Daily reports' },
  { value: 'today', label: 'Today (So Far)', hint: 'Same-day snapshot' },
  { value: 'last_7_days', label: 'Last 7 Days', hint: 'Best for Weekly reports' },
  { value: 'last_14_days', label: 'Last 14 Days', hint: 'Two-week comparison' },
  { value: 'last_30_days', label: 'Last 30 Days', hint: 'Best for Monthly reports' },
  { value: 'month_to_date', label: 'Month to Date (MTD)', hint: '1st of current month to date' },
  { value: 'last_month', label: 'Last Month', hint: 'Full previous calendar month' },
];
