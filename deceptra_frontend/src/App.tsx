import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, Link } from 'react-router-dom';
import { ToastProvider } from './components/common/Toast';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/authContextStore';
import { SignInModal } from './components/landing/SignInModal';
import { LandingPage } from './pages/LandingPage';
import { BrandLogo } from './components/common/BrandLogo';
import { AppPreloader } from './components/common/AppPreloader';
import { GreenCursorGlitter } from './components/common/GreenCursorGlitter';
import { OrangeBotChatbot } from './components/common/OrangeBotChatbot';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Lock, ArrowLeft, ArrowRight } from 'lucide-react';

const DashboardLayout = lazy(() =>
  import('./components/dashboard/DashboardLayout').then((m) => ({ default: m.DashboardLayout }))
);
const OverviewView = lazy(() =>
  import('./components/dashboard/OverviewView').then((m) => ({ default: m.OverviewView }))
);
const MediaAnalysisView = lazy(() =>
  import('./components/dashboard/MediaAnalysisView').then((m) => ({ default: m.MediaAnalysisView }))
);
const ScamDetectionView = lazy(() =>
  import('./components/dashboard/ScamDetectionView').then((m) => ({ default: m.ScamDetectionView }))
);
const AnalysisHistoryView = lazy(() =>
  import('./components/dashboard/AnalysisHistoryView').then((m) => ({ default: m.AnalysisHistoryView }))
);
const ReportsView = lazy(() =>
  import('./components/dashboard/ReportsView').then((m) => ({ default: m.ReportsView }))
);
const MethodologyView = lazy(() =>
  import('./components/dashboard/MethodologyView').then((m) => ({ default: m.MethodologyView }))
);
const SettingsView = lazy(() =>
  import('./components/dashboard/SettingsView').then((m) => ({ default: m.SettingsView }))
);

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
};

/**
 * Strictly enforces authentication before rendering any /dashboard view.
 * Prevents viewing the Dashboard UI via direct URL navigation or links when signed out.
 */
const ProtectedDashboardRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, openSignIn } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#F7F7F4] flex items-center justify-center font-mono text-xs text-[#141513]">
        VERIFYING AUTHENTICATION SESSION...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[100dvh] bg-paper-grain flex items-center justify-center p-4 font-sans">
        <div className="max-w-md w-full bg-white border-[1.5px] border-[#141513] rounded-[6px] p-8 text-center shadow-[8px_8px_0px_rgba(20,21,19,0.12)] space-y-5">
          <div className="flex justify-center">
            <BrandLogo size="md" theme="light" />
          </div>

          <div className="w-12 h-12 rounded-[4px] bg-[#D4FA37] border border-[#141513] text-[#141513] flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>

          <div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#141513]">
              Dashboard Access <span className="lime-highlight">Protected</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#4A4D46] mt-2 leading-relaxed">
              Please sign in with Google or your Email account to enter the DECEPTRA AI Forensic Dashboard.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 pt-2">
            <button
              onClick={() =>
                openSignIn(
                  location.pathname + location.search,
                  'Sign in with Google or Email to unlock the Dashboard portal.'
                )
              }
              className="w-full min-h-[44px] py-2.5 px-4 rounded-[4px] bg-[#141513] hover:bg-[#292B27] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <span>Sign In / Continue with Google</span>
              <ArrowRight className="w-4 h-4 text-[#D4FA37]" />
            </button>

            <Link
              to="/"
              className="w-full min-h-[44px] py-2.5 px-4 rounded-[4px] bg-white hover:bg-[#EFEFE9] border border-[#D4D6D0] text-xs font-semibold text-[#141513] flex items-center justify-center gap-2 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Public Website</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <GreenCursorGlitter />
            <AppPreloader />
            <ScrollToTop />
            <SignInModal />
            <OrangeBotChatbot />
            <Routes>
            {/* Experience One: Public Landing Website */}
            <Route path="/" element={<LandingPage />} />

            {/* Experience Two: Strictly Protected Application Dashboard Shell */}
            <Route
              path="/dashboard"
              element={
                <ProtectedDashboardRoute>
                  <Suspense
                    fallback={
                      <div className="min-h-[100dvh] bg-[#F4F4EF] flex items-center justify-center font-mono text-xs text-[#141513]">
                        LOADING FORENSIC WORKSPACE...
                      </div>
                    }
                  >
                    <DashboardLayout />
                  </Suspense>
                </ProtectedDashboardRoute>
              }
            >
              <Route index element={<OverviewView />} />
              <Route path="media" element={<MediaAnalysisView />} />
              <Route path="scam" element={<ScamDetectionView />} />
              <Route path="history" element={<AnalysisHistoryView />} />
              <Route path="reports" element={<ReportsView />} />
              <Route path="methodology" element={<MethodologyView />} />
              <Route path="settings" element={<SettingsView />} />
            </Route>

            {/* Catch-all */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
