import { useEffect } from 'react';
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { LanguageProvider } from '@/lib/LanguageContext';
import { applyTheme } from '@/lib/theme';
import { SEO } from '@/components/SEO';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Landing from './pages/Landing';
import Home from './pages/Home';
import Racion from './pages/Racion';
import Exercises from './pages/Exercises';
import Steps from './pages/Steps';
import Measurements from './pages/Measurements';
import MeasurementDetail from './pages/MeasurementDetail';
import Settings from './pages/Settings';
import Operations from './pages/Operations';
import Pilot, { pilotPreviewEnabled } from './pages/Pilot';

const AuthenticatedApp = () => {
  const { user, isLoadingAuth, isLoadingPublicSettings, authError } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-[#f7f6f0] text-[#23372d]">
        <div className="w-8 h-8 border-4 border-[#dce4d9] border-t-[#294d3a] rounded-full animate-spin" role="status" aria-label="Loading"></div><p className="text-sm">Vitality Tracker</p>
      </div>
    );
  }

  // If not authenticated, show landing/login/register
  if (!user) {
    return (
      <Routes>
        {pilotPreviewEnabled && <Route path="/pilot" element={<Pilot />} />}
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  // Handle authentication errors
  if (authError?.type === 'user_not_registered') {
    return <UserNotRegisteredError />;
  }

  // Render the main app
  return (
    <Routes>
      {pilotPreviewEnabled && <Route path="/pilot" element={<Pilot />} />}
      <Route path="/operations" element={<Operations />} />
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route path="/register" element={<Navigate to="/" replace />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/racion" element={<Racion />} />
        <Route path="/exercises" element={<Exercises />} />
        <Route path="/steps" element={<Steps />} />
        <Route path="/measurements" element={<Measurements />} />
        <Route path="/measurements/:type" element={<MeasurementDetail />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<PageNotFound />} />
      </Route>
    </Routes>
  );
};


function App() {
  useEffect(() => {
    applyTheme(localStorage.getItem("theme") || "light");
  }, []);

  return (
    <AuthProvider>
      <LanguageProvider>
        <SEO />
        <QueryClientProvider client={queryClientInstance}>
          <Router>
            <AuthenticatedApp />
          </Router>
          <Toaster />
        </QueryClientProvider>
      </LanguageProvider>
    </AuthProvider>
  )
}

export default App