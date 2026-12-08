import useSWR from 'swr';
import { customFetch } from '../lib/api';

export interface OutletTaxSettings {
  gstin?: string | null;
  legalName?: string | null;
  stateName?: string | null;
  isSpecifiedPremises: boolean;
  showCgstSgstSplit: boolean;
  isTaxInclusive: boolean;
}

export interface OutletTaxRule {
  id: number;
  chargeCategory: string;
  minAmount?: number | null;
  maxAmount?: number | null;
  gstRate: number;
  sacCode?: string | null;
  description?: string | null;
  isActive: boolean;
}

export interface TaxConfigResponse {
  settings: OutletTaxSettings;
  rules: OutletTaxRule[];
}

export function resolveRoomGstRateFromRules(
  nightlyRate: number,
  rules?: OutletTaxRule[]
): number {
  if (rules && rules.length > 0) {
    const roomRules = rules.filter(
      r => r.isActive && r.chargeCategory.toUpperCase() === 'ROOM_CHARGE'
    );
    for (const r of roomRules) {
      const minOk = r.minAmount == null || nightlyRate >= r.minAmount;
      const maxOk = r.maxAmount == null || nightlyRate <= r.maxAmount;
      if (minOk && maxOk) {
        return r.gstRate / 100;
      }
    }
    if (roomRules.length > 0) {
      return roomRules[0].gstRate / 100;
    }
  }
  return nightlyRate > 7500 ? 0.18 : 0.05;
}

export function useTaxRules(enabled = true) {
  const { data, error, isLoading, mutate } = useSWR<TaxConfigResponse>(
    enabled ? 'outlet-tax-rules' : null,
    () => customFetch<TaxConfigResponse>('/api/v1/tax-rules'),
    { revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  return {
    taxSettings: data?.settings ?? null,
    taxRules: data?.rules ?? [],
    isLoading,
    error,
    refreshTaxRules: mutate,
  };
}

export async function updateTaxConfigApi(payload: {
  gstin?: string | null;
  legalName?: string | null;
  stateName?: string | null;
  isSpecifiedPremises: boolean;
  showCgstSgstSplit: boolean;
  isTaxInclusive: boolean;
  rules: Array<{
    chargeCategory: string;
    minAmount?: number | null;
    maxAmount?: number | null;
    gstRate: number;
    sacCode?: string | null;
    description?: string | null;
    isActive: boolean;
  }>;
}) {
  return customFetch<TaxConfigResponse>('/api/v1/tax-rules', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function resetGovtTaxDefaultsApi() {
  return customFetch<TaxConfigResponse>('/api/v1/tax-rules/reset-govt-defaults', {
    method: 'POST',
  });
}
