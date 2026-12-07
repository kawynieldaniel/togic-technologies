import React from 'react';
import { ArrowRight } from 'lucide-react';
import {
  COMPANY_INFO,
  DIVISIONS_OVERVIEW,
  ENGINEERING_STANDARDS,
  ServiceCategory,
} from '../data/togicData';
import { ServiceImage } from './ServiceImage';

interface DivisionsAndStandardsProps {
  onSelectDivision: (category: ServiceCategory) => void;
}

export const DivisionsAndStandards: React.FC<DivisionsAndStandardsProps> = ({
  onSelectDivision,
}) => {
  return (
    <>
      {/* Engineering Divisions Section */}
      <section
        id="divisions"
        className="py-14 sm:py-16 lg:py-20 bg-white text-slate-900 border-b border-slate-200"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm font-semibold text-blue-700 tracking-wide">
              02. Specialized Divisions
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Four Integrated Engineering &amp; Supply Units
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
              Instead of coordinating separate contractors for IT, security, electrical, solar,
              and vehicle protection, TOGIC TECHNOLOGIES executes all four under one accountable
              team.
            </p>
          </div>

          <div className="mt-9 grid grid-cols-1 md:grid-cols-2 gap-6">
            {DIVISIONS_OVERVIEW.map((division) => (
              <div
                key={division.id}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-5 sm:p-6 flex flex-col justify-between min-w-0"
              >
                <div>
                  <ServiceImage
                    src={division.imageUrl}
                    alt={division.imageAlt}
                    fallbackLabel={division.title}
                  />

                  <p className="mt-5 text-xs text-slate-500 font-medium">
                    {division.subtitle}
                  </p>
                  <h3 className="mt-1.5 font-display text-lg sm:text-xl font-bold text-slate-900">
                    {division.title}
                  </h3>
                  <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
                    {division.summary}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => onSelectDivision(division.id)}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-900 hover:text-white hover:border-slate-900 text-slate-900 text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    <span>View Division Services</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Work Ethic & Standards Section */}
      <section
        id="standards"
        className="py-14 sm:py-16 lg:py-20 bg-[#060816] text-white border-b border-slate-800"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs sm:text-sm font-semibold text-sky-400 tracking-wide">
                03. Execution Standard
              </p>
              <h2 className="mt-3 font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-[0.06em] [word-spacing:0.18em] leading-snug text-white [text-wrap:balance]">
                {COMPANY_INFO.motto}
              </h2>
            </div>
            <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              Our motto governs how we approach every bench repair, perimeter fence, solar array,
              fire system, and site delivery—full testing before we sign off.
            </p>
          </div>

          <div className="mt-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {ENGINEERING_STANDARDS.map((step) => (
              <div
                key={step.number}
                className="rounded-xl border border-slate-800 bg-[#0A0F24] p-5 sm:p-6 flex flex-col justify-between min-w-0"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-sky-400 tabular-nums">
                      Step {step.number}
                    </span>
                    <span className="text-slate-400 tabular-nums">{step.metric}</span>
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold text-white">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
};
