import React from 'react';
import { ArrowRight, Phone } from 'lucide-react';
import { COMPANY_INFO, CONTACT_LINES } from '../data/togicData';
import { PhoneLink } from './PhoneLink';

interface HeroSectionProps {
  onRequestService: () => void;
  onBrowseServices: () => void;
}

const HERO_PILLARS = [
  { label: 'Core Trades', value: '14 Services', note: 'IT, Electrical, Solar & Security' },
  { label: 'Work Ethic', value: '100% Tested', note: 'Verified before every handover' },
  { label: 'Direct Dispatch', value: '3 Phone Lines', note: 'Fast site visits & deliveries' },
  { label: 'Coverage', value: 'Home & Fleet', note: 'Residential, commercial & auto' },
];

export const HeroSection: React.FC<HeroSectionProps> = ({
  onRequestService,
  onBrowseServices,
}) => {
  return (
    <section
      id="top"
      className="bg-[#060816] text-white border-b border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 sm:pt-14 sm:pb-16 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Column: Primary Proposition & CTA */}
          <div className="lg:col-span-7 flex flex-col justify-between min-w-0">
            <div>
              <p className="text-xs sm:text-sm font-medium text-sky-400 tracking-wide mb-3 sm:mb-4">
                {COMPANY_INFO.name} <span aria-hidden="true">·</span> Technical Engineering &amp; Supply
              </p>

              <h1 className="font-display font-extrabold tracking-tight text-white text-[clamp(1.875rem,4.5vw,3.5rem)] leading-[1.08] max-w-2xl [text-wrap:balance]">
                Reliable Systems, Precision Repairs &amp; Site Installations.
              </h1>

              <p className="mt-4 sm:mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
                {COMPANY_INFO.tagline}
              </p>

              <div className="mt-6 rounded-xl border border-slate-800 bg-[#0B0F26] px-5 py-4 sm:px-6 sm:py-5 max-w-xl">
                <p className="text-xs text-slate-400 font-medium">Company Motto</p>
                <p className="mt-2 font-display text-base sm:text-lg font-bold tracking-[0.08em] [word-spacing:0.2em] leading-relaxed text-white">
                  &ldquo;{COMPANY_INFO.motto}&rdquo;
                </p>
              </div>
            </div>

            <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4">
              <button
                type="button"
                onClick={onRequestService}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white text-sm sm:text-base font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
              >
                <span>Request Service or Delivery</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onBrowseServices}
                className="inline-flex items-center justify-center min-h-[48px] px-5 py-3 rounded-lg border border-slate-700 bg-slate-900/60 hover:bg-slate-800/80 hover:border-slate-500 text-slate-100 text-sm sm:text-base font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
              >
                Explore All 14 Services
              </button>
            </div>
          </div>

          {/* Right Column: Official Emblem & Direct Dispatch Directory */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#090D21] p-5 sm:p-7 min-w-0">
            <div className="flex flex-col items-center text-center">
              <div className="w-full max-w-[200px] sm:max-w-[230px] aspect-square rounded-xl bg-[#060616] p-2 flex items-center justify-center">
                <img
                  src={COMPANY_INFO.logoPath}
                  alt="Official TOGIC TECHNOLOGIES shield emblem"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>
              <p className="mt-3 text-xs sm:text-sm text-slate-400">
                Direct Technical Dispatch &amp; Customer Support
              </p>
            </div>

            <div className="mt-5 pt-5 border-t border-slate-800/90 space-y-2.5">
              {CONTACT_LINES.map((line) => (
                <PhoneLink
                  key={line.id}
                  phone={line.raw}
                  aria-label={`Call ${line.role} at ${line.formatted}`}
                  className="flex items-center justify-between gap-3 min-h-[48px] px-3.5 py-2.5 rounded-lg border border-slate-800 bg-[#060919] hover:border-sky-500/60 hover:bg-slate-900/90 transition-colors group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Phone className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-xs text-slate-400 truncate">{line.role}</p>
                      <p className="font-mono tabular-nums text-sm sm:text-base font-semibold text-white group-hover:text-sky-300 transition-colors">
                        {line.formatted}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-sky-400 whitespace-nowrap shrink-0">
                    Tap to Call
                  </span>
                </PhoneLink>
              ))}
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Operational Summary Strip */}
        <div className="mt-10 sm:mt-12 pt-8 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {HERO_PILLARS.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-800/90 bg-[#0A0E22] px-4 py-4 min-w-0"
            >
              <p className="text-xs text-slate-400">{item.label}</p>
              <p className="mt-1 font-display text-lg sm:text-xl font-bold text-white tabular-nums">
                {item.value}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-slate-400">{item.note}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
