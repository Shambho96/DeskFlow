import React, { useState } from 'react';
import {
  UtensilsCrossed,
  Plus,
  Trash2,
  RotateCcw,
  Save,
  Check,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/Select';
import { syncMealPlansApi, useMealPlans } from '../../hooks/useMealPlans';
import { useUser } from '../../hooks/useUser';

export interface MealTypeItem {
  id: string;
  code: string;
  name: string;
  defaultChargeCategory: string;
}

export interface MealPlanItem {
  id: string;
  code: string;
  name: string;
  description: string;
}

export interface MealPlanRuleRow {
  id: string;
  mealPlanCode: string;
  mealTypeCode: string;
  validFrom: string;
  validTo: string;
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

const DEFAULT_MEAL_TYPES: MealTypeItem[] = [
  { id: 'mt-1', code: 'BFST', name: 'Breakfast', defaultChargeCategory: 'FOOD_BEVERAGE' },
  { id: 'mt-2', code: 'LNCH', name: 'Lunch', defaultChargeCategory: 'FOOD_BEVERAGE' },
  { id: 'mt-3', code: 'DINR', name: 'Dinner', defaultChargeCategory: 'FOOD_BEVERAGE' },
];

const DEFAULT_MEAL_PLANS: MealPlanItem[] = [
  { id: 'mp-1', code: 'EP', name: 'European Plan (Room Only)', description: 'Accommodation only, no meals included' },
  { id: 'mp-2', code: 'CP', name: 'Continental Plan', description: 'Room + Breakfast' },
  { id: 'mp-3', code: 'MAP_LUNCH', name: 'Modified American Plan - Lunch', description: 'Room + Breakfast + Lunch' },
  { id: 'mp-4', code: 'MAP_DINNER', name: 'Modified American Plan - Dinner', description: 'Room + Breakfast + Dinner' },
  { id: 'mp-5', code: 'AP', name: 'American Plan', description: 'Room + Breakfast + Lunch + Dinner' },
];

const DEFAULT_RULES: MealPlanRuleRow[] = [
  {
    id: 'r-1',
    mealPlanCode: 'AP',
    mealTypeCode: 'BFST',
    validFrom: '2026-01-01',
    validTo: '2027-12-31',
    chargeCategory: 'FOOD_BEVERAGE',
    adultRate: 150,
    youthRate: 0,
    childRate: 0,
    postNextDay: true,
    perRoom: false,
    isPercentage: false,
    postOnce: false,
    currency: 'INR',
  },
  {
    id: 'r-2',
    mealPlanCode: 'AP',
    mealTypeCode: 'LNCH',
    validFrom: '2026-01-01',
    validTo: '2027-12-31',
    chargeCategory: 'FOOD_BEVERAGE',
    adultRate: 250,
    youthRate: 0,
    childRate: 0,
    postNextDay: false,
    perRoom: false,
    isPercentage: false,
    postOnce: false,
    currency: 'INR',
  },
  {
    id: 'r-3',
    mealPlanCode: 'AP',
    mealTypeCode: 'DINR',
    validFrom: '2026-01-01',
    validTo: '2027-12-31',
    chargeCategory: 'FOOD_BEVERAGE',
    adultRate: 250,
    youthRate: 0,
    childRate: 0,
    postNextDay: false,
    perRoom: false,
    isPercentage: false,
    postOnce: false,
    currency: 'INR',
  },
  {
    id: 'r-4',
    mealPlanCode: 'CP',
    mealTypeCode: 'BFST',
    validFrom: '2026-01-01',
    validTo: '2027-12-31',
    chargeCategory: 'FOOD_BEVERAGE',
    adultRate: 150,
    youthRate: 0,
    childRate: 0,
    postNextDay: true,
    perRoom: false,
    isPercentage: false,
    postOnce: false,
    currency: 'INR',
  },
  {
    id: 'r-5',
    mealPlanCode: 'MAP_LUNCH',
    mealTypeCode: 'BFST',
    validFrom: '2026-01-01',
    validTo: '2027-12-31',
    chargeCategory: 'FOOD_BEVERAGE',
    adultRate: 150,
    youthRate: 0,
    childRate: 0,
    postNextDay: true,
    perRoom: false,
    isPercentage: false,
    postOnce: false,
    currency: 'INR',
  },
  {
    id: 'r-6',
    mealPlanCode: 'MAP_LUNCH',
    mealTypeCode: 'LNCH',
    validFrom: '2026-01-01',
    validTo: '2027-12-31',
    chargeCategory: 'FOOD_BEVERAGE',
    adultRate: 250,
    youthRate: 0,
    childRate: 0,
    postNextDay: false,
    perRoom: false,
    isPercentage: false,
    postOnce: false,
    currency: 'INR',
  },
  {
    id: 'r-7',
    mealPlanCode: 'MAP_DINNER',
    mealTypeCode: 'BFST',
    validFrom: '2026-01-01',
    validTo: '2027-12-31',
    chargeCategory: 'FOOD_BEVERAGE',
    adultRate: 150,
    youthRate: 0,
    childRate: 0,
    postNextDay: true,
    perRoom: false,
    isPercentage: false,
    postOnce: false,
    currency: 'INR',
  },
  {
    id: 'r-8',
    mealPlanCode: 'MAP_DINNER',
    mealTypeCode: 'DINR',
    validFrom: '2026-01-01',
    validTo: '2027-12-31',
    chargeCategory: 'FOOD_BEVERAGE',
    adultRate: 250,
    youthRate: 0,
    childRate: 0,
    postNextDay: false,
    perRoom: false,
    isPercentage: false,
    postOnce: false,
    currency: 'INR',
  },
];

const ToggleCell: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    aria-label={label}
    aria-pressed={checked}
    className={cn(
      'w-5 h-5 mx-auto rounded-md border flex items-center justify-center transition-colors cursor-pointer',
      checked
        ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)]'
        : 'bg-[var(--background)] border-[var(--border)] hover:border-[var(--primary)]/50'
    )}
  >
    {checked && <Check className="w-3.5 h-3.5" />}
  </button>
);

export const MealPlansTab: React.FC = () => {
  const { user } = useUser();
  const activeOutletId = user?.active_outlet_id ?? null;
  const {
    mealTypes: serverTypes,
    mealPlans: serverPlans,
    rules: serverRules,
    isLoading,
    refreshMealPlans,
  } = useMealPlans();

  const [draftTypes, setDraftTypes] = useState<MealTypeItem[] | null>(null);
  const [draftPlans, setDraftPlans] = useState<MealPlanItem[] | null>(null);
  const [draftRules, setDraftRules] = useState<MealPlanRuleRow[] | null>(null);
  const [filterPlanCode, setFilterPlanCode] = useState<string>('ALL');
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [prevOutletId, setPrevOutletId] = useState(activeOutletId);
  if (activeOutletId !== prevOutletId) {
    setPrevOutletId(activeOutletId);
    setDraftTypes(null);
    setDraftPlans(null);
    setDraftRules(null);
    setFilterPlanCode('ALL');
    setFeedback(null);
  }

  const mealTypes: MealTypeItem[] =
    draftTypes ??
    serverTypes.map(t => ({
      id: String(t.id),
      code: t.code,
      name: t.name,
      defaultChargeCategory: t.defaultChargeCategory,
    }));

  const mealPlans: MealPlanItem[] =
    draftPlans ??
    serverPlans.map(p => ({
      id: String(p.id),
      code: p.code,
      name: p.name,
      description: p.description || '',
    }));

  const rules: MealPlanRuleRow[] =
    draftRules ??
    serverRules.map(r => ({
      id: String(r.id),
      mealPlanCode: r.mealPlanCode,
      mealTypeCode: r.mealTypeCode,
      validFrom: r.validFrom || '2026-01-01',
      validTo: r.validTo || '2027-12-31',
      chargeCategory: r.chargeCategory,
      adultRate: r.adultRate,
      youthRate: r.youthRate,
      childRate: r.childRate,
      postNextDay: r.postNextDay,
      perRoom: r.perRoom,
      isPercentage: r.isPercentage,
      postOnce: r.postOnce,
      currency: r.currency,
    }));

  // Inline "Define Meal Type" form
  const [showAddType, setShowAddType] = useState(false);
  const [newTypeCode, setNewTypeCode] = useState('');
  const [newTypeName, setNewTypeName] = useState('');

  // Inline "Define Meal Plan" form
  const [showAddPlan, setShowAddPlan] = useState(false);
  const [newPlanCode, setNewPlanCode] = useState('');
  const [newPlanName, setNewPlanName] = useState('');

  const handleAddMealType = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newTypeCode.trim().toUpperCase().replace(/\s+/g, '_');
    const name = newTypeName.trim();
    if (!code || !name) return;
    if (mealTypes.some(t => t.code === code)) return;
    setDraftTypes([
      ...mealTypes,
      { id: `mt-${Date.now()}`, code, name, defaultChargeCategory: 'FOOD_BEVERAGE' },
    ]);
    setNewTypeCode('');
    setNewTypeName('');
    setShowAddType(false);
    setFeedback(null);
  };

  const handleAddMealPlan = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newPlanCode.trim().toUpperCase().replace(/\s+/g, '_');
    const name = newPlanName.trim();
    if (!code || !name) return;
    if (mealPlans.some(p => p.code === code)) return;
    setDraftPlans([...mealPlans, { id: `mp-${Date.now()}`, code, name, description: '' }]);
    setNewPlanCode('');
    setNewPlanName('');
    setShowAddPlan(false);
    setFeedback(null);
  };

  const handleAddRule = () => {
    const defaultPlan =
      filterPlanCode !== 'ALL'
        ? filterPlanCode
        : mealPlans.find(p => p.code !== 'EP')?.code || mealPlans[0]?.code || '';
    const defaultType = mealTypes[0]?.code || '';
    if (!defaultPlan || !defaultType) {
      setFeedback({
        type: 'error',
        text: 'Please define at least one Meal Plan and one Meal Type first.',
      });
      return;
    }
    setDraftRules([
      ...rules,
      {
        id: `r-${Date.now()}`,
        mealPlanCode: defaultPlan,
        mealTypeCode: defaultType,
        validFrom: '2026-01-01',
        validTo: '2027-12-31',
        chargeCategory: 'FOOD_BEVERAGE',
        adultRate: 0,
        youthRate: 0,
        childRate: 0,
        postNextDay: defaultType === 'BFST',
        perRoom: false,
        isPercentage: false,
        postOnce: false,
        currency: 'INR',
      },
    ]);
    setFeedback(null);
  };

  const updateRule = <K extends keyof MealPlanRuleRow>(
    id: string,
    key: K,
    value: MealPlanRuleRow[K]
  ) => {
    setDraftRules(rules.map(r => (r.id === id ? { ...r, [key]: value } : r)));
    setFeedback(null);
  };

  const removeRule = (id: string) => {
    setDraftRules(rules.filter(r => r.id !== id));
    setFeedback(null);
  };

  const handleLoadPresets = () => {
    setDraftTypes(DEFAULT_MEAL_TYPES);
    setDraftPlans(DEFAULT_MEAL_PLANS);
    setDraftRules(DEFAULT_RULES);
    setFilterPlanCode('ALL');
    setFeedback({
      type: 'success',
      text: 'Loaded standard hotel presets. Click Save Meal Plans to persist them.',
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    setFeedback(null);
    try {
      await syncMealPlansApi({
        mealTypes: mealTypes.map(t => ({
          code: t.code,
          name: t.name,
          defaultChargeCategory: t.defaultChargeCategory,
        })),
        mealPlans: mealPlans.map(p => ({
          code: p.code,
          name: p.name,
          description: p.description || null,
        })),
        rules: rules.map(r => ({
          mealPlanCode: r.mealPlanCode,
          mealTypeCode: r.mealTypeCode,
          validFrom: r.validFrom || null,
          validTo: r.validTo || null,
          chargeCategory: r.chargeCategory,
          adultRate: r.adultRate,
          youthRate: r.youthRate,
          childRate: r.childRate,
          postNextDay: r.postNextDay,
          perRoom: r.perRoom,
          isPercentage: r.isPercentage,
          postOnce: r.postOnce,
          currency: r.currency,
        })),
      });
      setDraftTypes(null);
      setDraftPlans(null);
      setDraftRules(null);
      await refreshMealPlans();
      setFeedback({ type: 'success', text: 'Meal plans & pricing rules saved.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save meal plans.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const visibleRules =
    filterPlanCode === 'ALL'
      ? rules
      : rules.filter(r => r.mealPlanCode === filterPlanCode);

  if (isLoading && serverPlans.length === 0 && !draftPlans) {
    return (
      <div className="h-64 rounded-2xl bg-[var(--card)] border border-[var(--border)] animate-pulse" />
    );
  }

  return (
    <div className="space-y-5 text-left">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[var(--foreground)] flex items-center gap-2">
            <UtensilsCrossed className="w-4 h-4 text-[var(--primary)]" />
            <span>Meal Plans &amp; Pricing</span>
          </h3>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            Define meal types, room-and-meal packages, per-guest or per-room rates, and folio posting rules.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSaving}
            onClick={handleLoadPresets}
            className="h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Load Presets</span>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isSaving}
            onClick={() => void handleSave()}
            className="h-8 px-3.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Save Meal Plans'}</span>
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={cn(
            'p-3 rounded-xl border text-xs font-semibold flex items-center gap-2',
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
          )}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Top 2-Column Master Definitions: Meal Types + Meal Plans */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Define Meal Types */}
        <div className="p-4 rounded-2xl bg-[var(--muted)]/25 border border-[var(--border)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[var(--foreground)]">Meal Types</div>
              <div className="text-[11px] text-[var(--muted-foreground)]">
                Individual meal sessions (Breakfast, Lunch, Dinner, etc.)
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAddType(v => !v)}
              className="h-7 px-2.5 rounded-lg text-[11px] font-semibold gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Define Meal Type</span>
            </Button>
          </div>

          {showAddType && (
            <form
              onSubmit={handleAddMealType}
              className="p-2.5 rounded-xl bg-[var(--background)] border border-[var(--border)] flex flex-wrap items-center gap-2"
            >
              <Input
                value={newTypeCode}
                onChange={e => setNewTypeCode(e.target.value)}
                placeholder="Code (e.g. HI_TEA)"
                className="h-7 w-28 text-xs font-mono rounded-lg bg-[var(--card)]"
              />
              <Input
                value={newTypeName}
                onChange={e => setNewTypeName(e.target.value)}
                placeholder="Name (e.g. Evening High Tea)"
                className="h-7 flex-1 min-w-[140px] text-xs rounded-lg bg-[var(--card)]"
              />
              <Button type="submit" size="sm" className="h-7 px-2.5 text-[11px] rounded-lg cursor-pointer">
                Add
              </Button>
            </form>
          )}

          <div className="flex flex-wrap gap-1.5">
            {mealTypes.length === 0 ? (
              <span className="text-xs text-[var(--muted-foreground)]">
                No meal types yet. Click <strong>Define Meal Type</strong> or <strong>Load Presets</strong>.
              </span>
            ) : (
              mealTypes.map(mt => (
                <span
                  key={mt.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--background)] border border-[var(--border)] text-xs"
                >
                  <span className="font-mono font-bold text-[10px] text-[var(--primary)]">
                    {mt.code}
                  </span>
                  <span className="font-medium text-[var(--foreground)]">{mt.name}</span>
                  <button
                    type="button"
                    onClick={() => setDraftTypes(mealTypes.filter(x => x.id !== mt.id))}
                    className="text-[var(--muted-foreground)] hover:text-rose-500 cursor-pointer"
                    title="Remove meal type"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        </div>

        {/* Define Meal Plans */}
        <div className="p-4 rounded-2xl bg-[var(--muted)]/25 border border-[var(--border)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[var(--foreground)]">Meal Plans</div>
              <div className="text-[11px] text-[var(--muted-foreground)]">
                Packages selectable during reservation &amp; walk-in booking
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAddPlan(v => !v)}
              className="h-7 px-2.5 rounded-lg text-[11px] font-semibold gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Define Meal Plan</span>
            </Button>
          </div>

          {showAddPlan && (
            <form
              onSubmit={handleAddMealPlan}
              className="p-2.5 rounded-xl bg-[var(--background)] border border-[var(--border)] flex flex-wrap items-center gap-2"
            >
              <Input
                value={newPlanCode}
                onChange={e => setNewPlanCode(e.target.value)}
                placeholder="Code (e.g. JP)"
                className="h-7 w-24 text-xs font-mono rounded-lg bg-[var(--card)]"
              />
              <Input
                value={newPlanName}
                onChange={e => setNewPlanName(e.target.value)}
                placeholder="Plan Name (e.g. Jungle Plan)"
                className="h-7 flex-1 min-w-[150px] text-xs rounded-lg bg-[var(--card)]"
              />
              <Button type="submit" size="sm" className="h-7 px-2.5 text-[11px] rounded-lg cursor-pointer">
                Add
              </Button>
            </form>
          )}

          <div className="flex flex-wrap gap-1.5">
            {mealPlans.length === 0 ? (
              <span className="text-xs text-[var(--muted-foreground)]">
                No meal plans yet. Click <strong>Define Meal Plan</strong> or <strong>Load Presets</strong>.
              </span>
            ) : (
              mealPlans.map(mp => (
                <span
                  key={mp.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--background)] border border-[var(--border)] text-xs"
                >
                  <span className="font-mono font-bold text-[10px] text-[var(--primary)]">
                    {mp.code}
                  </span>
                  <span className="font-medium text-[var(--foreground)]">{mp.name}</span>
                  <button
                    type="button"
                    onClick={() => setDraftPlans(mealPlans.filter(x => x.id !== mp.id))}
                    className="text-[var(--muted-foreground)] hover:text-rose-500 cursor-pointer"
                    title="Remove meal plan"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Pricing & Posting Rules Table */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
        <div className="px-4 py-2.5 bg-[var(--muted)]/40 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-[var(--foreground)]">
              Meal Plan Pricing &amp; Posting Rules
            </span>
            <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--background)] border border-[var(--border)]">
              <button
                type="button"
                onClick={() => setFilterPlanCode('ALL')}
                className={cn(
                  'px-2 py-0.5 rounded-lg text-[11px] font-semibold cursor-pointer',
                  filterPlanCode === 'ALL'
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                )}
              >
                All ({rules.length})
              </button>
              {mealPlans
                .filter(mp => mp.code !== 'EP')
                .map(mp => (
                  <button
                    key={mp.id}
                    type="button"
                    onClick={() => setFilterPlanCode(mp.code)}
                    className={cn(
                      'px-2 py-0.5 rounded-lg text-[11px] font-semibold cursor-pointer',
                      filterPlanCode === mp.code
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                        : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                    )}
                  >
                    {mp.code}
                  </button>
                ))}
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddRule}
            className="h-7 px-2.5 rounded-lg text-[11px] font-semibold gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Add New Rule</span>
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[var(--muted)]/20 border-b border-[var(--border)] text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">
              <tr>
                <th className="py-2.5 px-2.5 text-left">Meal Plan</th>
                <th className="py-2.5 px-2.5 text-left">Meal Type</th>
                <th className="py-2.5 px-2.5 text-left">Date From</th>
                <th className="py-2.5 px-2.5 text-left">Date To</th>
                <th className="py-2.5 px-2.5 text-left">Charge Type</th>
                <th className="py-2.5 px-2 text-right">Adult</th>
                <th className="py-2.5 px-2 text-right">Youth</th>
                <th className="py-2.5 px-2 text-right">Child</th>
                <th className="py-2.5 px-2 text-center" title="Post for next day">
                  Next Day
                </th>
                <th className="py-2.5 px-2 text-center" title="Charge once per room instead of per person">
                  Per Room
                </th>
                <th className="py-2.5 px-2 text-center" title="Rate is a % of room tariff">
                  Is %
                </th>
                <th className="py-2.5 px-2 text-center" title="Post once per stay instead of daily">
                  Post Once
                </th>
                <th className="py-2.5 px-2 text-left">Currency</th>
                <th className="py-2.5 px-2.5 text-right">Del</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {visibleRules.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-8 text-center text-[var(--muted-foreground)]">
                    No pricing rules configured for this meal plan yet. Click <strong>Add New Rule</strong> to add one.
                  </td>
                </tr>
              ) : (
                visibleRules.map(row => (
                  <tr key={row.id} className="hover:bg-[var(--muted)]/15">
                    <td className="py-2 px-2.5 min-w-[175px]">
                      <Select
                        value={row.mealPlanCode}
                        onValueChange={val => updateRule(row.id, 'mealPlanCode', val)}
                      >
                        <SelectTrigger className="h-7 text-[11px] rounded-lg bg-[var(--background)]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {mealPlans.map(mp => (
                            <SelectItem key={mp.id} value={mp.code}>
                              {mp.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>

                    <td className="py-2 px-2.5 min-w-[100px]">
                      <Select
                        value={row.mealTypeCode}
                        onValueChange={val => updateRule(row.id, 'mealTypeCode', val)}
                      >
                        <SelectTrigger className="h-7 text-[11px] font-mono rounded-lg bg-[var(--background)]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {mealTypes.map(mt => (
                            <SelectItem key={mt.id} value={mt.code}>
                              {mt.code} · {mt.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>

                    <td className="py-2 px-2">
                      <Input
                        type="date"
                        value={row.validFrom}
                        onChange={e => updateRule(row.id, 'validFrom', e.target.value)}
                        className="h-7 w-[124px] text-[11px] rounded-lg bg-[var(--background)] tabular-nums"
                      />
                    </td>

                    <td className="py-2 px-2">
                      <Input
                        type="date"
                        value={row.validTo}
                        onChange={e => updateRule(row.id, 'validTo', e.target.value)}
                        className="h-7 w-[124px] text-[11px] rounded-lg bg-[var(--background)] tabular-nums"
                      />
                    </td>

                    <td className="py-2 px-2 min-w-[130px]">
                      <Select
                        value={row.chargeCategory}
                        onValueChange={val => updateRule(row.id, 'chargeCategory', val)}
                      >
                        <SelectTrigger className="h-7 text-[11px] rounded-lg bg-[var(--background)]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="FOOD_BEVERAGE">Food &amp; Beverage</SelectItem>
                          <SelectItem value="ROOM_CHARGE">Room Tariff</SelectItem>
                          <SelectItem value="MISC">Miscellaneous</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>

                    <td className="py-2 px-1.5">
                      <Input
                        type="number"
                        min={0}
                        value={row.adultRate}
                        onChange={e => updateRule(row.id, 'adultRate', Number(e.target.value) || 0)}
                        className="h-7 w-16 text-right text-[11px] font-bold rounded-lg bg-[var(--background)] tabular-nums"
                      />
                    </td>

                    <td className="py-2 px-1.5">
                      <Input
                        type="number"
                        min={0}
                        value={row.youthRate}
                        onChange={e => updateRule(row.id, 'youthRate', Number(e.target.value) || 0)}
                        className="h-7 w-14 text-right text-[11px] rounded-lg bg-[var(--background)] tabular-nums"
                      />
                    </td>

                    <td className="py-2 px-1.5">
                      <Input
                        type="number"
                        min={0}
                        value={row.childRate}
                        onChange={e => updateRule(row.id, 'childRate', Number(e.target.value) || 0)}
                        className="h-7 w-14 text-right text-[11px] rounded-lg bg-[var(--background)] tabular-nums"
                      />
                    </td>

                    <td className="py-2 px-2 text-center">
                      <ToggleCell
                        checked={row.postNextDay}
                        onChange={v => updateRule(row.id, 'postNextDay', v)}
                        label="Post for next day"
                      />
                    </td>

                    <td className="py-2 px-2 text-center">
                      <ToggleCell
                        checked={row.perRoom}
                        onChange={v => updateRule(row.id, 'perRoom', v)}
                        label="Per room"
                      />
                    </td>

                    <td className="py-2 px-2 text-center">
                      <ToggleCell
                        checked={row.isPercentage}
                        onChange={v => updateRule(row.id, 'isPercentage', v)}
                        label="Is percentage"
                      />
                    </td>

                    <td className="py-2 px-2 text-center">
                      <ToggleCell
                        checked={row.postOnce}
                        onChange={v => updateRule(row.id, 'postOnce', v)}
                        label="Post once"
                      />
                    </td>

                    <td className="py-2 px-2">
                      <Select
                        value={row.currency}
                        onValueChange={val => updateRule(row.id, 'currency', val)}
                      >
                        <SelectTrigger className="h-7 w-[72px] text-[11px] font-mono rounded-lg bg-[var(--background)]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="INR">INR</SelectItem>
                          <SelectItem value="USD">USD</SelectItem>
                          <SelectItem value="EUR">EUR</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>

                    <td className="py-2 px-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => removeRule(row.id)}
                        className="p-1 rounded-lg text-[var(--muted-foreground)] hover:text-rose-500 cursor-pointer"
                        title="Delete rule"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
