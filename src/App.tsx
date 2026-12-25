import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeProvider';
import { HotelProvider } from './context/HotelProvider';
import { ModalProvider } from './context/ModalProvider';

import { LoginPage } from './pages/LoginPage';
import { AppShell } from './layouts/AppShell';
import { LogoLoader } from './components/ui/LogoLoader';
import { Toaster } from './components/ui/Sonner';

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage }))
);

const PublicBookingPage = lazy(() =>
  import('./pages/PublicBookingPage').then(m => ({ default: m.PublicBookingPage }))
);
const GuestRegistrationPage = lazy(() =>
  import('./pages/GuestRegistrationPage').then(m => ({ default: m.GuestRegistrationPage }))
);
const OperationsPage = lazy(() =>
  import('./pages/OperationsPage').then(m => ({ default: m.OperationsPage }))
);
const NightAuditPage = lazy(() =>
  import('./pages/NightAuditPage').then(m => ({ default: m.NightAuditPage }))
);
const RoomsPage = lazy(() =>
  import('./pages/RoomsPage').then(m => ({ default: m.RoomsPage }))
);
const GuestsPage = lazy(() =>
  import('./pages/GuestsPage').then(m => ({ default: m.GuestsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then(m => ({ default: m.SettingsPage }))
);
const ReportingPage = lazy(() =>
  import('./pages/ReportingPage').then(m => ({ default: m.ReportingPage }))
);
const PosTerminalPage = lazy(() =>
  import('./pages/pos/PosTerminalPage').then(m => ({ default: m.PosTerminalPage }))
);
const KitchenKdsPage = lazy(() =>
  import('./pages/pos/KitchenKdsPage').then(m => ({ default: m.KitchenKdsPage }))
);
const TablesManagementPage = lazy(() =>
  import('./pages/pos/TablesManagementPage').then(m => ({ default: m.TablesManagementPage }))
);
const MenuManagementPage = lazy(() =>
  import('./pages/pos/MenuManagementPage').then(m => ({ default: m.MenuManagementPage }))
);
const FoodHistoryPage = lazy(() =>
  import('./pages/pos/FoodHistoryPage').then(m => ({ default: m.FoodHistoryPage }))
);
const GuestSelfOrderPage = lazy(() =>
  import('./pages/pos/GuestSelfOrderPage').then(m => ({ default: m.GuestSelfOrderPage }))
);

const RouteFallback: React.FC = () => <LogoLoader fullScreen />;

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <HotelProvider>
        <ModalProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
              {/* Root redirects directly to dashboard (which redirects to /login if unauthenticated) */}
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/book" element={<PublicBookingPage />} />
              <Route path="/book/:hotelId" element={<PublicBookingPage />} />
              <Route path="/guest-checkin/:token" element={<GuestRegistrationPage />} />

              {/* Guest Self-Ordering via In-Room QR or WhatsApp Link */}
              <Route path="/order" element={<GuestSelfOrderPage />} />
              <Route path="/order/:outletId" element={<GuestSelfOrderPage />} />
              <Route path="/guest-order/:token" element={<GuestSelfOrderPage />} />

              {/* Protected App Shell (Root-level clean URLs: /dashboard, /operations, etc.) */}
              <Route element={<AppShell />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/operations" element={<OperationsPage />} />
                <Route path="/night-audit" element={<NightAuditPage />} />
                <Route path="/rooms" element={<RoomsPage />} />
                <Route path="/guests" element={<GuestsPage />} />
                <Route path="/pos" element={<PosTerminalPage />} />
                <Route path="/kds" element={<KitchenKdsPage />} />
                <Route path="/pos/tables" element={<TablesManagementPage />} />
                <Route path="/pos/menu" element={<MenuManagementPage />} />
                <Route path="/pos/history" element={<FoodHistoryPage />} />
                <Route path="/reports" element={<ReportingPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>

              {/* Legacy /app/* redirect & Fallback */}
              <Route path="/app/*" element={<Navigate to="/dashboard" replace />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
            </Suspense>
          </BrowserRouter>
          <Toaster />
        </ModalProvider>
      </HotelProvider>
    </ThemeProvider>
  );
};

export default App;
