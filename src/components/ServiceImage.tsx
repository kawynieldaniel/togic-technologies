import React, { useState } from 'react';
import { Wrench } from 'lucide-react';

interface ServiceImageProps {
  src: string;
  alt: string;
  fallbackLabel: string;
  className?: string;
}

export const ServiceImage: React.FC<ServiceImageProps> = ({
  src,
  alt,
  fallbackLabel,
  className = '',
}) => {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`aspect-[4/3] w-full rounded-lg bg-slate-900 border border-slate-800 flex flex-col items-center justify-center p-4 text-center ${className}`}
      >
        <Wrench className="w-7 h-7 text-sky-400 mb-2" aria-hidden="true" />
        <p className="text-xs font-medium text-slate-300">{fallbackLabel}</p>
      </div>
    );
  }

  return (
    <div
      className={`aspect-[4/3] w-full overflow-hidden rounded-lg bg-slate-900 border border-slate-200/80 ${className}`}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className="w-full h-full object-cover block"
      />
    </div>
  );
};
