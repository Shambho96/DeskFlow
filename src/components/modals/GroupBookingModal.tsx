import React, { useMemo, useState } from 'react';
import { Users, Trash2, LogIn, LogOut, Wallet, Plus, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useCategoryRateOverrides, useGroupBookings } from '../../hooks/useOperations';
import { addDaysToIsoDate, diffNights, getTodayIsoDate } from '../../lib/bookingValidation';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { DatePicker } from '../ui/DatePicker';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../ui/Select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../ui/Tabs';
import { cn, formatCurrency } from '../../lib/utils';
import { PAYMENT_METHOD_OPTIONS } from '../../types/operations';
import type { BackendRoomCategory } from '../../types/hotel';

interface GroupBookingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: BackendRoomCategory[];
}

interface RoomBlockRow {
  categoryId: string;
  count: number;
  adultsCount: number;
  childrenCount: number;
  ratePerNight: string;
}

export const GroupBookingModal: React.FC<GroupBookingModalProps> = ({
  open,
  onOpenChange,
  categories,
}) => {
  const activeCategories = useMemo(
    () => categories.filter(c => c.isActive !== false),
    [categories]
  );

  const [activeTab, setActiveTab] = useState<'create' | 'manage'>('create');
  const {
    groups,
    isLoading: isGroupsLoading,
    createGroupBooking,
    groupBulkCheckIn,
    groupBulkCheckOut,
    settleGroupPayment,
    cancelGroupBooking,
  } = useGroupBookings(open);

  const [groupName, setGroupName] = useState('');
  const [leaderName, setLeaderName] = useState('');
  const [leaderPhone, setLeaderPhone] = useState('');
  const [checkIn, setCheckIn] = useState(() => getTodayIsoDate());
  const [checkOut, setCheckOut] = useState(() => addDaysToIsoDate(getTodayIsoDate(), 1));
  const [roomRows, setRoomRows] = useState<RoomBlockRow[]>([
    { categoryId: '', count: 2, adultsCount: 2, childrenCount: 0, ratePerNight: '' },
  ]);
  const [advancePayment, setAdvancePayment] = useState<string>('0');
  const [paymentMethod, setPaymentMethod] = useState<string>('CASH');
  const [instantCheckIn, setInstantCheckIn] = useState<boolean>(false);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [busyGroupId, setBusyGroupId] = useState<number | null>(null);
  const [payTargetId, setPayTargetId] = useState<number | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<string>('CASH');
  const [cancelTargetId, setCancelTargetId] = useState<number | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const todayIso = getTodayIsoDate();
  const stayNights = useMemo(
    () => (checkOut > checkIn ? diffNights(checkIn, checkOut) : 1),
    [checkIn, checkOut]
  );
  const lastStayNight = checkOut > checkIn ? addDaysToIsoDate(checkOut, -1) : checkIn;
  const { overrides: stayOverrides } = useCategoryRateOverrides(
    checkIn,
    lastStayNight,
    undefined,
    open && activeTab === 'create' && Boolean(checkIn && checkOut && checkOut > checkIn)
  );

  const estimatedRoomSubtotal = useMemo(() => {
    let sum = 0;
    for (const row of roomRows) {
      const catId = Number(row.categoryId || activeCategories[0]?.id || 0);
      const cat = activeCategories.find(c => c.id === catId);
      if (!cat) continue;
      const qty = Math.max(1, Number(row.count || 1));
      const customRate = row.ratePerNight.trim() ? Number(row.ratePerNight) : null;
      if (customRate != null && Number.isFinite(customRate) && customRate >= 0) {
        sum += customRate * stayNights * qty;
      } else {
        const extraPax =
          Math.max(0, Number(row.adultsCount || 2) - (cat.baseAdults ?? 2)) * (cat.extraAdultCharge ?? 0) +
          Math.max(0, Number(row.childrenCount || 0)) * (cat.extraChildCharge ?? 0);
        const ovMap = new Map(
          stayOverrides.filter(o => o.categoryId === catId).map(o => [o.rateDate, o.rate])
        );
        let rowPerRoom = 0;
        for (let i = 0; i < stayNights; i++) {
          const dStr = addDaysToIsoDate(checkIn, i);
          rowPerRoom += (ovMap.get(dStr) ?? cat.basePrice) + extraPax;
        }
        sum += rowPerRoom * qty;
      }
    }
    return Math.round(sum * 100) / 100;
  }, [roomRows, activeCategories, stayNights, stayOverrides, checkIn]);

  const totalRoomsRequested = roomRows.reduce((acc, r) => acc + Math.max(1, Number(r.count || 1)), 0);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || !leaderName.trim() || !leaderPhone.trim()) {
      toast.error('Please enter group name, leader name, and phone.');
      return;
    }
    if (checkOut <= checkIn) {
      toast.error('Check-out date must be after check-in date.');
      return;
    }
    const expandedRooms: Array<{
      categoryId: number;
      adultsCount: number;
      childrenCount: number;
      ratePerNight?: number;
    }> = [];
    for (const row of roomRows) {
      const catId = Number(row.categoryId || activeCategories[0]?.id || 0);
      if (!catId) continue;
      const count = Math.max(1, Math.min(20, Number(row.count || 1)));
      const parsedRate = row.ratePerNight.trim() ? Number(row.ratePerNight) : undefined;
      for (let i = 0; i < count; i++) {
        expandedRooms.push({
          categoryId: catId,
          adultsCount: Math.max(1, Number(row.adultsCount || 2)),
          childrenCount: Math.max(0, Number(row.childrenCount || 0)),
          ratePerNight: parsedRate !== undefined && Number.isFinite(parsedRate) ? parsedRate : undefined,
        });
      }
    }
    if (expandedRooms.length === 0) {
      toast.error('Add at least one room to create a group booking.');
      return;
    }

    setSubmitting(true);
    try {
      const nameParts = leaderName.trim().split(/\s+/);
      const leaderFirstName = nameParts[0] || leaderName.trim();
      const leaderLastName = nameParts.slice(1).join(' ') || '-';
      const created = await createGroupBooking({
        groupName: groupName.trim(),
        leaderFirstName,
        leaderLastName,
        leaderPhone: leaderPhone.trim(),
        checkInDate: checkIn,
        checkOutDate: checkOut,
        rooms: expandedRooms,
        advancePayment: Number(advancePayment || 0),
        paymentMethod,
        notes: notes.trim() || undefined,
        instantCheckIn: instantCheckIn && checkIn === todayIso,
      });
      toast.success(`Created Group ${created.groupCode} (${created.roomCount} rooms).`);
      setGroupName('');
      setNotes('');
      setAdvancePayment('0');
      setInstantCheckIn(false);
      setActiveTab('manage');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to create group booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] rounded-2xl p-0 overflow-hidden shadow-2xl gap-0">
        <div className="px-6 py-4 bg-[var(--muted)]/50 border-b border-[var(--border)]">
          <DialogHeader className="pr-8">
            <DialogTitle className="text-base font-extrabold flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-[var(--primary)]/12 border border-[var(--primary)]/25 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4 text-[var(--primary)]" />
              </span>
              <span>Group / Multi-Room Bookings</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--muted-foreground)] mt-1">
              Reserve multi-room blocks with dynamic calendar pricing and manage bulk check-in, check-out, and payments.
            </DialogDescription>
          </DialogHeader>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={val => setActiveTab(val as 'create' | 'manage')}
          className="w-full"
        >
          <div className="px-6 border-b border-[var(--border)] bg-[var(--card)]">
            <TabsList className="bg-transparent p-0 h-auto gap-1 rounded-none">
              <TabsTrigger
                value="create"
                className="rounded-none border-b-2 border-transparent data-[state=active]:border-[var(--primary)] data-[state=active]:bg-[var(--primary)]/5 data-[state=active]:text-[var(--primary)] data-[state=active]:shadow-none text-xs font-bold px-4 py-2.5 cursor-pointer"
              >
                Create Group
              </TabsTrigger>
              <TabsTrigger
                value="manage"
                className="rounded-none border-b-2 border-transparent data-[state=active]:border-[var(--primary)] data-[state=active]:bg-[var(--primary)]/5 data-[state=active]:text-[var(--primary)] data-[state=active]:shadow-none text-xs font-bold px-4 py-2.5 cursor-pointer gap-1.5"
              >
                <span>Manage Groups</span>
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-[var(--muted)] text-[var(--foreground)] tabular-nums">
                  {groups.length}
                </span>
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="create" className="mt-0">
            <form onSubmit={handleCreateGroup}>
              <div className="p-6 space-y-4 text-xs max-h-[60vh] overflow-y-auto">
                <div className="space-y-1.5">
                  <label
                    htmlFor="grp-event-name"
                    className="block text-xs font-semibold text-[var(--muted-foreground)]"
                  >
                    Group / Event Name
                  </label>
                  <Input
                    id="grp-event-name"
                    name="groupName"
                    placeholder="e.g. Sharma Wedding or Corporate Offsite"
                    value={groupName}
                    onChange={e => setGroupName(e.target.value)}
                    required
                    className="h-10 rounded-xl text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="grp-leader-name"
                      className="block text-xs font-semibold text-[var(--muted-foreground)]"
                    >
                      Group Leader Name
                    </label>
                    <Input
                      id="grp-leader-name"
                      name="leaderName"
                      placeholder="e.g. Rajesh Sharma"
                      value={leaderName}
                      onChange={e => setLeaderName(e.target.value)}
                      required
                      className="h-10 rounded-xl text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="grp-leader-phone"
                      className="block text-xs font-semibold text-[var(--muted-foreground)]"
                    >
                      Leader Phone
                    </label>
                    <Input
                      id="grp-leader-phone"
                      name="leaderPhone"
                      placeholder="e.g. 9823100888"
                      value={leaderPhone}
                      onChange={e => setLeaderPhone(e.target.value)}
                      required
                      className="h-10 rounded-xl text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--muted-foreground)]">
                      Check-In Date
                    </label>
                    <DatePicker
                      value={checkIn}
                      min={todayIso}
                      onChange={nextIn => {
                        setCheckIn(nextIn);
                        if (checkOut <= nextIn) setCheckOut(addDaysToIsoDate(nextIn, 1));
                      }}
                      variant="input"
                      align="start"
                      ariaLabel="Group check-in date"
                      className="h-10 rounded-xl text-xs font-semibold"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--muted-foreground)]">
                      Check-Out Date
                    </label>
                    <DatePicker
                      value={checkOut}
                      min={addDaysToIsoDate(checkIn, 1)}
                      onChange={setCheckOut}
                      variant="input"
                      align="end"
                      ariaLabel="Group check-out date"
                      className="h-10 rounded-xl text-xs font-semibold"
                    />
                  </div>
                </div>

                {/* Room Blocks */}
                <div className="p-4 rounded-xl bg-[var(--muted)]/40 border border-[var(--border)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[11px] uppercase tracking-wider text-[var(--muted-foreground)]">
                      Room Blocks ({totalRoomsRequested} room{totalRoomsRequested !== 1 ? 's' : ''})
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setRoomRows(prev => [
                          ...prev,
                          {
                            categoryId: String(activeCategories[0]?.id ?? ''),
                            count: 1,
                            adultsCount: 2,
                            childrenCount: 0,
                            ratePerNight: '',
                          },
                        ])
                      }
                      className="h-7 px-2.5 text-[11px] font-bold text-[var(--primary)] gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Category Row
                    </Button>
                  </div>

                  <div className="grid grid-cols-12 gap-2 px-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                    <span className="col-span-5">Room Category</span>
                    <span className="col-span-2">Rooms</span>
                    <span className="col-span-2">Adults</span>
                    <span className="col-span-2">Rate (Opt)</span>
                    <span className="col-span-1" />
                  </div>

                  {roomRows.map((row, idx) => {
                    const rowCatVal = row.categoryId || String(activeCategories[0]?.id ?? '');
                    return (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <div className="col-span-5">
                          <Select
                            value={rowCatVal}
                            onValueChange={val =>
                              setRoomRows(prev =>
                                prev.map((r, i) => (i === idx ? { ...r, categoryId: val } : r))
                              )
                            }
                          >
                            <SelectTrigger
                              aria-label={`Room category row ${idx + 1}`}
                              className="h-9 rounded-xl bg-[var(--background)] text-xs font-semibold"
                            >
                              <SelectValue placeholder="Category" />
                            </SelectTrigger>
                            <SelectContent>
                              {activeCategories.map(cat => (
                                <SelectItem key={cat.id} value={String(cat.id)}>
                                  {cat.name} ({formatCurrency(cat.basePrice)})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <Input
                          id={`grp-row-qty-${idx}`}
                          name={`roomQty_${idx}`}
                          aria-label={`Rooms count row ${idx + 1}`}
                          type="number"
                          min={1}
                          max={20}
                          value={row.count}
                          onChange={e =>
                            setRoomRows(prev =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, count: Number(e.target.value || 1) } : r
                              )
                            )
                          }
                          className="col-span-2 h-9 rounded-xl text-xs font-mono px-2.5"
                        />

                        <Input
                          id={`grp-row-adults-${idx}`}
                          name={`roomAdults_${idx}`}
                          aria-label={`Adults per room row ${idx + 1}`}
                          type="number"
                          min={1}
                          max={10}
                          value={row.adultsCount}
                          onChange={e =>
                            setRoomRows(prev =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, adultsCount: Number(e.target.value || 1) } : r
                              )
                            )
                          }
                          className="col-span-2 h-9 rounded-xl text-xs font-mono px-2.5"
                        />

                        <Input
                          id={`grp-row-rate-${idx}`}
                          name={`roomRate_${idx}`}
                          aria-label={`Optional custom rate row ${idx + 1}`}
                          type="number"
                          min={0}
                          placeholder="Auto ₹"
                          value={row.ratePerNight}
                          onChange={e =>
                            setRoomRows(prev =>
                              prev.map((r, i) => (i === idx ? { ...r, ratePerNight: e.target.value } : r))
                            )
                          }
                          className="col-span-2 h-9 rounded-xl text-xs font-mono px-2.5"
                        />

                        <button
                          type="button"
                          disabled={roomRows.length <= 1}
                          onClick={() => setRoomRows(prev => prev.filter((_, i) => i !== idx))}
                          className="col-span-1 h-9 flex items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:text-rose-500 hover:bg-rose-500/10 disabled:opacity-30 cursor-pointer transition-colors"
                          aria-label={`Remove room row ${idx + 1}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}

                  <div className="flex items-center justify-between pt-2.5 border-t border-[var(--border)] text-xs">
                    <span className="text-[var(--muted-foreground)] font-medium">
                      Est. Room Tariff ({stayNights} night{stayNights !== 1 ? 's' : ''}, excl. GST):
                    </span>
                    <span className="font-mono font-extrabold text-sm text-[var(--foreground)]">
                      {formatCurrency(estimatedRoomSubtotal)}
                    </span>
                  </div>
                </div>

                {/* Advance Payment & Payment Method Custom Dropdown */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="grp-advance"
                      className="block text-xs font-semibold text-[var(--muted-foreground)]"
                    >
                      Combined Advance Payment (₹)
                    </label>
                    <Input
                      id="grp-advance"
                      name="advancePayment"
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="0"
                      value={advancePayment}
                      onChange={e => setAdvancePayment(e.target.value)}
                      className="h-10 rounded-xl text-xs font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="grp-payment-method"
                      className="block text-xs font-semibold text-[var(--muted-foreground)]"
                    >
                      Payment Method
                    </label>
                    <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                      <SelectTrigger
                        id="grp-payment-method"
                        aria-label="Group advance payment method"
                        className="h-10 rounded-xl bg-[var(--background)] text-xs font-semibold"
                      >
                        <SelectValue placeholder="Payment Method" />
                      </SelectTrigger>
                      <SelectContent>
                        {PAYMENT_METHOD_OPTIONS.map(opt => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="grp-notes"
                    className="block text-xs font-semibold text-[var(--muted-foreground)]"
                  >
                    Group Notes (Optional)
                  </label>
                  <Input
                    id="grp-notes"
                    name="groupNotes"
                    placeholder="e.g. Early breakfast requested, adjacent rooms preferred..."
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    className="h-10 rounded-xl text-xs"
                  />
                </div>

                {checkIn === todayIso && (
                  <label
                    htmlFor="grp-instant-checkin"
                    className="flex items-center gap-2.5 p-3 rounded-xl bg-[var(--muted)]/40 border border-[var(--border)] text-xs font-semibold cursor-pointer"
                  >
                    <input
                      id="grp-instant-checkin"
                      name="instantCheckIn"
                      type="checkbox"
                      checked={instantCheckIn}
                      onChange={e => setInstantCheckIn(e.target.checked)}
                      className="w-4 h-4 accent-[var(--primary)]"
                    />
                    <span>Check-in all group guests now (auto-assign ready rooms)</span>
                  </label>
                )}
              </div>

              <div className="px-6 py-4 bg-[var(--muted)]/40 border-t border-[var(--border)] flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                  className="h-9 px-4 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={submitting}
                  className="h-9 px-4 rounded-xl text-xs font-bold bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 cursor-pointer"
                >
                  {submitting ? 'Creating Group...' : 'Create Group Booking'}
                </Button>
              </div>
            </form>
          </TabsContent>

          <TabsContent value="manage" className="mt-0">
            <div className="p-6 space-y-3.5 max-h-[64vh] overflow-y-auto text-xs">
              {isGroupsLoading ? (
                <div className="py-10 text-center text-[var(--muted-foreground)]">
                  Loading group bookings...
                </div>
              ) : groups.length === 0 ? (
                <div className="py-10 text-center space-y-1.5">
                  <Users className="w-8 h-8 text-[var(--muted-foreground)]/50 mx-auto" />
                  <div className="font-bold text-sm text-[var(--foreground)]">No Group Bookings Yet</div>
                  <p className="text-[var(--muted-foreground)]">
                    Switch to the Create Group tab to reserve multiple rooms under one group code.
                  </p>
                </div>
              ) : (
                groups.map(g => {
                  const resList = g.reservations ?? [];
                  const reservedCount = resList.filter(r => r.status === 'RESERVED').length;
                  const checkedInCount = resList.filter(r => r.status === 'CHECKED_IN').length;
                  const isBusy = busyGroupId === g.id;
                  return (
                    <div
                      key={g.id}
                      className="p-4 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-extrabold text-[var(--primary)]">
                              {g.groupCode}
                            </span>
                            <span className="font-bold text-sm text-[var(--foreground)]">{g.groupName}</span>
                            <span
                              className={cn(
                                'px-2 py-0.5 rounded-full text-[10px] font-bold border',
                                g.status === 'ACTIVE'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                  : g.status === 'CANCELLED'
                                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                                    : 'bg-[var(--muted)] text-[var(--muted-foreground)] border-[var(--border)]'
                              )}
                            >
                              {g.status}
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--muted-foreground)]">
                            {g.leaderName || 'Group Leader'}
                            {g.leaderPhone ? ` · ${g.leaderPhone}` : ''}
                            {g.checkInDate && g.checkOutDate ? ` · ${g.checkInDate} → ${g.checkOutDate}` : ''}
                          </div>
                        </div>

                        <div className="text-right font-mono text-[11px] space-y-0.5">
                          <div>
                            Total: <strong>{formatCurrency(g.grandTotal)}</strong> · Paid:{' '}
                            <strong className="text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(g.paidAmount)}
                            </strong>
                          </div>
                          <div
                            className={
                              g.balanceDue > 0
                                ? 'font-bold text-amber-600 dark:text-amber-400'
                                : 'text-[var(--muted-foreground)]'
                            }
                          >
                            Balance Due: {formatCurrency(g.balanceDue)}
                          </div>
                        </div>
                      </div>

                      {resList.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {resList.map(r => (
                            <span
                              key={r.id}
                              className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-semibold bg-[var(--muted)]/60 border border-[var(--border)]"
                            >
                              {r.roomNumber ? `Rm ${r.roomNumber}` : 'Unassigned'} · {r.categoryName} ({r.status})
                            </span>
                          ))}
                        </div>
                      )}

                      {(reservedCount > 0 || checkedInCount > 0 || g.balanceDue > 0) && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border)]">
                          {reservedCount > 0 && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyGroupId(g.id);
                                try {
                                  await groupBulkCheckIn(g.id);
                                  toast.success(`Checked in ${reservedCount} room(s) for ${g.groupCode}.`);
                                } catch (err: unknown) {
                                  toast.error(err instanceof Error ? err.message : 'Bulk check-in failed.');
                                } finally {
                                  setBusyGroupId(null);
                                }
                              }}
                              className="h-8 px-3 rounded-xl text-[11px] font-bold gap-1.5 cursor-pointer"
                            >
                              <LogIn className="w-3.5 h-3.5" /> Check-In All ({reservedCount})
                            </Button>
                          )}

                          {checkedInCount > 0 && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyGroupId(g.id);
                                try {
                                  await groupBulkCheckOut(g.id);
                                  toast.success(`Checked out ${checkedInCount} room(s) for ${g.groupCode}.`);
                                } catch (err: unknown) {
                                  toast.error(err instanceof Error ? err.message : 'Bulk check-out failed.');
                                } finally {
                                  setBusyGroupId(null);
                                }
                              }}
                              className="h-8 px-3 rounded-xl text-[11px] font-bold gap-1.5 cursor-pointer"
                            >
                              <LogOut className="w-3.5 h-3.5" /> Check-Out All ({checkedInCount})
                            </Button>
                          )}

                          {g.balanceDue > 0 && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => {
                                setPayTargetId(payTargetId === g.id ? null : g.id);
                                setCancelTargetId(null);
                                setPayAmount(String(g.balanceDue));
                              }}
                              className="h-8 px-3 rounded-xl text-[11px] font-bold gap-1.5 cursor-pointer"
                            >
                              <Wallet className="w-3.5 h-3.5" /> Collect Payment
                            </Button>
                          )}

                          {reservedCount > 0 && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => {
                                setCancelTargetId(cancelTargetId === g.id ? null : g.id);
                                setPayTargetId(null);
                                setCancelReason('');
                              }}
                              className="h-8 px-3 rounded-xl text-[11px] font-bold gap-1.5 text-rose-600 dark:text-rose-400 border-rose-500/30 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Cancel Unarrived
                            </Button>
                          )}
                        </div>
                      )}

                      {payTargetId === g.id && g.balanceDue > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-[var(--border)]">
                          <Input
                            id={`grp-pay-amt-${g.id}`}
                            name="groupPayAmount"
                            aria-label="Group payment amount"
                            type="number"
                            min={1}
                            max={g.balanceDue}
                            step="0.01"
                            value={payAmount}
                            onChange={e => setPayAmount(e.target.value)}
                            className="h-9 w-32 rounded-xl text-xs font-mono"
                            placeholder="Amount ₹"
                          />
                          <div className="w-40">
                            <Select value={payMethod} onValueChange={setPayMethod}>
                              <SelectTrigger
                                aria-label="Group payment method"
                                className="h-9 rounded-xl bg-[var(--card)] text-xs font-semibold"
                              >
                                <SelectValue placeholder="Method" />
                              </SelectTrigger>
                              <SelectContent>
                                {PAYMENT_METHOD_OPTIONS.map(opt => (
                                  <SelectItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyGroupId(g.id);
                              try {
                                await settleGroupPayment({
                                  groupId: g.id,
                                  amount: Number(payAmount),
                                  paymentMethod: payMethod,
                                });
                                toast.success(`Recorded ${formatCurrency(Number(payAmount))} across ${g.groupCode}.`);
                                setPayTargetId(null);
                              } catch (err: unknown) {
                                toast.error(err instanceof Error ? err.message : 'Group payment failed.');
                              } finally {
                                setBusyGroupId(null);
                              }
                            }}
                            className="h-9 px-3.5 rounded-xl text-xs font-bold cursor-pointer"
                          >
                            Confirm Payment
                          </Button>
                        </div>
                      )}

                      {cancelTargetId === g.id && reservedCount > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-[var(--border)]">
                          <Input
                            id={`grp-cancel-reason-${g.id}`}
                            name="groupCancelReason"
                            aria-label="Group cancellation reason"
                            value={cancelReason}
                            onChange={e => setCancelReason(e.target.value)}
                            placeholder="Enter cancellation reason..."
                            className="h-9 flex-1 rounded-xl text-xs"
                          />
                          <Button
                            type="button"
                            size="sm"
                            disabled={isBusy || !cancelReason.trim()}
                            onClick={async () => {
                              setBusyGroupId(g.id);
                              try {
                                await cancelGroupBooking(g.id, cancelReason.trim());
                                toast.success(`Cancelled unarrived rooms in ${g.groupCode}.`);
                                setCancelTargetId(null);
                                setCancelReason('');
                              } catch (err: unknown) {
                                toast.error(err instanceof Error ? err.message : 'Group cancellation failed.');
                              } finally {
                                setBusyGroupId(null);
                              }
                            }}
                            className="h-9 px-3.5 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                          >
                            Confirm Cancel
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
