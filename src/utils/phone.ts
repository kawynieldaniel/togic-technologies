/**
 * Formats any stored or user-entered phone number into a valid RFC 3966 `tel:` URI
 * (e.g. `tel:+256704430743`) with all whitespace, hyphens, and parentheses removed.
 */
export function formatTelHref(rawPhone: string): string {
  const trimmed = (rawPhone || '').trim();
  if (!trimmed) return '';

  const hasLeadingPlus = trimmed.startsWith('+');
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (!digitsOnly) return '';

  // Normalize Uganda 10-digit local mobile/landline format (07XXXXXXXX -> +2567XXXXXXXX)
  if (!hasLeadingPlus && digitsOnly.length === 10 && digitsOnly.startsWith('0')) {
    return `tel:+256${digitsOnly.slice(1)}`;
  }

  // Normalize Uganda 12-digit numbers missing '+' (256XXXXXXXXX -> +256XXXXXXXXX)
  if (!hasLeadingPlus && digitsOnly.length === 12 && digitsOnly.startsWith('256')) {
    return `tel:+${digitsOnly}`;
  }

  return hasLeadingPlus ? `tel:+${digitsOnly}` : `tel:${digitsOnly}`;
}

export function isEmbeddedInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}
