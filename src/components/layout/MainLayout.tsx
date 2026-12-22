import React, { Suspense, lazy } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { SocotraPulseBar } from './SocotraPulseBar';
import { Footer } from './Footer';
import { MobileBottomNav } from './MobileBottomNav';
import { SetupBanner } from './SetupBanner';
import { SectionsDrawerProvider } from './SectionsDrawer';
import { InstallPwaBanner } from '../ui/InstallPwaBanner';
import { WelcomeOnboarding } from '../onboarding/WelcomeOnboarding';
import { CompareTrayAndModal } from '../listings/CompareTrayAndModal';
import { usePlatformSettings } from '../../contexts/PlatformSettingsContext';

// Defer secondary overlay widgets so initial page load & paint are lightning fast
const LazyFloatingSupportChat = lazy(() =>
  import('../chat/FloatingSupportChat').then((m) => ({
    default: m.FloatingSupportChat,
  }))
);
const LazyCartDrawer = lazy(() =>
  import('../cart/CartDrawer').then((m) => ({ default: m.CartDrawer }))
);

export const MainLayout: React.FC = () => {
  const { homeContent } = usePlatformSettings();
  const location = useLocation();
  const isHomeRoute = location.pathname === '/';

  return (
    <SectionsDrawerProvider>
      <div className="flex min-h-screen flex-col bg-[#F5F9F5] text-[#162720]">
        <SetupBanner />
        <div className={isHomeRoute ? 'hidden lg:block' : undefined}>
          <SocotraPulseBar />
        </div>
        {homeContent.announcement_banner && (
          <div className="bg-[#E9A83A] px-4 py-2 text-center text-xs font-extrabold text-[#123D32] sm:text-sm">
            {homeContent.announcement_banner}
          </div>
        )}
        <div className={isHomeRoute ? 'hidden lg:block' : undefined}>
          <Header />
        </div>
        <main className="flex-1">
          <Outlet />
        </main>
        <Footer />
        <MobileBottomNav />
        <CompareTrayAndModal />
        <Suspense fallback={null}>
          <LazyFloatingSupportChat />
          <LazyCartDrawer />
        </Suspense>
        <InstallPwaBanner />
        <WelcomeOnboarding />
      </div>
    </SectionsDrawerProvider>
  );
};
