import React, { Suspense, lazy } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { HeaderNav } from '../components/navigation/HeaderNav';
import { LogoLoader } from '../components/ui/LogoLoader';
import { useUser } from '../hooks/useUser';

const NewReservationModal = lazy(() =>
  import('../components/modals/NewReservationModal').then(m => ({ default: m.NewReservationModal }))
);
const FolioModal = lazy(() =>
  import('../components/modals/FolioModal').then(m => ({ default: m.FolioModal }))
);
const FastSearchModal = lazy(() =>
  import('../components/modals/FastSearchModal').then(m => ({ default: m.FastSearchModal }))
);
const ShiftCloseModal = lazy(() =>
  import('../components/modals/ShiftCloseModal').then(m => ({ default: m.ShiftCloseModal }))
);

export const AppShell: React.FC = () => {
  const { user, loading } = useUser();

  // Cold boot loader: ONLY displayed on very first page load before any user data exists
  if (loading && !user) {
    return <LogoLoader fullScreen />;
  }

  // If no active user session, redirect to login cleanly
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen w-full flex flex-col bg-[var(--background)] text-[var(--foreground)] selection:bg-[var(--primary)] selection:text-[var(--primary-foreground)]">
      {/* ── TOP HEADER NAVIGATION (Sleek, Minimalist, Reference-Aligned) ── */}
      <HeaderNav />

      {/* ── FULL-WIDTH SPACIOUS WORKSPACE ── */}
      <main className="flex-1 w-full overflow-y-auto">
        <div className="w-full max-w-[1720px] mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
          <Outlet />
        </div>
      </main>

      {/* ── GLOBAL MODALS & OVERLAYS ── */}
      <Suspense fallback={null}>
        <NewReservationModal />
        <FolioModal />
        <FastSearchModal />
        <ShiftCloseModal />
      </Suspense>
    </div>
  );
};
