import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import { AuthPage } from './pages/AuthPage';
import { CafeStaffDashboard } from './pages/CafeStaffDashboard';
import { CounterDashboard } from './pages/CounterDashboard';
import { CustomerApp } from './pages/CustomerApp';
import { OwnerDashboard } from './pages/OwnerDashboard';
import { SubOwnerDashboard } from './pages/SubOwnerDashboard';
import { SplashScreen } from './components/SplashScreen';

const SPLASH_DURATION_MS = 1300;
const SPLASH_FADE_MS = 300;

function RoleAwareHomeRoute() {
  const { user, profile, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/auth" replace />;

  if (profile?.role === 'owner') {
    return <OwnerDashboard />;
  }
  if (profile?.role === 'sub_owner') {
    return <SubOwnerDashboard />;
  }
  if (profile?.role === 'cafe_staff') {
    return <CafeStaffDashboard />;
  }
  if (profile?.role === 'staff' || profile?.role === 'admin') {
    return <CounterDashboard />;
  }
  return <CustomerApp />;
}

function PublicAuthRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <AuthPage />;
}

function AppSplashOverlay() {
  const { loading } = useAuth();
  const [minDurationElapsed, setMinDurationElapsed] = useState(false);
  const [unmounted, setUnmounted] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMinDurationElapsed(true);
    }, SPLASH_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const readyToExit = minDurationElapsed && !loading;

  useEffect(() => {
    if (!readyToExit) return;
    const fadeTimer = window.setTimeout(() => {
      setUnmounted(true);
    }, SPLASH_FADE_MS);
    return () => window.clearTimeout(fadeTimer);
  }, [readyToExit]);

  if (unmounted) return null;
  return <SplashScreen exiting={readyToExit} />;
}

export function App() {
  return (
    <AuthProvider>
      <AppSplashOverlay />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RoleAwareHomeRoute />} />
          <Route path="/auth" element={<PublicAuthRoute />} />
          <Route path="/counter" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
