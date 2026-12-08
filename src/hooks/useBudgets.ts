import useSWR from 'swr';
import { customFetch } from '../lib/api';

export type BudgetDimension = 'OCCUPANCY' | 'REVENUE' | 'MARKET_SEGMENT' | 'COVERS';

export interface BudgetItem {
  code: string;
  label: string;
}

export interface BudgetMonthRow {
  month: number;
  monthName: string;
  calendarYear: number;
  lastYearBudget: number;
  lastYearActual: number;
  currentYearBudget: number;
  currentYearActual: number;
  nextYearBudget: number;
}

export interface BudgetMatrixResponse {
  dimension: BudgetDimension;
  itemKey: string;
  fiscalYear: number;
  rows: BudgetMonthRow[];
}

export function useBudgetItems(dimension: BudgetDimension, enabled = true) {
  const { data, error, isLoading, mutate } = useSWR<BudgetItem[]>(
    enabled ? ['budget-items', dimension] : null,
    () => customFetch<BudgetItem[]>(`/api/v1/budgets/items?dimension=${dimension}`),
    { revalidateOnFocus: false }
  );

  return {
    items: data ?? [],
    isLoading,
    error,
    refreshItems: mutate,
  };
}

export function useBudgetMatrix(
  dimension: BudgetDimension,
  itemKey: string | null,
  fiscalYear: number,
  enabled = true
) {
  const { data, error, isLoading, mutate } = useSWR<BudgetMatrixResponse>(
    enabled && itemKey ? ['budget-matrix', dimension, itemKey, fiscalYear] : null,
    () =>
      customFetch<BudgetMatrixResponse>(
        `/api/v1/budgets/matrix?dimension=${dimension}&item_key=${encodeURIComponent(
          itemKey!
        )}&fiscal_year=${fiscalYear}`
      ),
    { revalidateOnFocus: false }
  );

  return {
    matrix: data,
    isLoading,
    error,
    refreshMatrix: mutate,
  };
}

export async function saveBudgetsApi(payload: {
  dimension: BudgetDimension;
  itemKey: string;
  cells: Array<{ fiscalYear: number; month: number; amount: number }>;
}) {
  return customFetch<{ status: string; count: number }>('/api/v1/budgets/save', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
