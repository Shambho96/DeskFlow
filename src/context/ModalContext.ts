import { createContext, useContext } from 'react';
import type { ReservationRecord } from '../types/operations';

export interface PrefillReservationData {
  roomNumber?: string;
  checkIn?: string;
  checkOut?: string;
  guestName?: string;
  phone?: string;
}

export interface ModalContextType {
  isNewReservationOpen: boolean;
  prefillReservation: PrefillReservationData | null;
  editingReservation: ReservationRecord | null;
  openNewReservation: (prefill?: PrefillReservationData) => void;
  openEditReservation: (reservation: ReservationRecord) => void;
  closeNewReservation: () => void;

  isFolioOpen: boolean;
  activeFolioReservation: any | null;
  openFolio: (reservation: any) => void;
  closeFolio: () => void;

  isSearchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;

  isShiftCloseOpen: boolean;
  openShiftClose: () => void;
  closeShiftClose: () => void;
}

export const ModalContext = createContext<ModalContextType | undefined>(undefined);

export const useModal = () => {
  const context = useContext(ModalContext);
  if (!context) {
    throw new Error('useModal must be used within a ModalProvider');
  }
  return context;
};
