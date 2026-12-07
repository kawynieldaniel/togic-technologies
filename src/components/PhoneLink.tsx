import React, { useMemo } from 'react';
import { formatTelHref, isEmbeddedInIframe } from '../utils/phone';

interface PhoneLinkProps
  extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  phone: string;
  children: React.ReactNode;
}

/**
 * Native `<a href="tel:+256XXXXXXXXX">` link that opens the device's default
 * phone dialer directly on Android/iOS/desktop, and escapes cross-origin
 * preview iframes cleanly when embedded.
 */
export const PhoneLink: React.FC<PhoneLinkProps> = ({
  phone,
  children,
  target,
  rel,
  ...rest
}) => {
  const telHref = useMemo(() => formatTelHref(phone), [phone]);
  const inIframe = useMemo(() => isEmbeddedInIframe(), []);

  if (!telHref) {
    return <span className={rest.className}>{children}</span>;
  }

  const resolvedTarget = target ?? (inIframe ? '_blank' : undefined);
  const resolvedRel =
    resolvedTarget === '_blank' ? rel ?? 'noopener noreferrer' : rel;

  return (
    <a href={telHref} target={resolvedTarget} rel={resolvedRel} {...rest}>
      {children}
    </a>
  );
};
