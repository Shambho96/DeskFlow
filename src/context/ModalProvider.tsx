import React, { useState } from 'react';
import type { ReservationRecord } from '../types/operations';
import { ModalContext, type PrefillReservationData } from './ModalContext';

export const ModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isNewReservationOpen, setIsNewReservationOpen] = useState(false);
  const [prefillReservation, setPrefillReservation] = useState<PrefillReservationData | null>(null);
  const [editingReservation, setEditingReservation] = useState<ReservationRecord | null>(null);

  const [isFolioOpen, setIsFolioOpen] = useState(false);
  const [activeFolioReservation, setActiveFolioReservation] = useState<any | null>(null);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isShiftCloseOpen, setIsShiftCloseOpen] = useState(false);

  const openNewReservation = (prefill?: PrefillReservationData) => {
    setEditingReservation(null);
    if (prefill) setPrefillReservation(prefill);
    else setPrefillReservation(null);
    setIsNewReservationOpen(true);
  };

  const openEditReservation = (reservation: ReservationRecord) => {
    setPrefillReservation(null);
    setEditingReservation(reservation);
    setIsNewReservationOpen(true);
  };

  const closeNewReservation = () => {
    setIsNewReservationOpen(false);
    setPrefillReservation(null);
    setEditingReservation(null);
  };

  const openFolio = (reservation: any) => {
    setActiveFolioReservation(reservation);
    setIsFolioOpen(true);
  };

  const closeFolio = () => {
    setIsFolioOpen(false);
    setActiveFolioReservation(null);
  };

  const openSearch = () => setIsSearchOpen(true);
  const closeSearch = () => setIsSearchOpen(false);

  const openShiftClose = () => setIsShiftCloseOpen(true);
  const closeShiftClose = () => setIsShiftCloseOpen(false);

  return (
    <ModalContext.Provider
      value={{
        isNewReservationOpen,
        prefillReservation,
        editingReservation,
        openNewReservation,
        openEditReservation,
        closeNewReservation,
        isFolioOpen,
        activeFolioReservation,
        openFolio,
        closeFolio,
        isSearchOpen,
        openSearch,
        closeSearch,
        isShiftCloseOpen,
        openShiftClose,
        closeShiftClose,
      }}
    >
      {children}
    </ModalContext.Provider>
  );
};
