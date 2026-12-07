import React, { useEffect, useState } from 'react';
import { Lock, Menu, Phone, X } from 'lucide-react';
import { COMPANY_INFO, CONTACT_LINES } from '../data/togicData';
import { PhoneLink } from './PhoneLink';

interface NavbarProps {
  onNavigateSection: (sectionId: string) => void;
  onOpenAdmin: () => void;
}

const NAV_LINKS = [
  { id: 'services', label: 'Services' },
  { id: 'divisions', label: 'Divisions' },
  { id: 'standards', label: 'Standards' },
  { id: 'contact', label: 'Contact' },
];

export const Navbar: React.FC<NavbarProps> = ({
  onNavigateSection,
  onOpenAdmin,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleLinkClick = (sectionId: string) => {
    setMobileOpen(false);
    onNavigateSection(sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#060816]/95 backdrop-blur-md border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Brand wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('top');
          }}
          className="flex items-center gap-2.5 min-w-0 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 rounded-md"
        >
          <img
            src={COMPANY_INFO.logoPath}
            alt="TOGIC TECHNOLOGIES logo"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-lg object-contain bg-[#060616] shrink-0"
          />
          <span className="font-display font-bold tracking-tight text-white text-sm sm:text-base whitespace-nowrap">
            {COMPANY_INFO.name}
          </span>
        </a>

        {/* Zone 2: Desktop navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-300"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(item.id);
              }}
              className="hover:text-white hover:underline underline-offset-4 decoration-sky-400 transition-colors whitespace-nowrap shrink-0 py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400 rounded-sm"
            >
              {item.label}
            </a>
          ))}
          <button
            type="button"
            onClick={onOpenAdmin}
            className="hover:text-white hover:underline underline-offset-4 decoration-sky-400 transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400 rounded-sm"
          >
            Admin
          </button>
        </nav>

        {/* Zone 3: Primary CTA + Mobile Hamburger */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleLinkClick('quote')}
            className="hidden md:inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            Place Order
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-slate-700/80 bg-slate-900/70 text-slate-200 hover:text-white hover:border-slate-500 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Navigation Drawer */}
      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="lg:hidden border-t border-slate-800 bg-[#070A1B] px-4 sm:px-6 py-4 shadow-xl"
        >
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.id);
                }}
                className="flex items-center min-h-[44px] px-3 rounded-lg text-base font-medium text-slate-200 hover:bg-slate-800/70 hover:text-white transition-colors"
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenAdmin();
              }}
              className="flex items-center gap-2 min-h-[44px] px-3 rounded-lg text-base font-medium text-slate-200 hover:bg-slate-800/70 hover:text-white transition-colors text-left cursor-pointer"
            >
              <Lock className="w-4 h-4 text-sky-400 shrink-0" />
              <span>Admin Dashboard</span>
            </button>
          </nav>

          <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => handleLinkClick('quote')}
              className="w-full min-h-[48px] px-4 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-base font-semibold transition-colors cursor-pointer"
            >
              Place Order or Delivery
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              {CONTACT_LINES.map((line) => (
                <PhoneLink
                  key={line.id}
                  phone={line.raw}
                  aria-label={`Call ${line.formatted}`}
                  className="flex items-center gap-2 min-h-[44px] px-3 py-2 rounded-lg border border-slate-800 bg-slate-900/60 text-slate-200 hover:border-sky-500/60 hover:text-white transition-colors text-sm font-mono tabular-nums"
                >
                  <Phone className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">{line.formatted}</span>
                </PhoneLink>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
