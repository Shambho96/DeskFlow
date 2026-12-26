import React, { useState } from 'react';
import {
  Award,
  Ban,
  Building2,
  CalendarDays,
  Clock,
  CreditCard,
  Mail,
  MessageSquarePlus,
  Pencil,
  Phone,
  Plus,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Input } from '../ui/Input';
import { PhoneNumberDisplay } from '../ui/PhoneNumberDisplay';
import { GuestDetailSkeleton } from '../skeletons';
import { cn, formatCurrency } from '../../lib/utils';
import { getGuestTierStyle } from './guestTierUtils';
import type {
  GuestCRMItem,
  GuestStayHistory,
  UpdateGuestInput,
  VerifyKycInput,
} from '../../types/crm';

interface GuestDetailViewProps {
  selectedGuest: GuestCRMItem | null;
  stays: GuestStayHistory[];
  isLoading: boolean;
  onClose: () => void;
  onNewBooking: (params: { guestName: string; phone: string }) => void;
  onOpenFolio: (params: { id: number }) => void;
  onUpdateGuest?: (id: number, input: UpdateGuestInput) => Promise<unknown>;
  onVerifyKyc?: (id: number, input: VerifyKycInput) => Promise<unknown>;
  onAddNote?: (guestId: number, note: string) => Promise<unknown>;
  onSetBlacklist?: (guestId: number, isBlacklisted: boolean, reason?: string) => Promise<unknown>;
}

export const GuestDetailView: React.FC<GuestDetailViewProps> = ({
  selectedGuest,
  stays,
  isLoading,
  onClose,
  onNewBooking,
  onOpenFolio,
  onUpdateGuest,
  onVerifyKyc,
  onAddNote,
  onSetBlacklist,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [editGst, setEditGst] = useState('');
  const [editPrefs, setEditPrefs] = useState('');
  const [editIdType, setEditIdType] = useState('');
  const [editIdNumber, setEditIdNumber] = useState('');

  const [showBlacklistForm, setShowBlacklistForm] = useState(false);
  const [blacklistReasonInput, setBlacklistReasonInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [prevGuestId, setPrevGuestId] = useState<number | null>(selectedGuest?.id ?? null);
  if ((selectedGuest?.id ?? null) !== prevGuestId) {
    setPrevGuestId(selectedGuest?.id ?? null);
    setIsEditing(false);
    setShowBlacklistForm(false);
    setBlacklistReasonInput('');
    setNoteInput('');
    setActionError(null);
  }

  const startEdit = () => {
    if (!selectedGuest) return;
    setEditFirstName(selectedGuest.firstName || '');
    setEditLastName(selectedGuest.lastName || '');
    setEditEmail(selectedGuest.email || '');
    setEditCompany(selectedGuest.companyName || '');
    setEditGst(selectedGuest.gstNumber || '');
    setEditPrefs(selectedGuest.specialPreferences || '');
    setEditIdType(selectedGuest.idType || 'PASSPORT');
    setEditIdNumber(selectedGuest.idNumber || '');
    setActionError(null);
    setIsEditing(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGuest || !onUpdateGuest) return;
    setActionBusy(true);
    setActionError(null);
    try {
      await onUpdateGuest(selectedGuest.id, {
        firstName: editFirstName.trim() || selectedGuest.firstName,
        lastName: editLastName.trim() || '-',
        email: editEmail.trim() || undefined,
        companyName: editCompany.trim() || undefined,
        gstNumber: editGst.trim().toUpperCase() || undefined,
        specialPreferences: editPrefs.trim() || undefined,
        idType: editIdType.trim() || undefined,
        idNumber: editIdNumber.trim() || undefined,
      });
      setIsEditing(false);
    } catch (err: any) {
      setActionError(err?.message || 'Failed to update guest profile');
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleBlacklist = async (targetBlacklist: boolean) => {
    if (!selectedGuest || !onSetBlacklist) return;
    if (targetBlacklist && !blacklistReasonInput.trim()) {
      setActionError('Please enter a reason to blacklist this guest.');
      return;
    }
    setActionBusy(true);
    setActionError(null);
    try {
      await onSetBlacklist(
        selectedGuest.id,
        targetBlacklist,
        targetBlacklist ? blacklistReasonInput.trim() : undefined
      );
      setShowBlacklistForm(false);
      setBlacklistReasonInput('');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to update blacklist status');
    } finally {
      setActionBusy(false);
    }
  };

  const handleVerifyKyc = async () => {
    if (!selectedGuest || !onVerifyKyc) return;
    setActionBusy(true);
    setActionError(null);
    try {
      await onVerifyKyc(selectedGuest.id, {
        idType: selectedGuest.idType || 'PASSPORT',
        idNumber: selectedGuest.idNumber || '',
        verified: true,
      });
    } catch (err: any) {
      setActionError(err?.message || 'Failed to verify KYC');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGuest || !onAddNote || !noteInput.trim()) return;
    setActionBusy(true);
    setActionError(null);
    try {
      await onAddNote(selectedGuest.id, noteInput.trim());
      setNoteInput('');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to add note');
    } finally {
      setActionBusy(false);
    }
  };
  return (
    <div
      className={cn(
        'lg:col-span-8 bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 sm:p-6 flex flex-col space-y-4 sm:space-y-6 shadow-sm',
        !selectedGuest && !isLoading ? 'hidden lg:flex' : 'flex'
      )}
    >
      {isLoading ? (
        <GuestDetailSkeleton />
      ) : selectedGuest ? (
        <>
          {/* TOP BANNER */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)] pb-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl p-0.5 border-2 border-[var(--primary)] shadow-md shrink-0">
                <img
                  src={`https://api.dicebear.com/7.x/lorelei/svg?seed=${encodeURIComponent(selectedGuest.fullName)}`}
                  alt={selectedGuest.fullName}
                  className="w-full h-full rounded-2xl bg-[var(--muted)] object-cover"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-2xl font-black text-[var(--foreground)] tracking-tight">
                    {selectedGuest.fullName}
                  </h2>
                  <span
                    className={cn(
                      'px-2.5 py-0.5 rounded-full text-[10px] font-black border flex items-center gap-1',
                      getGuestTierStyle(selectedGuest).color
                    )}
                  >
                    <Award className="w-3 h-3" /> {getGuestTierStyle(selectedGuest).name.toUpperCase()}
                  </span>
                  {selectedGuest.activeStayRoom && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                      In-House · {selectedGuest.activeStayRoom}
                    </span>
                  )}
                  {selectedGuest.isBlacklisted && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-[var(--destructive)]/15 text-[var(--destructive)] border border-[var(--destructive)]/30 flex items-center gap-1">
                      <Ban className="w-3 h-3" /> Blacklisted
                    </span>
                  )}
                  {selectedGuest.tags &&
                    selectedGuest.tags.length > 0 &&
                    selectedGuest.tags.map(tag => (
                      <span
                        key={tag}
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border',
                          tag.toLowerCase() === 'vip'
                            ? 'bg-[var(--primary)]/15 text-[var(--primary)] border-[var(--primary)]/30'
                            : tag.toLowerCase() === 'returning'
                            ? 'bg-[var(--secondary)] text-[var(--secondary-foreground)] border-[var(--border)]'
                            : tag.toLowerCase() === 'late check-out'
                            ? 'bg-[var(--muted)] text-[var(--foreground)] border-[var(--border)]'
                            : tag.toLowerCase() === 'allergic'
                            ? 'bg-[var(--destructive)]/15 text-[var(--destructive)] border-[var(--destructive)]/30'
                            : 'bg-[var(--muted)] text-[var(--foreground)] border-[var(--border)]'
                        )}
                      >
                        {tag}
                      </span>
                    ))}
                </div>

                <p className="text-xs text-[var(--muted-foreground)] font-mono flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                  <PhoneNumberDisplay
                    value={selectedGuest.phone}
                    className="font-semibold text-[var(--foreground)]"
                  />
                  <span>•</span>
                  <Mail className="w-3.5 h-3.5 text-[var(--muted-foreground)] shrink-0" />
                  <span>{selectedGuest.email || 'No email attached'}</span>
                </p>
              </div>
            </div>

            {/* Actions Header Buttons */}
            <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto flex-wrap">
              {onUpdateGuest && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={startEdit}
                  className="h-9 rounded-xl border-[var(--border)] text-xs font-bold gap-1 hover:bg-[var(--muted)] cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 text-[var(--primary)]" />
                  <span>Edit</span>
                </Button>
              )}
              {onSetBlacklist && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={actionBusy}
                  onClick={() => {
                    if (selectedGuest.isBlacklisted) {
                      void handleToggleBlacklist(false);
                    } else {
                      setShowBlacklistForm(prev => !prev);
                      setActionError(null);
                    }
                  }}
                  className={cn(
                    'h-9 rounded-xl text-xs font-bold gap-1 cursor-pointer',
                    selectedGuest.isBlacklisted
                      ? 'border-emerald-500/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10'
                      : 'border-[var(--destructive)]/40 text-[var(--destructive)] hover:bg-[var(--destructive)]/10'
                  )}
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>{selectedGuest.isBlacklisted ? 'Unblacklist' : 'Blacklist'}</span>
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={onClose}
                className="h-9 rounded-xl border-[var(--border)] text-xs font-bold gap-1 hover:bg-[var(--muted)] cursor-pointer"
              >
                <X className="w-4 h-4 text-[var(--muted-foreground)]" />
                <span className="hidden sm:inline">Close</span>
              </Button>

              <Button
                size="sm"
                onClick={() =>
                  onNewBooking({
                    guestName: selectedGuest.fullName,
                    phone: selectedGuest.phone,
                  })
                }
                className="h-9 bg-[var(--primary)] hover:opacity-90 text-white font-extrabold text-xs rounded-xl px-4 gap-1.5 shadow-lg shadow-[var(--primary)]/25 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>New Booking</span>
              </Button>
            </div>
          </div>

          {actionError && (
            <div className="p-3 rounded-xl bg-[var(--destructive)]/10 border border-[var(--destructive)]/30 text-[var(--destructive)] text-xs font-semibold">
              {actionError}
            </div>
          )}

          {selectedGuest.isBlacklisted && (
            <div className="p-3.5 rounded-xl bg-[var(--destructive)]/10 border border-[var(--destructive)]/30 text-[var(--destructive)] text-xs flex items-start gap-2">
              <Ban className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Guest is Blacklisted / On Watchlist</p>
                <p className="text-[11px] opacity-90 mt-0.5">
                  {selectedGuest.blacklistReason
                    ? `Reason: ${selectedGuest.blacklistReason}`
                    : 'Bookings require a Manager/Owner override reason.'}
                </p>
              </div>
            </div>
          )}

          {showBlacklistForm && !selectedGuest.isBlacklisted && (
            <div className="p-3.5 rounded-xl bg-[var(--destructive)]/5 border border-[var(--destructive)]/30 space-y-2 text-xs">
              <p className="font-bold text-[var(--destructive)]">Blacklist Guest (Manager/Owner only)</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  value={blacklistReasonInput}
                  onChange={e => setBlacklistReasonInput(e.target.value)}
                  placeholder="Enter reason (e.g. unpaid dues, property damage)..."
                  className="h-8 text-xs rounded-xl bg-[var(--background)] flex-1"
                />
                <Button
                  size="sm"
                  disabled={actionBusy}
                  onClick={() => void handleToggleBlacklist(true)}
                  className="h-8 px-3 rounded-xl bg-[var(--destructive)] text-white text-xs font-bold cursor-pointer"
                >
                  Confirm Blacklist
                </Button>
              </div>
            </div>
          )}

          {isEditing && (
            <form
              onSubmit={handleSaveEdit}
              className="p-4 rounded-2xl border border-[var(--primary)]/30 bg-[var(--muted)]/30 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-[var(--foreground)]">Edit Guest Profile</span>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="text-[11px] text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <Input value={editFirstName} onChange={e => setEditFirstName(e.target.value)} placeholder="First Name" className="h-8 text-xs rounded-lg bg-[var(--background)]" required />
                <Input value={editLastName} onChange={e => setEditLastName(e.target.value)} placeholder="Last Name" className="h-8 text-xs rounded-lg bg-[var(--background)]" />
                <Input value={editEmail} onChange={e => setEditEmail(e.target.value)} placeholder="Email" type="email" className="h-8 text-xs rounded-lg bg-[var(--background)]" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Input value={editCompany} onChange={e => setEditCompany(e.target.value)} placeholder="Company Name (B2B)" className="h-8 text-xs rounded-lg bg-[var(--background)]" />
                <Input value={editGst} onChange={e => setEditGst(e.target.value.toUpperCase())} placeholder="Guest GSTIN" className="h-8 text-xs rounded-lg bg-[var(--background)] font-mono uppercase" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <Input value={editIdType} onChange={e => setEditIdType(e.target.value)} placeholder="ID Type (PASSPORT / AADHAAR)" className="h-8 text-xs rounded-lg bg-[var(--background)]" />
                <Input value={editIdNumber} onChange={e => setEditIdNumber(e.target.value)} placeholder="ID Number" className="h-8 text-xs rounded-lg bg-[var(--background)] font-mono" />
                <Input value={editPrefs} onChange={e => setEditPrefs(e.target.value)} placeholder="Special Preferences" className="h-8 text-xs rounded-lg bg-[var(--background)]" />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsEditing(false)} className="h-8 text-xs rounded-xl">
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={actionBusy} className="h-8 text-xs rounded-xl bg-[var(--primary)] text-white font-bold">
                  {actionBusy ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          )}

          {(selectedGuest.companyName || selectedGuest.gstNumber || selectedGuest.specialPreferences || (selectedGuest.tierPerks && selectedGuest.tierPerks.length > 0)) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {(selectedGuest.companyName || selectedGuest.gstNumber || selectedGuest.specialPreferences) && (
                <div className="p-3.5 rounded-xl bg-[var(--background)] border border-[var(--border)] space-y-1.5">
                  {(selectedGuest.companyName || selectedGuest.gstNumber) && (
                    <div className="flex items-center gap-1.5 text-[var(--foreground)] font-semibold">
                      <Building2 className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                      <span>{selectedGuest.companyName || 'Corporate Guest'}</span>
                      {selectedGuest.gstNumber && (
                        <span className="font-mono text-[10px] text-[var(--muted-foreground)]">
                          · GSTIN: {selectedGuest.gstNumber}
                        </span>
                      )}
                    </div>
                  )}
                  {selectedGuest.specialPreferences && (
                    <p className="text-[11px] text-[var(--muted-foreground)]">
                      <strong className="text-[var(--foreground)]">Preferences:</strong> {selectedGuest.specialPreferences}
                    </p>
                  )}
                </div>
              )}
              {selectedGuest.tierPerks && selectedGuest.tierPerks.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[var(--background)] border border-[var(--border)] space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wider text-[var(--muted-foreground)]">
                    Tier Benefits {selectedGuest.tierDiscount > 0 ? `(${selectedGuest.tierDiscount}% Discount)` : ''}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {selectedGuest.tierPerks.map(perk => (
                      <span key={perk} className="px-2 py-0.5 rounded-md bg-[var(--primary)]/10 text-[var(--primary)] text-[10px] font-semibold">
                        {perk}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4 STAT CARDS ROW */}
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <Card className="border-[var(--border)] bg-[var(--background)]/80 p-4 rounded-2xl space-y-3 shadow-2xs">
              <div className="flex items-center justify-between">
                <div className="w-8 h-8 rounded-xl bg-[var(--primary)]/15 text-[var(--primary)] flex items-center justify-center">
                  <Award className="w-4 h-4" />
                </div>
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[var(--muted-foreground)] block">
                  TIER
                </span>
                <span className="text-lg font-black text-[var(--primary)] block mt-0.5">
                  {getGuestTierStyle(selectedGuest).name}
                </span>
                <span className="text-[10px] text-[var(--muted-foreground)] mt-1 block font-semibold">
                  Configured tier
                </span>
              </div>
            </Card>

            <Card className="border-[var(--border)] bg-[var(--background)]/80 p-4 rounded-2xl space-y-3 shadow-2xs">
              <div className="flex items-center justify-between">
                <div className="w-8 h-8 rounded-xl bg-[var(--muted)] text-[var(--foreground)] flex items-center justify-center">
                  <CalendarDays className="w-4 h-4" />
                </div>
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[var(--muted-foreground)] block">
                  COMPLETED STAYS
                </span>
                <span className="text-xl font-mono font-black text-[var(--foreground)] block mt-0.5">
                  {selectedGuest.totalStays}
                </span>
                {stays.length !== selectedGuest.totalStays && (
                  <span className="text-[10px] text-[var(--muted-foreground)] block font-semibold">
                    {stays.length} total booking{stays.length === 1 ? '' : 's'}
                  </span>
                )}
              </div>
            </Card>

            <Card className="border-[var(--border)] bg-[var(--background)]/80 p-4 rounded-2xl space-y-3 shadow-2xs">
              <div className="flex items-center justify-between">
                <div className="w-8 h-8 rounded-xl bg-[var(--primary)]/15 text-[var(--primary)] flex items-center justify-center">
                  <CreditCard className="w-4 h-4" />
                </div>
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[var(--muted-foreground)] block">
                  LIFETIME SPEND
                </span>
                <span className="text-xl font-mono font-black text-[var(--foreground)] block mt-0.5">
                  {formatCurrency(selectedGuest.totalSpend)}
                </span>
              </div>
            </Card>

            <Card className="border-[var(--border)] bg-[var(--background)]/80 p-4 rounded-2xl space-y-3 shadow-2xs">
              <div className="flex items-center justify-between">
                <div className="w-8 h-8 rounded-xl bg-[var(--muted)] text-[var(--muted-foreground)] flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[var(--muted-foreground)] block">
                  LAST VISIT
                </span>
                <span className="text-sm font-mono font-bold text-[var(--foreground)] block mt-1 truncate">
                  {selectedGuest.lastVisitDate ? new Date(selectedGuest.lastVisitDate).toLocaleDateString() : '—'}
                </span>
              </div>
            </Card>
          </div>

          {/* RESERVATION HISTORY PANEL */}
          <div className="bg-[var(--background)] border border-[var(--border)] rounded-2xl p-4 space-y-4 flex-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[var(--primary)]" />
                <h3 className="font-extrabold text-sm text-[var(--foreground)]">Reservation History</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)]">
                  {stays.length}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {selectedGuest.idNumber && (
                  <span className="text-xs font-mono font-bold text-[var(--muted-foreground)] flex items-center gap-1">
                    {selectedGuest.idVerified ? (
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />
                    )}
                    {selectedGuest.idType}: {selectedGuest.idNumber}
                  </span>
                )}
                {selectedGuest.idNumber && !selectedGuest.idVerified && onVerifyKyc && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={actionBusy}
                    onClick={() => void handleVerifyKyc()}
                    className="h-7 px-2.5 text-[10px] font-bold rounded-lg border-blue-500/40 text-blue-600 dark:text-blue-400 cursor-pointer"
                  >
                    Verify KYC
                  </Button>
                )}
              </div>
            </div>

            {/* History Item Rows */}
            <div className="space-y-2.5">
              {stays.length === 0 ? (
                <div className="p-6 text-center text-xs text-[var(--muted-foreground)]">
                  No reservation records at this outlet yet.
                </div>
              ) : (
                stays.map(history => (
                  <div
                    key={history.reservationId}
                    className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--card)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[var(--primary)]/40 transition-all shadow-2xs"
                  >
                    <div className="flex items-center gap-3">
                      <div className="text-xs font-mono font-bold text-[var(--foreground)]">
                        <div>{history.checkInDate}</div>
                        <div className="text-[10px] text-[var(--muted-foreground)]">→ {history.checkOutDate}</div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[var(--muted-foreground)] flex items-center gap-1 font-mono bg-[var(--muted)]/60 px-2 py-1 rounded-lg">
                          <Users className="w-3 h-3 text-[var(--primary)]" /> {history.adultsCount}
                        </span>
                        <span className="text-xs font-mono font-bold text-[var(--foreground)] bg-[var(--muted)]/60 px-2 py-1 rounded-lg">
                          Room {history.roomNumber} ({history.categoryName})
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 self-end sm:self-auto">
                      <span className="text-xs font-mono font-black text-[var(--foreground)]">
                        {formatCurrency(history.totalAmount)}
                      </span>

                      <Badge
                        variant={
                          history.status === 'CHECKED_IN'
                            ? 'clean'
                            : history.status === 'CANCELLED'
                            ? 'dirty'
                            : 'secondary'
                        }
                        className="text-[10px] px-2.5 py-0.5 font-bold uppercase"
                      >
                        {history.status}
                      </Badge>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onOpenFolio({ id: history.reservationId })}
                        className="h-7 px-2 text-xs font-bold text-[var(--primary)] hover:bg-[var(--primary)]/10 cursor-pointer"
                      >
                        Folio
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* STAFF NOTES TIMELINE */}
          {onAddNote && (
            <div className="bg-[var(--background)] border border-[var(--border)] rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2">
                <MessageSquarePlus className="w-4 h-4 text-[var(--primary)]" />
                <h3 className="font-extrabold text-sm text-[var(--foreground)]">Staff Notes</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)]">
                  {selectedGuest.notes?.length || 0}
                </span>
              </div>
              <form onSubmit={handleAddNote} className="flex gap-2">
                <Input
                  value={noteInput}
                  onChange={e => setNoteInput(e.target.value)}
                  placeholder="Add an internal front-desk note about this guest..."
                  className="h-8 text-xs rounded-xl bg-[var(--card)] flex-1"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={actionBusy || !noteInput.trim()}
                  className="h-8 px-3 text-xs font-bold rounded-xl bg-[var(--primary)] text-white cursor-pointer"
                >
                  Add Note
                </Button>
              </form>
              {selectedGuest.notes && selectedGuest.notes.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {selectedGuest.notes.map(n => (
                    <div key={n.id} className="p-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-xs">
                      <p className="text-[var(--foreground)]">{n.text}</p>
                      <p className="text-[10px] text-[var(--muted-foreground)] mt-0.5">
                        {n.authorName} · {n.createdAt ? n.createdAt.slice(0, 16).replace('T', ' ') : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-center space-y-3">
          <Users className="w-12 h-12 text-[var(--muted-foreground)] opacity-40 animate-pulse" />
          <h3 className="text-base font-extrabold text-[var(--foreground)]">No Guest Profile Selected</h3>
          <p className="text-xs text-[var(--muted-foreground)] max-w-sm">
            Select any guest from the directory panel on the left to view their tier rewards, contact cards, and full stay history.
          </p>
        </div>
      )}
    </div>
  );
};
