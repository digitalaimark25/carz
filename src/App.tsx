import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import { AuthPage } from './pages/AuthPage';
import { CustomerApp } from './pages/CustomerApp';

// Lazy-load role-specific staff & owner dashboards so initial mobile boot is fast
const OwnerDashboard = lazy(() =>
  import('./pages/OwnerDashboard').then((m) => ({ default: m.OwnerDashboard }))
);
const SubOwnerDashboard = lazy(() =>
  import('./pages/SubOwnerDashboard').then((m) => ({ default: m.SubOwnerDashboard }))
);
const CafeStaffDashboard = lazy(() =>
  import('./pages/CafeStaffDashboard').then((m) => ({ default: m.CafeStaffDashboard }))
);
const CounterDashboard = lazy(() =>
  import('./pages/CounterDashboard').then((m) => ({ default: m.CounterDashboard }))
);
const WelcomePage = lazy(() =>
  import('./pages/WelcomePage').then((m) => ({ default: m.WelcomePage }))
);

const SPLASH_TOTAL_MS = 1300;
const SPLASH_FADE_MS = 280;

declare global {
  interface Window {
    __CARZ_SPLASH_START__?: number;
  }
}

function isWelcomePath(pathname: string): boolean {
  return /^\/welcome(\/|$)/i.test(pathname);
}

function RouteFallback() {
  return <div className="app-viewport bg-[#0B0E14]" />;
}

function RoleAwareHomeRoute() {
  const { user, profile, loading } = useAuth();
  if (loading) return <RouteFallback />;
  if (!user) return <Navigate to="/auth" replace />;

  if (profile?.role === 'owner') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <OwnerDashboard />
      </Suspense>
    );
  }
  if (profile?.role === 'sub_owner') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <SubOwnerDashboard />
      </Suspense>
    );
  }
  if (profile?.role === 'cafe_staff') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <CafeStaffDashboard />
      </Suspense>
    );
  }
  if (profile?.role === 'staff' || profile?.role === 'admin') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <CounterDashboard />
      </Suspense>
    );
  }
  return <CustomerApp />;
}

function PublicAuthRoute() {
  const { user, loading } = useAuth();
  if (loading) return <RouteFallback />;
  if (user) return <Navigate to="/" replace />;
  return <AuthPage />;
}

function BootSplashController() {
  const { loading } = useAuth();

  useEffect(() => {
    if (loading) return;

    const el = document.getElementById('carz-boot-splash');
    if (!el) return;

    const startedAt =
      typeof window.__CARZ_SPLASH_START__ === 'number'
        ? window.__CARZ_SPLASH_START__
        : 0;
    const elapsed = performance.now() - startedAt;
    const remaining = Math.max(0, SPLASH_TOTAL_MS - elapsed);

    let removeTimer: number | undefined;
    const exitTimer = window.setTimeout(() => {
      el.classList.add('carz-boot-exit');
      removeTimer = window.setTimeout(() => {
        el.remove();
      }, SPLASH_FADE_MS);
    }, remaining);

    return () => {
      window.clearTimeout(exitTimer);
      if (removeTimer !== undefined) window.clearTimeout(removeTimer);
    };
  }, [loading]);

  return null;
}

function StandaloneWelcomeShell() {
  useEffect(() => {
    const el = document.getElementById('carz-boot-splash');
    if (el) el.remove();
  }, []);

  return (
    <Suspense fallback={<RouteFallback />}>
      <WelcomePage />
    </Suspense>
  );
}

function AppShell() {
  const { pathname } = useLocation();

  // Render /welcome immediately as a standalone public page with zero Auth/Splash/PWA wrapper
  if (isWelcomePath(pathname)) {
    return <StandaloneWelcomeShell />;
  }

  return (
    <AuthProvider>
      <BootSplashController />
      <PWAInstallBanner />
      <Routes>
        <Route path="/" element={<RoleAwareHomeRoute />} />
        <Route path="/auth" element={<PublicAuthRoute />} />
        <Route path="/counter" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}

export default App;
