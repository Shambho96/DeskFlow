import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  GripVertical,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/Dialog';
import { useLoyaltySettings } from '../../hooks/useLoyaltySettings';
import type { LoyaltyTierInput } from '../../types/crm';
import { cn, formatCurrency } from '../../lib/utils';

const BADGE_COLOR_OPTIONS = [
  { value: 'slate', label: 'Slate / Bronze', bg: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300' },
  { value: 'blue', label: 'Blue / Silver', bg: 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border-blue-300' },
  { value: 'amber', label: 'Amber / Gold', bg: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 border-amber-300' },
  { value: 'primary', label: 'Violet / Platinum', bg: 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 border-purple-300' },
  { value: 'emerald', label: 'Emerald / Diamond', bg: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border-emerald-300' },
];

interface DraftNewTier {
  name: string;
  minSpend: string;
  minStays: string;
  discountPercent: string;
  badgeColor: string;
  perksText: string;
  position: string;
}

const serializeFormTiers = (list: LoyaltyTierInput[]): string =>
  JSON.stringify(
    list.map((t, idx) => ({
      tierCode: t.tierCode,
      name: t.name.trim(),
      minSpend: Number(t.minSpend) || 0,
      minStays: Number(t.minStays) || 0,
      discountPercent: Number(t.discountPercent) || 0,
      badgeColor: t.badgeColor || 'primary',
      perks: (t.perks || []).map(p => p.trim()).filter(Boolean),
      displayOrder: idx + 1,
      isActive: t.isActive !== false,
    }))
  );

export const LoyaltyTiersTab: React.FC = () => {
  const { tiers, isLoading, isSaving, error, saveTiers } = useLoyaltySettings();

  const mapTiersToForm = (src: typeof tiers): LoyaltyTierInput[] =>
    [...src]
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
      .map((t, idx) => ({
        tierCode: t.tierCode,
        name: t.name,
        minSpend: t.minSpend,
        minStays: t.minStays,
        discountPercent: t.discountPercent,
        badgeColor: t.badgeColor,
        perks: t.perks || [],
        displayOrder: idx + 1,
        isActive: t.isActive,
      }));

  const baselineTiers = useMemo(() => (tiers.length > 0 ? mapTiersToForm(tiers) : []), [tiers]);
  const baselineSignature = useMemo(() => serializeFormTiers(baselineTiers), [baselineTiers]);

  const [formTiers, setFormTiers] = useState<LoyaltyTierInput[]>(() => baselineTiers);
  const [prevBaselineSignature, setPrevBaselineSignature] = useState(baselineSignature);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Drag-and-drop reorder state
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Add New Tier Modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addModalError, setAddModalError] = useState<string | null>(null);
  const [draftTier, setDraftTier] = useState<DraftNewTier>({
    name: '',
    minSpend: '50000',
    minStays: '5',
    discountPercent: '10',
    badgeColor: 'primary',
    perksText: 'Priority Check-in, Complimentary Welcome Drink',
    position: '1',
  });

  // Delete Confirmation Modal state
  const [pendingDeleteIdx, setPendingDeleteIdx] = useState<number | null>(null);

  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  if (baselineSignature !== prevBaselineSignature) {
    setPrevBaselineSignature(baselineSignature);
    setFormTiers(baselineTiers);
  }

  const hasUnsavedChanges = useMemo(
    () => serializeFormTiers(formTiers) !== baselineSignature,
    [formTiers, baselineSignature]
  );

  const showSuccess = (msg: string) => {
    if (successTimerRef.current) clearTimeout(successTimerRef.current);
    setSuccessMsg(msg);
    successTimerRef.current = setTimeout(() => setSuccessMsg(null), 5000);
  };

  const handleFieldChange = (index: number, field: keyof LoyaltyTierInput, val: string | number | boolean | string[]) => {
    setFormTiers(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: val };
      return updated;
    });
    setSuccessMsg(null);
    setValidationError(null);
  };

  const handlePerksChange = (index: number, perksString: string) => {
    const perksList = perksString
      .split(',')
      .map(p => p.trim())
      .filter(Boolean);
    handleFieldChange(index, 'perks', perksList);
  };

  // Drag-and-drop handlers to move any tier to any position
  const handleDragStart = (e: React.DragEvent, idx: number) => {
    setDragIndex(idx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
  };

  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== idx) {
      setDragOverIndex(idx);
    }
  };

  const handleDrop = (e: React.DragEvent, targetIdx: number) => {
    e.preventDefault();
    const rawFrom = dragIndex !== null ? dragIndex : Number(e.dataTransfer.getData('text/plain'));
    setDragIndex(null);
    setDragOverIndex(null);
    if (Number.isNaN(rawFrom) || rawFrom === targetIdx || rawFrom < 0 || rawFrom >= formTiers.length) {
      return;
    }
    setFormTiers(prev => {
      const reordered = [...prev];
      const [moved] = reordered.splice(rawFrom, 1);
      reordered.splice(targetIdx, 0, moved);
      return reordered.map((t, i) => ({ ...t, displayOrder: i + 1 }));
    });
    setSuccessMsg(null);
  };

  const handleDragEnd = () => {
    setDragIndex(null);
    setDragOverIndex(null);
  };

  // Open Add New Tier Modal
  const openAddTierModal = () => {
    const nextPos = formTiers.length + 1;
    setAddModalError(null);
    setDraftTier({
      name: '',
      minSpend: String(50000 + nextPos * 25000),
      minStays: String(nextPos * 3),
      discountPercent: '10',
      badgeColor: 'primary',
      perksText: 'Priority Check-in, Complimentary Welcome Drink',
      position: String(nextPos),
    });
    setIsAddModalOpen(true);
  };

  // Save New Tier from Modal -> inserts at chosen position and saves to DB
  const handleSaveNewTier = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddModalError(null);

    const cleanName = draftTier.name.trim();
    if (!cleanName) {
      setAddModalError('Tier Display Name is required.');
      return;
    }
    const parsedSpend = Number(draftTier.minSpend);
    if (Number.isNaN(parsedSpend) || parsedSpend < 0) {
      setAddModalError('Minimum spend must be 0 or greater.');
      return;
    }
    const parsedStays = Math.max(0, parseInt(draftTier.minStays, 10) || 0);
    const parsedDiscount = Number(draftTier.discountPercent);
    if (Number.isNaN(parsedDiscount) || parsedDiscount < 0 || parsedDiscount > 100) {
      setAddModalError('Discount % must be between 0 and 100.');
      return;
    }

    const existingCodes = new Set(formTiers.map(t => t.tierCode.toUpperCase()));
    const baseCode =
      cleanName
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 20) || `TIER_${formTiers.length + 1}`;
    let uniqueCode = baseCode;
    let suffix = 2;
    while (existingCodes.has(uniqueCode)) {
      uniqueCode = `${baseCode}_${suffix++}`;
    }

    const perksList = draftTier.perksText
      .split(',')
      .map(p => p.trim())
      .filter(Boolean);

    const newTier: LoyaltyTierInput = {
      tierCode: uniqueCode,
      name: cleanName,
      minSpend: parsedSpend,
      minStays: parsedStays,
      discountPercent: parsedDiscount,
      badgeColor: draftTier.badgeColor || 'primary',
      perks: perksList,
      displayOrder: formTiers.length + 1,
      isActive: true,
    };

    const requestedPos = parseInt(draftTier.position, 10);
    const insertIdx = Number.isNaN(requestedPos)
      ? formTiers.length
      : Math.max(0, Math.min(formTiers.length, requestedPos - 1));

    const nextList = [...formTiers];
    nextList.splice(insertIdx, 0, newTier);
    const ordered = nextList.map((t, i) => ({ ...t, displayOrder: i + 1 }));

    try {
      await saveTiers(ordered);
      setIsAddModalOpen(false);
      showSuccess(`Added "${cleanName}" at position #${insertIdx + 1} and saved.`);
    } catch (err: any) {
      setAddModalError(err?.message || 'Failed to save new loyalty tier.');
    }
  };

  // Confirm Delete Tier from Dialog
  const handleConfirmDeleteTier = async () => {
    if (pendingDeleteIdx === null) return;
    if (formTiers.length <= 1) {
      setValidationError('You must keep at least one loyalty tier configured.');
      setPendingDeleteIdx(null);
      return;
    }
    const targetName = formTiers[pendingDeleteIdx]?.name || 'Tier';
    const remaining = formTiers
      .filter((_, i) => i !== pendingDeleteIdx)
      .map((t, i) => ({ ...t, displayOrder: i + 1 }));
    try {
      await saveTiers(remaining);
      setPendingDeleteIdx(null);
      showSuccess(`Deleted "${targetName}" and updated loyalty tiers.`);
    } catch {
      setPendingDeleteIdx(null);
    }
  };

  // Save inline edits / drag reorder
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setSuccessMsg(null);

    for (const t of formTiers) {
      if (!t.name.trim()) {
        setValidationError('All tiers must have a name.');
        return;
      }
      if (Number(t.minSpend) < 0) {
        setValidationError(`Minimum spend for ${t.name} cannot be negative.`);
        return;
      }
    }

    const ordered = formTiers.map((t, i) => ({
      ...t,
      name: t.name.trim(),
      displayOrder: i + 1,
    }));

    try {
      await saveTiers(ordered);
      showSuccess('VIP Loyalty Tiers saved! Guest CRM and front desk will now use these thresholds and order.');
    } catch {
      // handled by hook
    }
  };

  const pendingDeleteTier = pendingDeleteIdx !== null ? formTiers[pendingDeleteIdx] : null;

  if (isLoading && formTiers.length === 0) {
    return (
      <Card>
        <CardContent className="p-12 text-center text-sm text-[var(--muted-foreground)]">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-3 text-[var(--primary)]" />
          Loading loyalty tier configurations...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="p-5 border-b border-[var(--border)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Award className="w-5 h-5 text-[var(--primary)]" />
                Guest Loyalty Tiers &amp; Spend Thresholds
              </CardTitle>
              <p className="text-xs text-[var(--muted-foreground)] mt-1">
                Drag any tier to reorder its position. Edit fields below and click Save when changes are ready.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openAddTierModal}
              className="font-bold text-xs flex items-center gap-1.5 rounded-xl cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add New Tier
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-6">
          {successMsg && (
            <div className="mb-6 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {(error || validationError) && (
            <div className="mb-6 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-200 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error || validationError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4">
              {formTiers.map((tier, idx) => {
                const colorConfig = BADGE_COLOR_OPTIONS.find(c => c.value === tier.badgeColor) || BADGE_COLOR_OPTIONS[0];
                const isDragging = dragIndex === idx;
                const isDragOver = dragOverIndex === idx && dragIndex !== idx;

                return (
                  <div
                    key={`${tier.tierCode}-${idx}`}
                    draggable
                    onDragStart={e => handleDragStart(e, idx)}
                    onDragOver={e => handleDragOver(e, idx)}
                    onDrop={e => handleDrop(e, idx)}
                    onDragEnd={handleDragEnd}
                    className={cn(
                      'p-4 rounded-xl border bg-[var(--card)] transition-all space-y-3',
                      isDragging && 'opacity-50 scale-[0.99] border-dashed border-[var(--primary)]',
                      isDragOver
                        ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/20 bg-[var(--primary)]/[0.03]'
                        : 'border-[var(--border)] hover:border-[var(--primary)]/40'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="p-1 -ml-1 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] cursor-grab active:cursor-grabbing"
                          title="Drag to reorder tier position"
                        >
                          <GripVertical className="w-4 h-4" />
                        </span>
                        <span className="w-6 h-6 rounded-full bg-[var(--muted)] text-[var(--foreground)] font-bold text-xs flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${colorConfig.bg}`}>
                          {tier.name || 'Unnamed Tier'}
                        </span>
                        <span className="text-[11px] text-[var(--muted-foreground)]">
                          Min Spend: <strong className="text-[var(--foreground)]">{formatCurrency(Number(tier.minSpend) || 0)}</strong>
                        </span>
                      </div>

                      {formTiers.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setPendingDeleteIdx(idx)}
                          className="h-7 w-7 p-0 text-[var(--muted-foreground)] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          title="Delete Tier"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-[var(--muted-foreground)] mb-1">
                          Tier Display Name
                        </label>
                        <Input
                          value={tier.name}
                          onChange={e => handleFieldChange(idx, 'name', e.target.value)}
                          placeholder="e.g. Gold VIP"
                          className="h-8 text-xs font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-[var(--muted-foreground)] mb-1">
                          Min Lifetime Spend (₹)
                        </label>
                        <Input
                          type="number"
                          min="0"
                          step="1000"
                          value={tier.minSpend}
                          onChange={e => handleFieldChange(idx, 'minSpend', parseFloat(e.target.value) || 0)}
                          placeholder="e.g. 25000"
                          className="h-8 text-xs font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-[var(--muted-foreground)] mb-1">
                          Min Stays (Optional)
                        </label>
                        <Input
                          type="number"
                          min="0"
                          value={tier.minStays || 0}
                          onChange={e => handleFieldChange(idx, 'minStays', parseInt(e.target.value, 10) || 0)}
                          placeholder="e.g. 5"
                          className="h-8 text-xs font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-[var(--muted-foreground)] mb-1">
                          Badge Color Theme
                        </label>
                        <select
                          value={tier.badgeColor || 'primary'}
                          onChange={e => handleFieldChange(idx, 'badgeColor', e.target.value)}
                          className="w-full h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--background)] text-xs font-semibold text-[var(--foreground)] shadow-xs focus:outline-none focus:border-[var(--primary)] cursor-pointer"
                        >
                          {BADGE_COLOR_OPTIONS.map(c => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="text-xs">
                      <label className="block font-semibold text-[var(--muted-foreground)] mb-1">
                        Perks &amp; Privileges (Comma-separated)
                      </label>
                      <Input
                        value={(tier.perks || []).join(', ')}
                        onChange={e => handlePerksChange(idx, e.target.value)}
                        placeholder="e.g. 10% F&B Discount, Late Check-out, Complimentary Breakfast"
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Save button appears ONLY once the user edits any field or reorders tiers */}
            {hasUnsavedChanges && (
              <div className="pt-4 border-t border-[var(--border)] flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSaving}
                  onClick={() => {
                    setFormTiers(baselineTiers);
                    setValidationError(null);
                  }}
                  className="h-9 px-3.5 text-xs font-semibold rounded-xl gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Discard
                </Button>
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="bg-[var(--primary)] text-white font-bold h-9 px-5 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  {isSaving ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving Tiers...
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" /> Save Loyalty Settings
                    </>
                  )}
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Add New Tier Form Dialog */}
      <Dialog
        open={isAddModalOpen}
        onOpenChange={open => {
          if (!open && !isSaving) setIsAddModalOpen(false);
        }}
      >
        <DialogContent
          className="max-w-lg bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] rounded-2xl p-5 shadow-2xl"
          onPointerDownOutside={e => e.preventDefault()}
          onInteractOutside={e => e.preventDefault()}
          onEscapeKeyDown={e => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2 text-[var(--foreground)]">
              <Award className="w-4 h-4 text-[var(--primary)] shrink-0" />
              <span>Add New Loyalty Tier</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--muted-foreground)] pt-1">
              Fill in the tier details and choose its position. You can also drag cards to reorder anytime.
            </DialogDescription>
          </DialogHeader>

          {addModalError && (
            <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{addModalError}</span>
            </div>
          )}

          <form onSubmit={handleSaveNewTier} className="space-y-3.5 pt-1 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1">
                  Tier Display Name *
                </label>
                <Input
                  value={draftTier.name}
                  onChange={e => setDraftTier(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Diamond VIP"
                  className="h-9 text-xs font-semibold"
                  autoFocus
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1">
                  Insert at Position (#1 to #{formTiers.length + 1})
                </label>
                <Input
                  type="number"
                  min="1"
                  max={formTiers.length + 1}
                  value={draftTier.position}
                  onChange={e => setDraftTier(prev => ({ ...prev, position: e.target.value }))}
                  className="h-9 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1">
                  Min Lifetime Spend (₹)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="1000"
                  value={draftTier.minSpend}
                  onChange={e => setDraftTier(prev => ({ ...prev, minSpend: e.target.value }))}
                  placeholder="e.g. 50000"
                  className="h-9 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1">
                  Min Stays
                </label>
                <Input
                  type="number"
                  min="0"
                  value={draftTier.minStays}
                  onChange={e => setDraftTier(prev => ({ ...prev, minStays: e.target.value }))}
                  placeholder="e.g. 5"
                  className="h-9 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1">
                  Discount (%)
                </label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={draftTier.discountPercent}
                  onChange={e => setDraftTier(prev => ({ ...prev, discountPercent: e.target.value }))}
                  placeholder="e.g. 10"
                  className="h-9 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--muted-foreground)] mb-1">
                  Badge Color Theme
                </label>
                <select
                  value={draftTier.badgeColor}
                  onChange={e => setDraftTier(prev => ({ ...prev, badgeColor: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--background)] text-xs font-semibold text-[var(--foreground)] shadow-xs focus:outline-none focus:border-[var(--primary)] cursor-pointer"
                >
                  {BADGE_COLOR_OPTIONS.map(c => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[var(--muted-foreground)] mb-1">
                Perks &amp; Privileges (Comma-separated)
              </label>
              <Input
                value={draftTier.perksText}
                onChange={e => setDraftTier(prev => ({ ...prev, perksText: e.target.value }))}
                placeholder="e.g. Priority Check-in, Late Check-out, Complimentary Breakfast"
                className="h-9 text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={() => setIsAddModalOpen(false)}
                className="h-8 px-3 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSaving}
                className="h-8 px-4 text-xs font-bold rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 gap-1.5 cursor-pointer"
              >
                {isSaving ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" /> Save New Tier
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Tier Confirmation Dialog */}
      <Dialog
        open={pendingDeleteIdx !== null}
        onOpenChange={open => {
          if (!open && !isSaving) setPendingDeleteIdx(null);
        }}
      >
        <DialogContent
          className="max-w-md bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] rounded-2xl p-5 shadow-2xl"
          onPointerDownOutside={e => e.preventDefault()}
          onInteractOutside={e => e.preventDefault()}
          onEscapeKeyDown={e => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2 text-[var(--foreground)]">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>Delete Loyalty Tier?</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--muted-foreground)] pt-1.5">
              Are you sure you want to delete{' '}
              <strong className="text-[var(--foreground)]">
                {pendingDeleteTier?.name || 'this tier'}
              </strong>
              {pendingDeleteTier ? ` (Min Spend: ${formatCurrency(Number(pendingDeleteTier.minSpend) || 0)})` : ''}?
              Remaining tiers will be automatically renumbered.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={() => setPendingDeleteIdx(null)}
              className="h-8 px-3 text-xs font-semibold rounded-xl cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isSaving}
              onClick={handleConfirmDeleteTier}
              className="h-8 px-3.5 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
            >
              {isSaving ? 'Deleting...' : 'Confirm Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
