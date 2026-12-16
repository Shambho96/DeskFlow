import type { BookingSource } from '../../types/operations';

export const getBookingSourceBadge = (source?: BookingSource) => {
  switch (source) {
    case 'WALKIN':
      return { label: 'Walk-in', className: 'bg-[var(--primary)]/10 text-[var(--primary)] border-[var(--primary)]/20' };
    case 'DIRECT':
      return { label: 'Direct Call', className: 'bg-[var(--secondary)] text-[var(--secondary-foreground)] border-[var(--border)]' };
    case 'WHATSAPP':
      return { label: 'WhatsApp', className: 'bg-[var(--primary)]/10 text-[var(--primary)] border-[var(--primary)]/20' };
    case 'WEBSITE':
      return { label: 'Website', className: 'bg-[var(--secondary)] text-[var(--secondary-foreground)] border-[var(--border)]' };
    case 'OTHER':
    default:
      return { label: 'Direct Other', className: 'bg-[var(--muted)] text-[var(--muted-foreground)] border-[var(--border)]' };
  }
};
