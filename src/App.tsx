import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import { AuthPage } from './pages/AuthPage';
import { CafeStaffDashboard } from './pages/CafeStaffDashboard';
import { CounterDashboard } from './pages/CounterDashboard';
import { CustomerApp } from './pages/CustomerApp';
import { OwnerDashboard } from './pages/OwnerDashboard';
import { SubOwnerDashboard } from './pages/SubOwnerDashboard';
import { BilingualLabel } from './components/BilingualLabel';

function FullScreenLoader() {
  return (
    <div className="min-h-dvh bg-[#0B0E14] text-white flex flex-col items-center justify-center gap-4 px-4 pt-safe-page pb-safe-page">
      <img
        src="/logo.png"
        alt="Carz"
        className="h-[68px] w-auto object-contain select-none"
      />
      <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
      <BilingualLabel
        ar="جاري التحميل..."
        en="Loading Carz..."
        size="sm"
        align="center"
      />
    </div>
  );
}

function RoleAwareHomeRoute() {
  const { user, profile, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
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
  if (loading) return <FullScreenLoader />;
  if (user) return <Navigate to="/" replace />;
  return <AuthPage />;
}

export function App() {
  return (
    <AuthProvider>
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
