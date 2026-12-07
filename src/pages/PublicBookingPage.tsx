import React from 'react';
import { useParams } from 'react-router-dom';
import { Building2, PhoneCall, AlertTriangle } from 'lucide-react';

/**
 * BUG-05 Mitigation:
 * The previous PublicBookingPage used hardcoded mock rooms/rates ($180, 2026-09-25) and wrote
 * bookings only to ephemeral React state without backend persistence.
 * Until a dedicated, rate-limited public reservation backend endpoint is approved and implemented,
 * this page is safely disabled so guests are never given false booking confirmations.
 */
export const PublicBookingPage: React.FC = () => {
  const { hotelId } = useParams<{ hotelId?: string }>();

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] font-sans antialiased flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-3xl shadow-2xl p-7 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--muted)] text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
            <Building2 className="w-3.5 h-3.5" />
            <span>{hotelId ? `Property #${hotelId}` : 'DeskFloow Direct Booking'}</span>
          </div>
          <h1 className="text-xl font-extrabold text-[var(--foreground)]">
            Online Self-Booking Unavailable
          </h1>
          <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
            Direct guest self-booking through this public link is currently disabled while live inventory
            synchronization is being configured. No reservation has been created.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--muted)]/50 border border-[var(--border)] text-xs text-[var(--foreground)] flex items-start gap-2.5 text-left">
          <PhoneCall className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Need to book a room?</p>
            <p className="text-[var(--muted-foreground)] mt-0.5">
              Please contact the hotel front desk directly so staff can check real-time availability
              and confirm your reservation in the PMS.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 pt-2">
          <img
            src="/deskfloow-logo.png"
            alt="DeskFloow"
            className="w-4 h-4 object-contain rounded-xs"
          />
          <span className="text-[10px] text-[var(--muted-foreground)] font-semibold tracking-wider uppercase">
            Powered by DeskFloow PMS
          </span>
        </div>
      </div>
    </div>
  );
};
