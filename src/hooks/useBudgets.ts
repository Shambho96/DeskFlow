import useSWR from 'swr';
import { graphqlRequest } from '../lib/graphql';
import { useUser } from './useUser';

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

const GET_BUDGET_ITEMS_QUERY = `
  query GetBudgetItems($dimension: String!) {
    budgetItems(dimension: $dimension) {
      code
      label
    }
  }
`;

const GET_BUDGET_MATRIX_QUERY = `
  query GetBudgetMatrix($dimension: String!, $itemKey: String!, $fiscalYear: Int!) {
    budgetMatrix(dimension: $dimension, itemKey: $itemKey, fiscalYear: $fiscalYear) {
      dimension
      itemKey
      fiscalYear
      rows {
        month
        monthName
        calendarYear
        lastYearBudget
        lastYearActual
        currentYearBudget
        currentYearActual
        nextYearBudget
      }
    }
  }
`;

const SAVE_BUDGETS_MUTATION = `
  mutation SaveBudgets($input: SaveBudgetsInput!) {
    saveBudgets(input: $input)
  }
`;

export function useBudgetItems(dimension: BudgetDimension, enabled = true) {
  const { user } = useUser();
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : null;
  const { data, error, isLoading, mutate } = useSWR<BudgetItem[]>(
    enabled && outletId ? ['budget-items', outletId, dimension] : null,
    async () => {
      const res = await graphqlRequest<{ budgetItems: BudgetItem[] }>(
        GET_BUDGET_ITEMS_QUERY,
        { dimension }
      );
      return res.budgetItems;
    },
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
  const { user } = useUser();
  const outletId = user?.active_outlet_id ? Number(user.active_outlet_id) : null;
  const { data, error, isLoading, mutate } = useSWR<BudgetMatrixResponse>(
    enabled && outletId && itemKey ? ['budget-matrix', outletId, dimension, itemKey, fiscalYear] : null,
    async () => {
      const res = await graphqlRequest<{ budgetMatrix: BudgetMatrixResponse }>(
        GET_BUDGET_MATRIX_QUERY,
        { dimension, itemKey: itemKey!, fiscalYear }
      );
      return res.budgetMatrix;
    },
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
  const res = await graphqlRequest<{ saveBudgets: boolean }>(SAVE_BUDGETS_MUTATION, {
    input: payload,
  });
  return { status: res.saveBudgets ? 'saved' : 'failed', count: payload.cells.length };
}
