import useSWR from 'swr';
import { graphqlRequest } from '../lib/graphql';
import { useUser } from './useUser';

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

const GET_OUTLET_TAX_CONFIG_QUERY = `
  query GetOutletTaxConfig {
    outletTaxConfig {
      settings {
        gstin
        legalName
        stateName
        isSpecifiedPremises
        showCgstSgstSplit
        isTaxInclusive
      }
      rules {
        id
        chargeCategory
        minAmount
        maxAmount
        gstRate
        sacCode
        description
        isActive
      }
    }
  }
`;

const UPDATE_OUTLET_TAX_CONFIG_MUTATION = `
  mutation UpdateOutletTaxConfig($input: UpdateTaxConfigInput!) {
    updateOutletTaxConfig(input: $input) {
      settings {
        gstin
        legalName
        stateName
        isSpecifiedPremises
        showCgstSgstSplit
        isTaxInclusive
      }
      rules {
        id
        chargeCategory
        minAmount
        maxAmount
        gstRate
        sacCode
        description
        isActive
      }
    }
  }
`;

const RESET_OUTLET_TAX_DEFAULTS_MUTATION = `
  mutation ResetOutletTaxDefaults {
    resetOutletTaxDefaults {
      settings {
        gstin
        legalName
        stateName
        isSpecifiedPremises
        showCgstSgstSplit
        isTaxInclusive
      }
      rules {
        id
        chargeCategory
        minAmount
        maxAmount
        gstRate
        sacCode
        description
        isActive
      }
    }
  }
`;

export function useTaxRules(enabled = true) {
  const { user } = useUser();
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : null;
  const { data, error, isLoading, mutate } = useSWR<TaxConfigResponse>(
    enabled && outletId ? ['outlet-tax-rules', outletId] : null,
    async () => {
      const res = await graphqlRequest<{ outletTaxConfig: TaxConfigResponse }>(
        GET_OUTLET_TAX_CONFIG_QUERY
      );
      return res.outletTaxConfig;
    },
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
  const res = await graphqlRequest<{ updateOutletTaxConfig: TaxConfigResponse }>(
    UPDATE_OUTLET_TAX_CONFIG_MUTATION,
    { input: payload }
  );
  return res.updateOutletTaxConfig;
}

export async function resetGovtTaxDefaultsApi() {
  const res = await graphqlRequest<{ resetOutletTaxDefaults: TaxConfigResponse }>(
    RESET_OUTLET_TAX_DEFAULTS_MUTATION
  );
  return res.resetOutletTaxDefaults;
}
