import {
  ChevronLeft,
  ChevronRight,
  Grid,
  List,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { PhoneNumberDisplay } from '../components/ui/PhoneNumberDisplay';
import { useModal } from '../context/ModalContext';
import { useGuestCRM } from '../hooks/useGuestCRM';
import { useLoyaltySettings } from '../hooks/useLoyaltySettings';
import { cn } from '../lib/utils';
import { GuestListSkeleton } from '../components/skeletons';
import { CreateGuestModal } from '../components/guests/CreateGuestModal';
import { GuestDetailView } from '../components/guests/GuestDetailView';
import { GuestGridView } from '../components/guests/GuestGridView';
import { GuestTableView } from '../components/guests/GuestTableView';

export const GuestsPage: React.FC = () => {
  const { openFolio, openNewReservation } = useModal();
  const { tiers } = useLoyaltySettings();

  const {
    guests,
    totalCount,
    totalPages,
    page,
    setPage,
    limit,
    search,
    setSearch,
    tierCode,
    setTierCode,
    selectedGuest,
    setSelectedGuestId,
    stays,
    isLoading,
    createGuest,
    updateGuest,
    verifyKyc,
    addNote,
    setBlacklist,
  } = useGuestCRM();

  const [viewMode, setViewMode] = useState<'split' | 'grid' | 'list'>('split');
  const [showAddGuestModal, setShowAddGuestModal] = useState(false);

  const safePage = Math.min(page, Math.max(1, totalPages));
  const startRecord = totalCount === 0 ? 0 : (safePage - 1) * limit + 1;
  const endRecord = Math.min(totalCount, safePage * limit);

  const pageNumbers = useMemo(() => {
    const list: Array<number | 'ellipsis'> = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) list.push(i);
      return list;
    }
    list.push(1);
    if (safePage > 3) list.push('ellipsis');
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let i = start; i <= end; i++) list.push(i);
    if (safePage < totalPages - 2) list.push('ellipsis');
    list.push(totalPages);
    return list;
  }, [safePage, totalPages]);

  const renderPagination = (compact = false) => {
    if (totalCount <= limit) return null;
    return (
      <div
        className={cn(
          'flex items-center justify-between gap-2 flex-wrap',
          compact
            ? 'pt-3 mt-1 border-t border-[var(--border)]'
            : 'px-4 py-2.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xs'
        )}
      >
        <span className="text-[11px] font-medium text-[var(--muted-foreground)]">
          Showing <strong className="text-[var(--foreground)]">{startRecord}–{endRecord}</strong> of{' '}
          <strong className="text-[var(--foreground)]">{totalCount}</strong>
        </span>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={safePage <= 1 || isLoading}
            onClick={() => setPage(Math.max(1, safePage - 1))}
            className="h-7 px-2 text-[11px] font-semibold rounded-lg gap-0.5 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            {!compact && <span>Prev</span>}
          </Button>

          {pageNumbers.map((num, idx) =>
            num === 'ellipsis' ? (
              <span key={`e-${idx}`} className="px-1 text-[11px] text-[var(--muted-foreground)]">
                …
              </span>
            ) : (
              <button
                key={num}
                type="button"
                onClick={() => setPage(num)}
                disabled={isLoading}
                className={cn(
                  'h-7 min-w-[28px] px-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer',
                  safePage === num
                    ? 'bg-[var(--primary)] text-white shadow-2xs'
                    : 'bg-[var(--background)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                )}
              >
                {num}
              </button>
            )
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={safePage >= totalPages || isLoading}
            onClick={() => setPage(Math.min(totalPages, safePage + 1))}
            className="h-7 px-2 text-[11px] font-semibold rounded-lg gap-0.5 cursor-pointer"
          >
            {!compact && <span>Next</span>}
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-5 text-left select-none pb-8">
      {/* TOP HEADER & VIEW MODE CONTROLS */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--foreground)] flex items-center gap-2.5">
            Guest Profiles &amp; CRM Directory
            <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-[var(--muted)] border border-[var(--border)] text-[var(--muted-foreground)]">
              {totalCount} Total Records
            </span>
          </h1>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            Complete guest stay history, verified KYC documents, tier rewards, and lifetime spend analytics
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* View Layout Toggles */}
          <div className="flex items-center gap-1 bg-[var(--muted)]/70 p-1 rounded-xl border border-[var(--border)] text-xs font-bold">
            <button
              onClick={() => setViewMode('split')}
              className={cn(
                'px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer',
                viewMode === 'split'
                  ? 'bg-[var(--card)] text-[var(--primary)] shadow-xs font-black'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
              title="Split Master-Detail View"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Split CRM</span>
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={cn(
                'px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer',
                viewMode === 'grid'
                  ? 'bg-[var(--card)] text-[var(--primary)] shadow-xs font-black'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
              title="Grid Card View"
            >
              <Grid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={cn(
                'px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer',
                viewMode === 'list'
                  ? 'bg-[var(--card)] text-[var(--primary)] shadow-xs font-black'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              )}
              title="Directory List View"
            >
              <List className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>

          <Button
            size="sm"
            onClick={() => setShowAddGuestModal(true)}
            className="h-9 bg-[var(--primary)] text-white font-bold text-xs rounded-xl px-4 gap-1.5 shadow-md shadow-[var(--primary)]/25 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Guest Profile
          </Button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 1. MASTER-DETAIL SPLIT SCREEN LAYOUT                      */}
      {/* ========================================================= */}
      {viewMode === 'split' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          {/* LEFT COLUMN: GUEST DIRECTORY LIST PANEL */}
          <div
            className={cn(
              'lg:col-span-4 bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 flex flex-col space-y-4 shadow-sm',
              selectedGuest ? 'hidden lg:flex' : 'flex'
            )}
          >
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-extrabold text-[var(--foreground)] tracking-tight">Guests</h2>
                  <p className="text-xs text-[var(--muted-foreground)] font-mono">{totalCount} total</p>
                </div>
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3.5 top-3" />
                <Input
                  placeholder="Search by name or number..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="h-10 pl-9 pr-3 rounded-xl bg-[var(--muted)]/50 border-[var(--border)] text-xs text-[var(--foreground)]"
                />
              </div>

              {/* Tier Pill Filters (loaded dynamically from Settings) */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                <button
                  onClick={() => setTierCode('ALL')}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
                    tierCode === 'ALL'
                      ? 'bg-[var(--primary)] text-white shadow-sm'
                      : 'bg-[var(--muted)]/60 text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]'
                  )}
                >
                  All
                </button>
                {tiers.map(pill => (
                  <button
                    key={pill.tierCode}
                    onClick={() => setTierCode(pill.tierCode)}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
                      tierCode === pill.tierCode
                        ? 'bg-[var(--primary)] text-white shadow-sm'
                        : 'bg-[var(--muted)]/60 text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]'
                    )}
                  >
                    {pill.name}
                  </button>
                ))}
                <button
                  onClick={() => setTierCode('BLACKLIST')}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
                    tierCode === 'BLACKLIST'
                      ? 'bg-[var(--destructive)] text-white shadow-sm'
                      : 'bg-[var(--destructive)]/10 text-[var(--destructive)] hover:bg-[var(--destructive)]/20'
                  )}
                >
                  Blacklisted
                </button>
              </div>
            </div>

            {/* Scrollable Guest List */}
            <div className="overflow-y-auto space-y-2 pr-1 max-h-[340px] sm:max-h-[480px] lg:max-h-[600px]">
              {isLoading ? (
                <GuestListSkeleton count={6} />
              ) : guests.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--muted-foreground)]">
                  No guest profiles found matching query.
                </div>
              ) : (
                guests.map(g => {
                  const isSelected = selectedGuest?.id === g.id;
                  return (
                    <div
                      key={g.id}
                      onClick={() => setSelectedGuestId(g.id)}
                      className={cn(
                        'p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between group',
                        isSelected
                          ? 'bg-[var(--muted)]/80 border-[var(--primary)]/50 shadow-md ring-1 ring-[var(--primary)]/30'
                          : 'bg-[var(--background)]/60 border-[var(--border)] hover:bg-[var(--muted)]/40'
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          aria-label={g.fullName}
                          className="w-10 h-10 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20 shrink-0 flex items-center justify-center text-xs font-bold uppercase"
                        >
                          {(g.fullName || 'G').trim().slice(0, 2)}
                        </div>
                        <div className="min-w-0 leading-tight">
                          <div className="flex items-center gap-1.5">
                            <p className="font-extrabold text-sm text-[var(--foreground)] truncate">
                              {g.fullName}
                            </p>
                            {g.isBlacklisted && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-[var(--destructive)]/15 text-[var(--destructive)] border border-[var(--destructive)]/30 shrink-0">
                                Blacklisted
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--muted-foreground)] font-mono mt-0.5 truncate">
                            <PhoneNumberDisplay value={g.phone} />
                          </p>
                        </div>
                      </div>

                      <ChevronRight
                        className={cn(
                          'w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5',
                          isSelected ? 'text-[var(--primary)]' : 'text-[var(--muted-foreground)]'
                        )}
                      />
                    </div>
                  );
                })
              )}
            </div>

            {renderPagination(true)}
          </div>

          {/* RIGHT COLUMN: GUEST DETAIL VIEW DASHBOARD */}
          <GuestDetailView
            selectedGuest={selectedGuest}
            stays={stays}
            isLoading={isLoading}
            onClose={() => setSelectedGuestId(null)}
            onNewBooking={openNewReservation}
            onOpenFolio={openFolio}
            onUpdateGuest={updateGuest}
            onVerifyKyc={verifyKyc}
            onAddNote={addNote}
            onSetBlacklist={setBlacklist}
          />
        </div>
      )}

      {/* ========================================================= */}
      {/* SHARED SEARCH & TIER FILTER BAR FOR GRID / TABLE VIEWS    */}
      {/* ========================================================= */}
      {viewMode !== 'split' && (
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs">
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3.5 top-2.5" />
            <Input
              placeholder="Search by name or number..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="h-9 pl-9 pr-3 rounded-xl bg-[var(--muted)]/50 border-[var(--border)] text-xs text-[var(--foreground)]"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
            <button
              onClick={() => setTierCode('ALL')}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
                tierCode === 'ALL'
                  ? 'bg-[var(--primary)] text-white shadow-sm'
                  : 'bg-[var(--muted)]/60 text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]'
              )}
            >
              All
            </button>
            {tiers.map(pill => (
              <button
                key={pill.tierCode}
                onClick={() => setTierCode(pill.tierCode)}
                className={cn(
                  'px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
                  tierCode === pill.tierCode
                    ? 'bg-[var(--primary)] text-white shadow-sm'
                    : 'bg-[var(--muted)]/60 text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]'
                )}
              >
                {pill.name}
              </button>
            ))}
            <button
              onClick={() => setTierCode('BLACKLIST')}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
                tierCode === 'BLACKLIST'
                  ? 'bg-[var(--destructive)] text-white shadow-sm'
                  : 'bg-[var(--destructive)]/10 text-[var(--destructive)] hover:bg-[var(--destructive)]/20'
              )}
            >
              Blacklisted
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. GRID VIEW MODE                                         */}
      {/* ========================================================= */}
      {viewMode === 'grid' && (
        <div className="space-y-4">
          <GuestGridView
            guests={guests}
            isLoading={isLoading}
            onSelectGuest={id => {
              setSelectedGuestId(id);
              setViewMode('split');
            }}
            onNewBooking={openNewReservation}
          />
          {renderPagination(false)}
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. TABLE LIST VIEW MODE                                   */}
      {/* ========================================================= */}
      {viewMode === 'list' && (
        <div className="space-y-4">
          <GuestTableView
            guests={guests}
            isLoading={isLoading}
            onSelectGuest={id => {
              setSelectedGuestId(id);
              setViewMode('split');
            }}
            onNewBooking={openNewReservation}
          />
          {renderPagination(false)}
        </div>
      )}

      {/* NEW GUEST PROFILE MODAL */}
      <CreateGuestModal
        isOpen={showAddGuestModal}
        onClose={() => setShowAddGuestModal(false)}
        onSubmit={createGuest}
      />
    </div>
  );
};
