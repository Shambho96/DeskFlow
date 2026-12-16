import { ArrowRight, Phone, Search, X, Loader2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useOperationsReservationsPage } from '../../hooks/useOperations';
import { useModal } from '../../context/ModalContext';
import { cn } from '../../lib/utils';
import { Badge } from '../ui/Badge';
import { Dialog, DialogContent } from '../ui/Dialog';
import { PhoneNumberDisplay } from '../ui/PhoneNumberDisplay';

export const FastSearchModal: React.FC = () => {
  const { isSearchOpen, closeSearch, openFolio } = useModal();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'CHECKED_IN' | 'RESERVED' | 'CHECKED_OUT'>('ALL');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [prevSearchOpen, setPrevSearchOpen] = useState(isSearchOpen);
  const inputRef = useRef<HTMLInputElement>(null);

  if (isSearchOpen !== prevSearchOpen) {
    setPrevSearchOpen(isSearchOpen);
    if (isSearchOpen) {
      setQuery('');
      setDebouncedQuery('');
      setSelectedIndex(0);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (isSearchOpen) {
      const timer = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(timer);
    }
  }, [isSearchOpen]);

  // Live PostgreSQL-backed search (BUG-19: replaces stale mock HotelProvider.reservations)
  const { reservations: filteredReservations, isLoading } = useOperationsReservationsPage({
    enabled: isSearchOpen,
    statusFilter: activeFilter,
    search: debouncedQuery,
    page: 1,
    pageSize: 20,
  });

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev < filteredReservations.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev > 0 ? prev - 1 : Math.max(0, filteredReservations.length - 1)));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredReservations[selectedIndex];
      if (target) {
        closeSearch();
        openFolio(target);
      }
    }
  };

  return (
    <Dialog open={isSearchOpen} onOpenChange={open => !open && closeSearch()}>
      <DialogContent className="max-w-xl w-[92vw] sm:w-full bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)] p-0 overflow-hidden shadow-2xl rounded-2xl top-[50%] translate-y-[-50%] my-0">
        {/* SEARCH INPUT BAR */}
        <div className="p-4 pr-14 border-b border-[var(--border)] bg-[var(--background)] space-y-3">
          <div className="flex items-center gap-3">
            {isLoading ? (
              <Loader2 className="w-5 h-5 text-[var(--primary)] animate-spin shrink-0" />
            ) : (
              <Search className="w-5 h-5 text-[var(--primary)] shrink-0" />
            )}
            <input
              ref={inputRef}
              type="text"
              placeholder="Search live bookings by Guest Name, Phone, Room #, or Code..."
              value={query}
              onChange={e => {
                setQuery(e.target.value);
                setSelectedIndex(0);
              }}
              onKeyDown={handleKeyDown}
              className="w-full bg-transparent border-0 text-sm font-semibold focus:outline-none text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] shadow-2xs hover:bg-[var(--muted)] hover:border-[var(--foreground)]/30 transition-colors cursor-pointer shrink-0"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <kbd className="hidden sm:inline-flex text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--muted)] border border-[var(--border)] text-[var(--muted-foreground)]">
              ESC
            </kbd>
          </div>

          {/* QUICK FILTER PILLS */}
          <div className="flex items-center gap-1.5 text-xs pt-1">
            {(
              [
                { id: 'ALL', label: 'All Bookings' },
                { id: 'CHECKED_IN', label: 'In-House' },
                { id: 'RESERVED', label: 'Reserved' },
                { id: 'CHECKED_OUT', label: 'Checked Out' },
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveFilter(tab.id);
                  setSelectedIndex(0);
                }}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer',
                  activeFilter === tab.id
                    ? 'bg-[var(--primary)] text-white shadow-xs'
                    : 'bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--accent)]'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* RESULTS LIST */}
        <div className="p-2 max-h-[55vh] overflow-y-auto space-y-1 text-left">
          {isLoading && filteredReservations.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Loader2 className="w-6 h-6 text-[var(--primary)] animate-spin mx-auto" />
              <p className="text-xs text-[var(--muted-foreground)]">Searching reservations...</p>
            </div>
          ) : filteredReservations.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Search className="w-8 h-8 text-[var(--muted-foreground)] mx-auto opacity-40" />
              <p className="text-xs font-bold text-[var(--foreground)]">No matching bookings found</p>
              <p className="text-[11px] text-[var(--muted-foreground)]">
                Try searching for a room number, guest name, phone number, or booking code.
              </p>
            </div>
          ) : (
            filteredReservations.map((res, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={res.id}
                  onClick={() => {
                    closeSearch();
                    openFolio(res);
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={cn(
                    'p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between group select-none',
                    isSelected
                      ? 'bg-[var(--primary)]/10 border-[var(--primary)] ring-1 ring-[var(--primary)]/30 shadow-xs'
                      : 'bg-transparent border-transparent hover:bg-[var(--muted)]/50'
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[var(--primary)]/15 text-[var(--primary)] border border-[var(--primary)]/30 flex items-center justify-center font-extrabold text-xs shrink-0 font-mono shadow-xs">
                      {res.roomNumber ? `#${res.roomNumber}` : 'TBD'}
                    </div>
                    <div className="text-left">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
                          {res.guest.fullName}
                        </p>
                        <span className="text-[10px] font-mono text-[var(--muted-foreground)] font-semibold">
                          ({res.reservationCode})
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--muted-foreground)] flex items-center gap-2 mt-0.5 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3 text-[var(--primary)]" />
                          <PhoneNumberDisplay value={res.guest.phone} />
                        </span>
                        <span>•</span>
                        <span>{res.categoryName}</span>
                        <span>•</span>
                        <span className="font-mono">
                          {res.checkInDate} to {res.checkOutDate}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <Badge
                      variant={
                        res.status === 'CHECKED_IN'
                          ? 'clean'
                          : res.status === 'RESERVED'
                            ? 'progress'
                            : 'dirty'
                      }
                      className="text-[10px] uppercase font-bold"
                    >
                      {res.status === 'CHECKED_IN'
                        ? 'In-House'
                        : res.status === 'RESERVED'
                          ? 'Reserved'
                          : res.status}
                    </Badge>
                    <ArrowRight
                      className={cn(
                        'w-4 h-4 transition-transform',
                        isSelected
                          ? 'text-[var(--primary)] translate-x-1'
                          : 'text-[var(--muted-foreground)]'
                      )}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* FOOTER */}
        <div className="px-4 py-2.5 bg-[var(--muted)]/60 border-t border-[var(--border)] flex items-center justify-between text-[11px] text-[var(--muted-foreground)]">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 font-mono">
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--card)] border border-[var(--border)] font-bold text-[10px]">
                ↑↓
              </kbd>{' '}
              Navigate
            </span>
            <span className="flex items-center gap-1 font-mono">
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--card)] border border-[var(--border)] font-bold text-[10px]">
                ↵
              </kbd>{' '}
              Open Folio
            </span>
          </div>

          <span className="font-semibold text-[10px] text-[var(--foreground)]">
            {filteredReservations.length} live result{filteredReservations.length !== 1 ? 's' : ''}
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
};
