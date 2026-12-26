import React, { useState } from 'react';
import {
  Percent,
  Save,
  RotateCcw,
  Plus,
  Trash2,
  Check,
  CheckCircle2,
  AlertCircle,
  Building2,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import {
  resetGovtTaxDefaultsApi,
  updateTaxConfigApi,
  useTaxRules,
  type OutletTaxRule,
  type OutletTaxSettings,
} from '../../hooks/useTaxRules';
import { useUser } from '../../hooks/useUser';

const SERVICE_CATEGORY_LABELS: Record<string, string> = {
  ROOM_CHARGE: 'Room Accommodation',
  FOOD_BEVERAGE: 'Food & Beverage',
  LAUNDRY: 'Laundry & Dry Cleaning',
  SPA: 'Spa & Wellness',
  MINIBAR: 'Minibar & Beverages',
  MISC: 'Miscellaneous Services',
};

export const TaxRulesTab: React.FC = () => {
  const { user } = useUser();
  const activeOutletId = user?.active_outlet_id ?? null;
  const { taxSettings, taxRules, isLoading, refreshTaxRules } = useTaxRules();

  const [draftSettings, setDraftSettings] = useState<OutletTaxSettings | null>(null);
  const [draftRules, setDraftRules] = useState<OutletTaxRule[] | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [prevOutletId, setPrevOutletId] = useState(activeOutletId);
  if (activeOutletId !== prevOutletId) {
    setPrevOutletId(activeOutletId);
    setDraftSettings(null);
    setDraftRules(null);
    setFeedback(null);
  }

  const settings: OutletTaxSettings = draftSettings ??
    taxSettings ?? {
      gstin: '',
      legalName: '',
      stateName: '',
      isSpecifiedPremises: false,
      showCgstSgstSplit: true,
      isTaxInclusive: false,
    };

  const rules: OutletTaxRule[] = draftRules ?? taxRules;
  const roomSlabs = rules.filter(r => r.chargeCategory === 'ROOM_CHARGE');
  const serviceRules = rules.filter(r => r.chargeCategory !== 'ROOM_CHARGE');

  const updateSettingsField = <K extends keyof OutletTaxSettings>(
    key: K,
    val: OutletTaxSettings[K]
  ) => {
    const nextSettings = { ...settings, [key]: val };
    setDraftSettings(nextSettings);
    if (key === 'isSpecifiedPremises') {
      const nextFoodRate = val ? 18 : 5;
      setDraftRules(
        rules.map(r =>
          r.chargeCategory === 'FOOD_BEVERAGE' ? { ...r, gstRate: nextFoodRate } : r
        )
      );
    }
    setFeedback(null);
  };

  const updateRule = (idxInAll: number, patch: Partial<OutletTaxRule>) => {
    const next = rules.map((r, i) => (i === idxInAll ? { ...r, ...patch } : r));
    setDraftRules(next);
    setFeedback(null);
  };

  const addRoomSlab = () => {
    const lastRoom = roomSlabs[roomSlabs.length - 1];
    const nextMin = lastRoom?.maxAmount != null ? Number((lastRoom.maxAmount + 0.01).toFixed(2)) : 0;
    const newRule: OutletTaxRule = {
      id: -Date.now(),
      chargeCategory: 'ROOM_CHARGE',
      minAmount: nextMin,
      maxAmount: null,
      gstRate: 18,
      sacCode: '996311',
      description: 'Custom room tariff slab',
      isActive: true,
    };
    setDraftRules([...rules, newRule]);
    setFeedback(null);
  };

  const removeRule = (idxInAll: number) => {
    setDraftRules(rules.filter((_, i) => i !== idxInAll));
    setFeedback(null);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setFeedback(null);
    try {
      await updateTaxConfigApi({
        gstin: settings.gstin,
        legalName: settings.legalName,
        stateName: settings.stateName,
        isSpecifiedPremises: settings.isSpecifiedPremises,
        showCgstSgstSplit: settings.showCgstSgstSplit,
        isTaxInclusive: settings.isTaxInclusive,
        rules: rules.map(r => ({
          chargeCategory: r.chargeCategory,
          minAmount: r.minAmount ?? null,
          maxAmount: r.maxAmount ?? null,
          gstRate: r.gstRate,
          sacCode: r.sacCode ?? null,
          description: r.description ?? null,
          isActive: r.isActive,
        })),
      });
      setDraftSettings(null);
      setDraftRules(null);
      await refreshTaxRules();
      setFeedback({ type: 'success', text: 'Outlet GST & tax rules saved.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save tax rules.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setIsSaving(true);
    setFeedback(null);
    try {
      await resetGovtTaxDefaultsApi();
      setDraftSettings(null);
      setDraftRules(null);
      await refreshTaxRules();
      setFeedback({ type: 'success', text: 'Reset to Indian Government standard GST slabs.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to reset tax rules.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading && rules.length === 0) {
    return (
      <div className="h-64 rounded-2xl bg-[var(--card)] border border-[var(--border)] animate-pulse" />
    );
  }

  return (
    <div className="space-y-5 text-left">
      {/* Header Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[var(--foreground)] flex items-center gap-2">
            <Percent className="w-4 h-4 text-[var(--primary)]" />
            <span>Outlet GST &amp; Tax Rules</span>
          </h3>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            Pre-loaded with Indian Government GST slabs. Applies to all new bookings and folio charges for this outlet.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSaving}
            onClick={() => void handleResetDefaults()}
            className="h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Govt Defaults</span>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isSaving}
            onClick={() => void handleSave()}
            className="h-8 px-3.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Save GST Rules'}</span>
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

      {/* Property Tax Compliance Toggles (GSTIN / Legal Name / State live on Property Identity & Tax tab) */}
      <div className="p-4 rounded-2xl bg-[var(--muted)]/25 border border-[var(--border)] space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--foreground)]">
            <Building2 className="w-4 h-4 text-[var(--primary)]" />
            <span>Outlet GST Compliance &amp; Pricing Mode</span>
          </div>
          <span className="text-[11px] text-[var(--muted-foreground)]">
            Manage GSTIN, Legal Name &amp; State under <strong>Property Identity &amp; Tax</strong>.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <button
            type="button"
            onClick={() => updateSettingsField('isSpecifiedPremises', !settings.isSpecifiedPremises)}
            className={cn(
              'p-3 rounded-xl border text-left flex items-start gap-2.5 transition-colors cursor-pointer',
              settings.isSpecifiedPremises
                ? 'bg-[var(--primary)]/10 border-[var(--primary)]/40'
                : 'bg-[var(--background)] border-[var(--border)] hover:bg-[var(--muted)]/40'
            )}
          >
            <span
              className={cn(
                'w-4 h-4 mt-0.5 rounded-md border flex items-center justify-center shrink-0',
                settings.isSpecifiedPremises
                  ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'border-[var(--border)] bg-[var(--card)]'
              )}
            >
              {settings.isSpecifiedPremises && <Check className="w-3 h-3" />}
            </span>
            <div>
              <div className="text-xs font-bold text-[var(--foreground)]">
                Specified Premises (Any room &gt; ₹7,500/night)
              </div>
              <div className="text-[11px] text-[var(--muted-foreground)]">
                Automatically switches in-house Food &amp; Beverage GST from 5% to 18%.
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => updateSettingsField('showCgstSgstSplit', !settings.showCgstSgstSplit)}
            className={cn(
              'p-3 rounded-xl border text-left flex items-start gap-2.5 transition-colors cursor-pointer',
              settings.showCgstSgstSplit
                ? 'bg-[var(--primary)]/10 border-[var(--primary)]/40'
                : 'bg-[var(--background)] border-[var(--border)] hover:bg-[var(--muted)]/40'
            )}
          >
            <span
              className={cn(
                'w-4 h-4 mt-0.5 rounded-md border flex items-center justify-center shrink-0',
                settings.showCgstSgstSplit
                  ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'border-[var(--border)] bg-[var(--card)]'
              )}
            >
              {settings.showCgstSgstSplit && <Check className="w-3 h-3" />}
            </span>
            <div>
              <div className="text-xs font-bold text-[var(--foreground)]">
                Show CGST + SGST Split on Invoices
              </div>
              <div className="text-[11px] text-[var(--muted-foreground)]">
                Displays 5% as 2.5% CGST + 2.5% SGST (and 18% as 9% + 9%).
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => updateSettingsField('isTaxInclusive', !settings.isTaxInclusive)}
            className={cn(
              'p-3 rounded-xl border text-left flex items-start gap-2.5 transition-colors cursor-pointer',
              settings.isTaxInclusive
                ? 'bg-[var(--primary)]/10 border-[var(--primary)]/40'
                : 'bg-[var(--background)] border-[var(--border)] hover:bg-[var(--muted)]/40'
            )}
          >
            <span
              className={cn(
                'w-4 h-4 mt-0.5 rounded-md border flex items-center justify-center shrink-0',
                settings.isTaxInclusive
                  ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)]'
                  : 'border-[var(--border)] bg-[var(--card)]'
              )}
            >
              {settings.isTaxInclusive && <Check className="w-3 h-3" />}
            </span>
            <div>
              <div className="text-xs font-bold text-[var(--foreground)]">
                Tax-Inclusive Pricing
              </div>
              <div className="text-[11px] text-[var(--muted-foreground)]">
                Treat room &amp; folio prices as already including GST (no extra tax added on top).
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Room Tariff Slabs */}
      <div className="rounded-2xl border border-[var(--border)] overflow-hidden">
        <div className="px-4 py-2.5 bg-[var(--muted)]/40 border-b border-[var(--border)] flex items-center justify-between">
          <span className="text-xs font-bold text-[var(--foreground)]">
            Room Tariff GST Slabs (Per Night)
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addRoomSlab}
            className="h-7 px-2.5 rounded-lg text-[11px] font-semibold gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Add Slab</span>
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[var(--muted)]/20 border-b border-[var(--border)] text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">
              <tr>
                <th className="py-2 px-3 text-left">Min Rate (₹)</th>
                <th className="py-2 px-3 text-left">Max Rate (₹)</th>
                <th className="py-2 px-3 text-left">GST (%)</th>
                <th className="py-2 px-3 text-left">SAC Code</th>
                <th className="py-2 px-3 text-left">Description</th>
                <th className="py-2 px-3 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {rules.map((rule, idx) => {
                if (rule.chargeCategory !== 'ROOM_CHARGE') return null;
                return (
                  <tr key={`${rule.id}-${idx}`}>
                    <td className="py-2 px-3">
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        value={rule.minAmount != null ? Number(rule.minAmount.toFixed(2)) : ''}
                        onChange={e =>
                          updateRule(idx, {
                            minAmount: e.target.value === '' ? null : Number(Number(e.target.value).toFixed(2)),
                          })
                        }
                        className="h-7 w-24 text-xs rounded-lg bg-[var(--background)] tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder="No limit"
                        value={rule.maxAmount != null ? Number(rule.maxAmount.toFixed(2)) : ''}
                        onChange={e =>
                          updateRule(idx, {
                            maxAmount: e.target.value === '' ? null : Number(Number(e.target.value).toFixed(2)),
                          })
                        }
                        className="h-7 w-24 text-xs rounded-lg bg-[var(--background)] tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <Input
                        type="number"
                        min={0}
                        max={50}
                        step="0.5"
                        value={Number(rule.gstRate.toFixed(2))}
                        onChange={e => updateRule(idx, { gstRate: Number(Number(e.target.value).toFixed(2)) || 0 })}
                        className="h-7 w-20 text-xs font-bold rounded-lg bg-[var(--background)] tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <Input
                        value={rule.sacCode || ''}
                        onChange={e => updateRule(idx, { sacCode: e.target.value })}
                        className="h-7 w-24 text-xs font-mono rounded-lg bg-[var(--background)]"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <Input
                        value={rule.description || ''}
                        onChange={e => updateRule(idx, { description: e.target.value })}
                        className="h-7 text-xs rounded-lg bg-[var(--background)]"
                      />
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        disabled={roomSlabs.length <= 1}
                        onClick={() => removeRule(idx)}
                        className="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:text-rose-500 disabled:opacity-30 cursor-pointer"
                        title="Remove slab"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Service / Folio Category Rates */}
      <div className="rounded-2xl border border-[var(--border)] overflow-hidden">
        <div className="px-4 py-2.5 bg-[var(--muted)]/40 border-b border-[var(--border)]">
          <span className="text-xs font-bold text-[var(--foreground)]">
            Folio &amp; Service Category GST Rates
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[var(--muted)]/20 border-b border-[var(--border)] text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">
              <tr>
                <th className="py-2 px-3 text-left">Service Category</th>
                <th className="py-2 px-3 text-left">GST (%)</th>
                <th className="py-2 px-3 text-left">SAC Code</th>
                <th className="py-2 px-3 text-left">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {rules.map((rule, idx) => {
                if (rule.chargeCategory === 'ROOM_CHARGE') return null;
                return (
                  <tr key={`${rule.chargeCategory}-${idx}`}>
                    <td className="py-2 px-3 font-semibold text-[var(--foreground)]">
                      {SERVICE_CATEGORY_LABELS[rule.chargeCategory] || rule.chargeCategory}
                    </td>
                    <td className="py-2 px-3">
                      <Input
                        type="number"
                        min={0}
                        max={50}
                        step="0.5"
                        value={rule.gstRate}
                        onChange={e => updateRule(idx, { gstRate: Number(e.target.value) || 0 })}
                        className="h-7 w-20 text-xs font-bold rounded-lg bg-[var(--background)] tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <Input
                        value={rule.sacCode || ''}
                        onChange={e => updateRule(idx, { sacCode: e.target.value })}
                        className="h-7 w-24 text-xs font-mono rounded-lg bg-[var(--background)]"
                      />
                    </td>
                    <td className="py-2 px-3 text-[var(--muted-foreground)]">
                      {rule.description || (serviceRules.length > 0 ? '—' : '')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
