import useSWR from 'swr';
import { graphqlRequest } from '../lib/graphql';
import type { OutletTaxRule } from './useTaxRules';
import { useUser } from './useUser';

export interface MealTypeDto {
  id: number;
  code: string;
  name: string;
  defaultChargeCategory: string;
}

export interface MealPlanDto {
  id: number;
  code: string;
  name: string;
  description?: string | null;
}

export interface MealPlanRuleDto {
  id: number;
  mealPlanCode: string;
  mealTypeCode: string;
  validFrom?: string | null;
  validTo?: string | null;
  chargeCategory: string;
  adultRate: number;
  youthRate: number;
  childRate: number;
  postNextDay: boolean;
  perRoom: boolean;
  isPercentage: boolean;
  postOnce: boolean;
  currency: string;
}

export interface MealPlansConfigResponse {
  mealTypes: MealTypeDto[];
  mealPlans: MealPlanDto[];
  rules: MealPlanRuleDto[];
}

const GET_MEAL_PLANS_QUERY = `
  query GetMealPlansConfig {
    mealPlansConfig {
      mealTypes {
        id
        code
        name
        defaultChargeCategory
      }
      mealPlans {
        id
        code
        name
        description
      }
      rules {
        id
        mealPlanCode
        mealTypeCode
        validFrom
        validTo
        chargeCategory
        adultRate
        youthRate
        childRate
        postNextDay
        perRoom
        isPercentage
        postOnce
        currency
      }
    }
  }
`;

const SYNC_MEAL_PLANS_MUTATION = `
  mutation SyncMealPlans($input: SyncMealPlansInput!) {
    syncMealPlans(input: $input) {
      mealTypes {
        id
        code
        name
        defaultChargeCategory
      }
      mealPlans {
        id
        code
        name
        description
      }
      rules {
        id
        mealPlanCode
        mealTypeCode
        validFrom
        validTo
        chargeCategory
        adultRate
        youthRate
        childRate
        postNextDay
        perRoom
        isPercentage
        postOnce
        currency
      }
    }
  }
`;

export function useMealPlans(enabled = true) {
  const { user } = useUser();
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : null;
  const { data, error, isLoading, mutate } = useSWR<MealPlansConfigResponse>(
    enabled && outletId ? ['outlet-meal-plans', outletId] : null,
    async () => {
      const res = await graphqlRequest<{ mealPlansConfig: MealPlansConfigResponse }>(
        GET_MEAL_PLANS_QUERY
      );
      return res.mealPlansConfig;
    },
    { revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  return {
    mealTypes: data?.mealTypes ?? [],
    mealPlans: data?.mealPlans ?? [],
    rules: data?.rules ?? [],
    isLoading,
    error,
    refreshMealPlans: mutate,
  };
}

export async function syncMealPlansApi(payload: {
  mealTypes: Array<{ code: string; name: string; defaultChargeCategory: string }>;
  mealPlans: Array<{ code: string; name: string; description?: string | null }>;
  rules: Array<{
    mealPlanCode: string;
    mealTypeCode: string;
    validFrom?: string | null;
    validTo?: string | null;
    chargeCategory: string;
    adultRate: number;
    youthRate: number;
    childRate: number;
    postNextDay: boolean;
    perRoom: boolean;
    isPercentage: boolean;
    postOnce: boolean;
    currency: string;
  }>;
}) {
  const res = await graphqlRequest<{ syncMealPlans: MealPlansConfigResponse }>(
    SYNC_MEAL_PLANS_MUTATION,
    { input: payload }
  );
  return res.syncMealPlans;
}

function roundHalfUp(n: number): number {
  return Math.round((n + 1e-9) * 100) / 100;
}

function resolveCategoryTaxFraction(
  chargeCategory: string,
  unitAmount: number,
  taxRules?: OutletTaxRule[]
): number {
  if (taxRules && taxRules.length > 0) {
    const matched = taxRules.filter(
      r => r.isActive && r.chargeCategory.toUpperCase() === chargeCategory.toUpperCase()
    );
    for (const r of matched) {
      const minOk = r.minAmount == null || unitAmount >= r.minAmount;
      const maxOk = r.maxAmount == null || unitAmount <= r.maxAmount;
      if (minOk && maxOk) return r.gstRate / 100;
    }
    if (matched.length > 0) return matched[0].gstRate / 100;
  }
  return chargeCategory.toUpperCase() === 'FOOD_BEVERAGE' ? 0.05 : 0.18;
}

export function calculateMealPlanPreview(params: {
  mealPlanId?: number | null;
  mealPlans: MealPlanDto[];
  rules: MealPlanRuleDto[];
  checkIn: string;
  nights: number;
  adults: number;
  children: number;
  nightlyRate: number;
  taxRules?: OutletTaxRule[];
  isTaxInclusive?: boolean;
}): { subtotal: number; tax: number; total: number } {
  const {
    mealPlanId,
    mealPlans,
    rules,
    checkIn,
    nights,
    adults,
    children,
    nightlyRate,
    taxRules,
    isTaxInclusive = false,
  } = params;
  if (!mealPlanId) return { subtotal: 0, tax: 0, total: 0 };
  const plan = mealPlans.find(p => p.id === mealPlanId);
  if (!plan) return { subtotal: 0, tax: 0, total: 0 };

  let subtotal = 0;
  let tax = 0;

  for (const r of rules) {
    if (r.mealPlanCode !== plan.code) continue;
    if (r.validFrom && checkIn < r.validFrom) continue;
    if (r.validTo && checkIn > r.validTo) continue;

    let adultRate = r.adultRate;
    let childRate = r.childRate;
    if (r.isPercentage) {
      adultRate = roundHalfUp((nightlyRate * adultRate) / 100);
      childRate = roundHalfUp((nightlyRate * childRate) / 100);
    }

    const perNight = r.perRoom
      ? adultRate
      : roundHalfUp(adultRate * Math.max(1, adults) + childRate * Math.max(0, children));
    if (perNight <= 0) continue;

    const qty = r.postOnce ? 1 : Math.max(1, nights);
    const lineGross = roundHalfUp(perNight * qty);
    const rateFrac = resolveCategoryTaxFraction(r.chargeCategory, perNight, taxRules);
    const lineSub =
      isTaxInclusive && rateFrac > 0
        ? roundHalfUp((lineGross * 100) / (100 + rateFrac * 100))
        : lineGross;
    const lineTax = isTaxInclusive
      ? roundHalfUp(lineGross - lineSub)
      : roundHalfUp(lineSub * rateFrac);

    subtotal += lineSub;
    tax += lineTax;
  }

  subtotal = roundHalfUp(subtotal);
  tax = roundHalfUp(tax);
  return { subtotal, tax, total: roundHalfUp(subtotal + tax) };
}
