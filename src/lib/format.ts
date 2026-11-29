/** Display helpers. Pure functions, no Astro or DOM dependency. */

const dateFmt = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** `2026-12-01` → `Dec 1, 2026`. Returns an empty string for null. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : dateFmt.format(d);
}

/** Formats a public list price. `null` → "Not public". */
export function formatMoney(amount: number | null, currency?: string | null): string {
  if (amount === null) return 'Not public';
  if (!currency) return String(amount);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

/** `https://www.salesforce.com/blog/x` → `salesforce.com`. */
export function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Today's date (UTC) as `YYYY-MM-DD`, evaluated at build time for static pages. */
export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isUpcoming(effectiveOn: string, today = todayIso()): boolean {
  return effectiveOn > today;
}

/** Splits a folded YAML text block into paragraphs. */
export function paragraphs(text: string | null | undefined): string[] {
  return (text ?? '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}
