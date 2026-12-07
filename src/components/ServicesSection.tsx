import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Phone, Search, X } from 'lucide-react';
import {
  CATEGORY_TABS,
  CONTACT_LINES,
  SERVICES,
  ServiceCategory,
  ServiceItem,
} from '../data/togicData';
import { ServiceImage } from './ServiceImage';
import { PhoneLink } from './PhoneLink';

interface ServicesSectionProps {
  activeCategory: ServiceCategory;
  onCategoryChange: (category: ServiceCategory) => void;
  onBookService: (serviceTitle: string) => void;
}

export const ServicesSection: React.FC<ServicesSectionProps> = ({
  activeCategory,
  onCategoryChange,
  onBookService,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SERVICES.filter((service) => {
      const matchesCategory =
        activeCategory === 'all' || service.category === activeCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        service.title.toLowerCase().includes(q) ||
        service.summary.toLowerCase().includes(q) ||
        service.categoryLabel.toLowerCase().includes(q) ||
        service.deliverables.some((d) => d.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, searchQuery]);

  const isDefaultFullGrid = activeCategory === 'all' && searchQuery.trim() === '';

  return (
    <section
      id="services"
      className="py-14 sm:py-16 lg:py-20 bg-slate-50 text-slate-900 border-b border-slate-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="max-w-2xl min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-blue-700 tracking-wide">
              01. Capabilities &amp; Trades
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              All 14 Technical, Security &amp; Supply Services
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
              Filter by engineering division or search for a specific repair, installation, or
              delivery service. Every job is scoped and tested before completion.
            </p>
          </div>

          {/* Search Bar */}
          <div className="w-full lg:w-80 shrink-0">
            <label htmlFor="service-search" className="sr-only">
              Search services
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="service-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search solar, razor-wire, AC..."
                className="w-full min-h-[44px] pl-10 pr-10 py-2.5 rounded-lg border border-slate-300 bg-white text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Category Filter Segmented Controls */}
        <div
          role="tablist"
          aria-label="Filter services by division"
          className="mt-7 flex flex-wrap gap-2 p-1.5 rounded-xl bg-slate-200/70 border border-slate-200"
        >
          {CATEGORY_TABS.map((tab) => {
            const isActive = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onCategoryChange(tab.id)}
                className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-white/70'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Service Grid */}
        {filteredServices.length === 0 ? (
          <div className="mt-10 rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="font-display text-lg font-semibold text-slate-900">
              No matching services found
            </p>
            <p className="mt-2 text-sm text-slate-600">
              Try clearing your search term or switching back to all divisions.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                onCategoryChange('all');
              }}
              className="mt-5 inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredServices.map((service, index) => {
              const isFeaturedWide = isDefaultFullGrid && index === 0;
              return (
                <article
                  key={service.id}
                  className={`rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between min-w-0 hover:border-slate-300 transition-colors ${
                    isFeaturedWide ? 'lg:col-span-2 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-stretch' : ''
                  }`}
                >
                  <div className={isFeaturedWide ? 'lg:col-span-6 flex flex-col' : ''}>
                    <ServiceImage
                      src={service.imageUrl}
                      alt={service.imageAlt}
                      fallbackLabel={service.title}
                      className={isFeaturedWide ? 'mb-4 lg:mb-0 lg:h-full' : 'mb-4'}
                    />
                  </div>

                  <div
                    className={`flex flex-col justify-between min-w-0 ${
                      isFeaturedWide ? 'lg:col-span-6' : 'flex-1'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-blue-700 tabular-nums">
                          {service.number}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{service.categoryLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{service.turnaround}</span>
                      </div>

                      <h3 className="mt-2 font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                        {service.title}
                      </h3>

                      <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
                        {service.summary}
                      </p>

                      <ul className="mt-4 pt-4 border-t border-slate-100 space-y-2">
                        {service.deliverables.map((item) => (
                          <li
                            key={item}
                            className="flex items-start gap-2 text-xs sm:text-sm text-slate-700"
                          >
                            <Check
                              className="w-4 h-4 text-blue-600 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onBookService(service.title)}
                        className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                      >
                        <span>Book Service</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedService(service)}
                        className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                      >
                        Scope
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Service Scope Detail Modal */}
      {selectedService && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="service-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedService(null)}
        >
          <div
            className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-blue-700">
                  {selectedService.number} <span aria-hidden="true">·</span>{' '}
                  {selectedService.categoryLabel}
                </p>
                <h3
                  id="service-modal-title"
                  className="mt-1 font-display text-xl sm:text-2xl font-bold text-slate-900"
                >
                  {selectedService.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedService(null)}
                aria-label="Close service details"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4">
              <ServiceImage
                src={selectedService.imageUrl}
                alt={selectedService.imageAlt}
                fallbackLabel={selectedService.title}
              />
            </div>

            <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed">
              {selectedService.summary}
            </p>

            <div className="mt-5 pt-5 border-t border-slate-200">
              <p className="text-xs font-semibold text-slate-500">
                Included Work Scope
              </p>
              <ul className="mt-3 space-y-2.5">
                {selectedService.deliverables.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm text-slate-800"
                  >
                    <Check
                      className="w-4 h-4 text-blue-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-slate-500">
                Standard Turnaround: <strong className="text-slate-800">{selectedService.turnaround}</strong>
              </p>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-200 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  const title = selectedService.title;
                  setSelectedService(null);
                  onBookService(title);
                }}
                className="flex-1 min-h-[48px] px-5 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Request {selectedService.title}
              </button>

              <PhoneLink
                phone={CONTACT_LINES[0].raw}
                aria-label={`Call ${CONTACT_LINES[0].formatted}`}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-medium transition-colors whitespace-nowrap"
              >
                <Phone className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                <span className="font-mono tabular-nums">{CONTACT_LINES[0].formatted}</span>
              </PhoneLink>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
