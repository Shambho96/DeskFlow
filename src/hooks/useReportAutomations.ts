import { useCallback } from 'react';
import useSWR from 'swr';
import { graphqlRequest } from '../lib/graphql';
import { useUser } from './useUser';
import {
  CREATE_REPORT_AUTOMATION,
  DELETE_REPORT_AUTOMATION,
  GET_REPORT_AUTOMATIONS,
  GET_REPORT_AUTOMATION_LOGS,
  TOGGLE_REPORT_AUTOMATION,
  UPDATE_REPORT_AUTOMATION,
} from '../graphql/reportAutomationQueries';
import type {
  CreateReportAutomationInput,
  ExportFormat,
  ReportAutomation,
  ReportAutomationLog,
} from '../types/reportAutomation';

function normalizeAutomation(raw: any): ReportAutomation {
  return {
    id: Number(raw?.id ?? 0),
    client_id: Number(raw?.client_id ?? raw?.clientId ?? 0),
    outlet_id: Number(raw?.outlet_id ?? raw?.outletId ?? 0),
    created_by_user_id: Number(raw?.created_by_user_id ?? raw?.createdByUserId ?? 0),
    name: raw?.name ?? '',
    description: raw?.description ?? null,
    frequency: raw?.frequency ?? 'DAILY',
    report_type: raw?.report_type ?? raw?.reportType ?? 'ROOM_REVENUE',
    selected_metrics: raw?.selected_metrics ?? raw?.selectedMetrics ?? [],
    group_by: raw?.group_by ?? raw?.groupBy ?? 'daily',
    date_range_preset: raw?.date_range_preset ?? raw?.dateRangePreset ?? 'yesterday',
    export_formats: (raw?.export_formats ?? raw?.exportFormats ?? ['excel']) as ExportFormat[],
    email_enabled: Boolean(raw?.email_enabled ?? raw?.emailEnabled ?? true),
    email_recipients: raw?.email_recipients ?? raw?.emailRecipients ?? [],
    whatsapp_enabled: Boolean(raw?.whatsapp_enabled ?? raw?.whatsappEnabled ?? false),
    whatsapp_recipients: raw?.whatsapp_recipients ?? raw?.whatsappRecipients ?? [],
    is_active: Boolean(raw?.is_active ?? raw?.isActive ?? true),
    last_run_at: raw?.last_run_at ?? raw?.lastRunAt ?? null,
    last_status: raw?.last_status ?? raw?.lastStatus ?? null,
    created_at: raw?.created_at ?? raw?.createdAt ?? '',
    updated_at: raw?.updated_at ?? raw?.updatedAt ?? '',
  };
}

function normalizeLog(raw: any): ReportAutomationLog {
  return {
    id: Number(raw?.id ?? 0),
    automation_id: Number(raw?.automation_id ?? raw?.automationId ?? 0),
    triggered_at: raw?.triggered_at ?? raw?.triggeredAt ?? '',
    completed_at: raw?.completed_at ?? raw?.completedAt ?? null,
    duration_ms: raw?.duration_ms ?? raw?.durationMs ?? null,
    status: raw?.status ?? 'SUCCESS',
    channels_dispatched: raw?.channels_dispatched ?? raw?.channelsDispatched ?? {},
    file_urls: raw?.file_urls ?? raw?.fileUrls ?? [],
    error_details: raw?.error_details ?? raw?.errorDetails ?? null,
    created_at: raw?.created_at ?? raw?.createdAt ?? '',
  };
}

function toGqlInput(input: Partial<CreateReportAutomationInput>) {
  const payload: Record<string, any> = {};
  if (input.name !== undefined) payload.name = input.name;
  if (input.description !== undefined) payload.description = input.description;
  if (input.frequency !== undefined) payload.frequency = input.frequency;
  if (input.report_type !== undefined) payload.reportType = input.report_type;
  if (input.selected_metrics !== undefined) payload.selectedMetrics = input.selected_metrics;
  if (input.group_by !== undefined) payload.groupBy = input.group_by;
  if (input.date_range_preset !== undefined) payload.dateRangePreset = input.date_range_preset;
  if (input.export_formats !== undefined) payload.exportFormats = input.export_formats;
  if (input.email_enabled !== undefined) payload.emailEnabled = input.email_enabled;
  if (input.email_recipients !== undefined) payload.emailRecipients = input.email_recipients;
  if (input.whatsapp_enabled !== undefined) payload.whatsappEnabled = input.whatsapp_enabled;
  if (input.whatsapp_recipients !== undefined) payload.whatsappRecipients = input.whatsapp_recipients;
  if (input.outlet_id !== undefined) payload.outletId = input.outlet_id;
  return payload;
}

export function useReportAutomations(outletId?: number) {
  const { user } = useUser();
  const effectiveOutletId =
    outletId ?? (user?.active_outlet_id ? Number(user.active_outlet_id) : undefined);

  const { data, error, isLoading, mutate } = useSWR<{ reportAutomations: any[] }>(
    user ? ['report-automations', user.id, effectiveOutletId] : null,
    () => graphqlRequest(GET_REPORT_AUTOMATIONS, { outletId: effectiveOutletId }),
    { revalidateOnFocus: false, dedupingInterval: 30_000 }
  );

  const automations: ReportAutomation[] = (data?.reportAutomations ?? []).map(normalizeAutomation);

  const createAutomation = useCallback(
    async (input: CreateReportAutomationInput) => {
      await graphqlRequest(CREATE_REPORT_AUTOMATION, {
        input: toGqlInput({ ...input, outlet_id: input.outlet_id ?? effectiveOutletId }),
      });
      await mutate();
    },
    [effectiveOutletId, mutate]
  );

  const updateAutomation = useCallback(
    async (id: number, input: Partial<CreateReportAutomationInput>) => {
      const { outlet_id: _ignoredOutletId, ...rest } = input;
      await graphqlRequest(UPDATE_REPORT_AUTOMATION, {
        id,
        input: toGqlInput(rest),
      });
      await mutate();
    },
    [mutate]
  );

  const toggleAutomation = useCallback(
    async (id: number, isActive: boolean) => {
      await graphqlRequest(TOGGLE_REPORT_AUTOMATION, { id, isActive });
      await mutate();
    },
    [mutate]
  );

  const deleteAutomation = useCallback(
    async (id: number) => {
      await graphqlRequest(DELETE_REPORT_AUTOMATION, { id });
      await mutate();
    },
    [mutate]
  );

  return {
    automations,
    isLoading,
    error,
    createAutomation,
    updateAutomation,
    toggleAutomation,
    deleteAutomation,
  };
}

export function useReportAutomationLogs(automationId: number | null) {
  const { user } = useUser();
  const { data, isLoading } = useSWR<{ reportAutomationLogs: any[] }>(
    user && automationId ? ['report-automation-logs', user.id, automationId] : null,
    () => graphqlRequest(GET_REPORT_AUTOMATION_LOGS, { automationId, limit: 25, offset: 0 }),
    { revalidateOnFocus: false }
  );

  const logs: ReportAutomationLog[] = (data?.reportAutomationLogs ?? []).map(normalizeLog);
  return { logs, isLoading };
}
