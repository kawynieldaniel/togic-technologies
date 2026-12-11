import { useCallback, useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import type { User } from 'firebase/auth';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { ServicesSection } from './components/ServicesSection';
import { DivisionsAndStandards } from './components/DivisionsAndStandards';
import { QuoteAndContact } from './components/QuoteAndContact';
import { AdminDashboard } from './components/AdminDashboard';
import { SERVICES, ServiceCategory } from './data/togicData';
import { subscribeToAuth } from './lib/firebase';
import { useOnlineStatus } from './hooks/usePWAInstall';

type AppView = 'storefront' | 'admin';

function parseUrlState(): { view: AppView; orderId: string } {
  if (typeof window === 'undefined') {
    return { view: 'storefront', orderId: '' };
  }
  const params = new URLSearchParams(window.location.search);
  const viewParam = params.get('view');
  const orderParam = params.get('order') || '';
  return {
    view: viewParam === 'admin' ? 'admin' : 'storefront',
    orderId: orderParam,
  };
}

export default function App() {
  const initial = parseUrlState();
  const [view, setView] = useState<AppView>(initial.view);
  const [selectedAdminOrderId, setSelectedAdminOrderId] = useState<string>(
    initial.orderId
  );

  const [user, setUser] = useState<User | null>(null);
  const [darkMode, setDarkMode] = useState(() => {
  return localStorage.getItem('togic-admin-theme') === 'dark';
});
  const [authReady, setAuthReady] = useState(false);

  const [activeCategory, setActiveCategory] = useState<ServiceCategory>('all');
  const [selectedQuoteService, setSelectedQuoteService] = useState<string>(
    SERVICES[0].title
  );

  const isOnline = useOnlineStatus();

  useEffect(() => {
  document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(
    'togic-admin-theme',
    darkMode ? 'dark' : 'light');
}, [darkMode]);

  useEffect(() => {
    return subscribeToAuth((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const next = parseUrlState();
      setView(next.view);
      setSelectedAdminOrderId(next.orderId);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as
        | { type?: string; orderId?: string; url?: string }
        | undefined;
      if (data?.type === 'TOGIC_OPEN_ORDER') {
        const nextOrderId = data.orderId || '';
        setSelectedAdminOrderId(nextOrderId);
        setView('admin');
        const targetUrl = nextOrderId
          ? `/?view=admin&order=${encodeURIComponent(nextOrderId)}`
          : '/?view=admin';
        window.history.pushState(null, '', targetUrl);
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, []);

  const openAdminView = useCallback((orderId = '') => {
    setSelectedAdminOrderId(orderId);
    setView('admin');
    const url = orderId
      ? `/?view=admin&order=${encodeURIComponent(orderId)}`
      : '/?view=admin';
    window.history.pushState(null, '', url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const exitAdminView = useCallback(() => {
    setView('storefront');
    setSelectedAdminOrderId('');
    window.history.pushState(null, '', '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const scrollToSection = useCallback((sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (!element) return;
    const headerOffset = 68;
    const elementPosition = element.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      top: Math.max(0, elementPosition - headerOffset),
      behavior: 'smooth',
    });
  }, []);

  const handleBookService = useCallback(
    (serviceTitle: string) => {
      setSelectedQuoteService(serviceTitle);
      scrollToSection('quote');
    },
    [scrollToSection]
  );

  const handleSelectDivision = useCallback(
    (category: ServiceCategory) => {
      setActiveCategory(category);
      scrollToSection('services');
    },
    [scrollToSection]
  );

  return (
    <>
      {!isOnline && (
        <div
          role="status"
          className="bg-amber-950 text-amber-100 border-b border-amber-800 px-4 py-2 text-xs sm:text-sm font-medium flex items-center justify-center gap-2"
        >
          <WifiOff className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
          <span>
            You are currently offline. Cached service details remain available; new
            orders require an internet connection.
          </span>
        </div>
      )}

      {view === 'admin' ? (
        <AdminDashboard
          user={user}
          authReady={authReady}
          initialSelectedOrderId={selectedAdminOrderId}
          onExitAdmin={exitAdminView}
            darkMode={darkMode}
  onToggleTheme={() => setDarkMode((prev) => !prev)}
        />
      ) : (
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
          <Navbar
            onNavigateSection={scrollToSection}
            onOpenAdmin={() => openAdminView()}
          />

          <main className="flex-1">
            <HeroSection
              onRequestService={() => scrollToSection('quote')}
              onBrowseServices={() => scrollToSection('services')}
            />

            <ServicesSection
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              onBookService={handleBookService}
            />

            <DivisionsAndStandards onSelectDivision={handleSelectDivision} />

            <QuoteAndContact
              preselectedService={selectedQuoteService}
              onNavigateSection={scrollToSection}
              onOpenAdmin={() => openAdminView()}
            />
          </main>
        </div>
      )}
    </>
  );
}
