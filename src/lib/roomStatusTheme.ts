export type RoomVisualStatus =
  | 'AVAILABLE'
  | 'RESERVED'
  | 'OCCUPIED'
  | 'CLEANING'
  | 'MAINTENANCE'
  | 'OVERSTAY';

export interface RoomStatusTheme {
  border: string;
  bg: string;
  badge: string;
  dot: string;
  label: string;
  accentText: string;
}

export const SHARED_ROOM_BADGE_CLASS =
  'bg-[var(--accent)] text-[var(--accent-foreground)] border border-[var(--accent-foreground)]/20';

export function getRoomStatusTheme(status: RoomVisualStatus): RoomStatusTheme {
  switch (status) {
    case 'AVAILABLE':
      return {
        border:
          'border-[var(--border)] border-l-4 border-l-[var(--chart-1)] hover:border-[var(--chart-1)]/55',
        bg: 'bg-[var(--card)]',
        badge:
          'bg-[var(--chart-1)]/15 text-[var(--chart-1)] border-[var(--chart-1)]/35',
        dot: 'bg-[var(--chart-1)]',
        label: 'Available',
        accentText: 'text-[var(--chart-1)]',
      };
    case 'RESERVED':
      return {
        border:
          'border-[var(--border)] border-l-4 border-l-[var(--chart-4)] hover:border-[var(--chart-4)]/55',
        bg: 'bg-[var(--card)]',
        badge:
          'bg-[var(--chart-4)]/15 text-[var(--chart-4)] border-[var(--chart-4)]/35',
        dot: 'bg-[var(--chart-4)]',
        label: 'Reserved',
        accentText: 'text-[var(--chart-4)]',
      };
    case 'CLEANING':
      return {
        border:
          'border-[var(--border)] border-l-4 border-l-[var(--chart-3)] hover:border-[var(--chart-3)]/55',
        bg: 'bg-[var(--card)]',
        badge:
          'bg-[var(--chart-3)]/15 text-[var(--chart-3)] border-[var(--chart-3)]/35',
        dot: 'bg-[var(--chart-3)]',
        label: 'Cleaning',
        accentText: 'text-[var(--chart-3)]',
      };
    case 'OVERSTAY':
      return {
        border:
          'border-[var(--border)] border-l-4 border-l-[var(--destructive)] hover:border-[var(--destructive)]/65',
        bg: 'bg-[var(--card)]',
        badge:
          'bg-[var(--destructive)] text-[var(--destructive-foreground)] border-[var(--destructive)]',
        dot: 'bg-[var(--destructive)]',
        label: 'Overstay',
        accentText: 'text-[var(--destructive)]',
      };
    case 'OCCUPIED':
      return {
        border:
          'border-[var(--border)] border-l-4 border-l-[var(--primary)] hover:border-[var(--primary)]/55',
        bg: 'bg-[var(--card)]',
        badge:
          'bg-[var(--primary)]/15 text-[var(--primary)] border-[var(--primary)]/35',
        dot: 'bg-[var(--primary)]',
        label: 'Occupied',
        accentText: 'text-[var(--primary)]',
      };
    case 'MAINTENANCE':
    default:
      return {
        border:
          'border-[var(--border)] border-l-4 border-l-[var(--destructive)] hover:border-[var(--destructive)]/55',
        bg: 'bg-[var(--card)]',
        badge:
          'bg-[var(--destructive)]/15 text-[var(--destructive)] border-[var(--destructive)]/35',
        dot: 'bg-[var(--destructive)]',
        label: 'Maintenance',
        accentText: 'text-[var(--destructive)]',
      };
  }
}
