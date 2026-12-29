import { useLayoutEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import { ScrollControls } from './components/ScrollEffects';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import AdminPage from './pages/AdminPage';
import CatalogPage from './pages/CatalogPage';
import EquipmentDetailPage from './pages/EquipmentDetailPage';
import LoginPage from './pages/LoginPage';
import ManagerPage from './pages/ManagerPage';
import MyBookingsPage from './pages/MyBookingsPage';
import RegisterPage from './pages/RegisterPage';

const RoleRoute = ({ allowedRoles, children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="py-20 text-center text-xs font-bold uppercase tracking-[0.22em] text-slate-400">
        Завантаження...
      </div>
    );
  }

  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
};

const AppLayout = () => {
  const { pathname, hash } = useLocation();
  const isAuthPage = pathname === '/login' || pathname === '/register';

  useLayoutEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, hash]);

  return (
    <div
      className={`relative flex flex-col bg-[#080910] pt-20 text-slate-100 selection:bg-[#B8FF29] selection:text-[#080910] ${
        isAuthPage ? 'h-dvh overflow-hidden' : 'min-h-screen overflow-x-clip'
      }`}
    >
      {!isAuthPage && <ScrollControls />}

      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="animate-pulse-slow absolute -left-40 top-20 h-[420px] w-[420px] rounded-full bg-cyan-500/[0.12] blur-[130px]" />
        <div className="animate-pulse-slow absolute -right-40 top-1/3 h-[460px] w-[460px] rounded-full bg-violet-600/[0.16] blur-[140px]" />
        <div className="absolute bottom-0 left-1/3 h-[340px] w-[340px] rounded-full bg-fuchsia-600/[0.12] blur-[130px]" />
      </div>

      <Navbar />

      <main
        className={`relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 ${
          isAuthPage ? 'flex items-center justify-center py-3' : 'py-10'
        }`}
      >
        <Routes>
          <Route path="/" element={<CatalogPage />} />
          <Route path="/equipment/:id" element={<EquipmentDetailPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/my-bookings" element={<MyBookingsPage />} />
          <Route
            path="/manager"
            element={
              <RoleRoute allowedRoles={['MANAGER', 'ADMIN']}>
                <ManagerPage />
              </RoleRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <RoleRoute allowedRoles={['ADMIN']}>
                <AdminPage />
              </RoleRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer
        className={`relative z-10 border-t border-white/10 bg-[#06070D]/90 ${
          isAuthPage ? 'mt-0 shrink-0' : 'mt-16'
        }`}
      >
        <div
          className={`mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs uppercase tracking-[0.16em] text-slate-500 sm:flex-row sm:px-6 ${
            isAuthPage ? 'py-3.5' : 'py-6'
          }`}
        >
          <span className="font-display text-base font-bold tracking-[0.14em] text-white">
            RENT<span className="text-[#B8FF29]">IFY</span>
          </span>
          <span>Оренда геймінгу, VR, екшн-техніки та енергії</span>
        </div>
      </footer>
    </div>
  );
};

const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ToastProvider>
          <AppLayout />
        </ToastProvider>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
