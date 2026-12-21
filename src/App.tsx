import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { trackPageVisit } from './services/analyticsService';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { FavoritesProvider } from './contexts/FavoritesContext';
import { PlatformSettingsProvider } from './contexts/PlatformSettingsContext';
import { CartProvider } from './contexts/CartContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { CurrencyProvider } from './contexts/CurrencyContext';
import { CompareProvider } from './contexts/CompareContext';
import { MainLayout } from './components/layout/MainLayout';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { CyberDefenseGuard } from './components/security/CyberDefenseGuard';
import { HomePage } from './pages/HomePage';

// Route-level code splitting for faster mobile loading on Socotra networks
const ListingsPage = lazy(() =>
  import('./pages/ListingsPage').then((m) => ({ default: m.ListingsPage }))
);
const ListingDetailsPage = lazy(() =>
  import('./pages/ListingDetailsPage').then((m) => ({ default: m.ListingDetailsPage }))
);
const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const AddEditListingPage = lazy(() =>
  import('./pages/AddEditListingPage').then((m) => ({ default: m.AddEditListingPage }))
);
const UserDashboardPage = lazy(() =>
  import('./pages/UserDashboardPage').then((m) => ({ default: m.UserDashboardPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const StoresDirectoryPage = lazy(() =>
  import('./pages/StoresDirectoryPage').then((m) => ({ default: m.StoresDirectoryPage }))
);
const StorePublicPage = lazy(() =>
  import('./pages/StorePublicPage').then((m) => ({ default: m.StorePublicPage }))
);
const CreateEditStorePage = lazy(() =>
  import('./pages/CreateEditStorePage').then((m) => ({ default: m.CreateEditStorePage }))
);
const StoreDashboardPage = lazy(() =>
  import('./pages/StoreDashboardPage').then((m) => ({ default: m.StoreDashboardPage }))
);
const MessagesPage = lazy(() =>
  import('./pages/MessagesPage').then((m) => ({ default: m.MessagesPage }))
);
const SocotraGuidePage = lazy(() =>
  import('./pages/SocotraGuidePage').then((m) => ({ default: m.SocotraGuidePage }))
);
const SocotraMapExplorerPage = lazy(() =>
  import('./pages/SocotraMapExplorerPage').then((m) => ({
    default: m.SocotraMapExplorerPage,
  }))
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/LegalPages').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsPage = lazy(() =>
  import('./pages/LegalPages').then((m) => ({ default: m.TermsPage }))
);
const ContactSupportPage = lazy(() =>
  import('./pages/LegalPages').then((m) => ({ default: m.ContactSupportPage }))
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const MarketsPage = lazy(() =>
  import('./pages/MarketsPage').then((m) => ({ default: m.MarketsPage }))
);
const DownloadAppPage = lazy(() =>
  import('./pages/DownloadAppPage').then((m) => ({ default: m.DownloadAppPage }))
);

const RouteLoadingFallback: React.FC = () => (
  <div className="container-market flex min-h-[50vh] flex-col items-center justify-center gap-3 py-16">
    <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#DCE4DF] border-t-[#123D32]" />
    <p className="text-xs font-bold text-[#616E6A]">جاري تحميل الصفحة...</p>
  </div>
);

const AnimatedRoutes: React.FC = () => {
  const location = useLocation();

  useEffect(() => {
    trackPageVisit(location.pathname);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  return (
    <CyberDefenseGuard>
      <Suspense fallback={<RouteLoadingFallback />}>
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
            <Route element={<MainLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/search" element={<ListingsPage />} />
              <Route path="/section/:sectionType" element={<ListingsPage />} />
              <Route path="/listings/:id" element={<ListingDetailsPage />} />
              <Route path="/stores" element={<StoresDirectoryPage />} />
              <Route path="/store/:slug" element={<StorePublicPage />} />
              <Route path="/map" element={<SocotraMapExplorerPage />} />
              <Route path="/markets" element={<MarketsPage />} />
              <Route path="/app" element={<DownloadAppPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/socotra-guide" element={<SocotraGuidePage />} />
              <Route path="/privacy" element={<PrivacyPolicyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/contact" element={<ContactSupportPage />} />
              <Route path="/auth" element={<AuthPage />} />

              <Route
                path="/listings/new"
                element={
                  <ProtectedRoute>
                    <AddEditListingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/listings/:id/edit"
                element={
                  <ProtectedRoute>
                    <AddEditListingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/stores/new"
                element={
                  <ProtectedRoute>
                    <CreateEditStorePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/stores/:id/edit"
                element={
                  <ProtectedRoute>
                    <CreateEditStorePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/store-dashboard"
                element={
                  <ProtectedRoute>
                    <StoreDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/messages"
                element={
                  <ProtectedRoute>
                    <MessagesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <UserDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requireModerator>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </AnimatePresence>
      </Suspense>
    </CyberDefenseGuard>
  );
};

export const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="user">
      <LanguageProvider>
        <ThemeProvider>
          <CurrencyProvider>
            <BrowserRouter>
              <PlatformSettingsProvider>
                <ToastProvider>
                  <AuthProvider>
                    <FavoritesProvider>
                      <CartProvider>
                        <CompareProvider>
                          <AnimatedRoutes />
                        </CompareProvider>
                      </CartProvider>
                    </FavoritesProvider>
                  </AuthProvider>
                </ToastProvider>
              </PlatformSettingsProvider>
            </BrowserRouter>
          </CurrencyProvider>
        </ThemeProvider>
      </LanguageProvider>
    </MotionConfig>
  );
};

export default App;
