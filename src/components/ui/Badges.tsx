/**
 * Small badges shared by Astro pages (rendered to static HTML) and Preact islands.
 * Colors: severity high = red, medium = orange, low = grey; AI = indigo, software = blue-grey.
 */
import type { ChangeType, Severity, TrackOrBoth } from '../../lib/data/enums.ts';
import { CHANGE_TYPE_LABELS, SEVERITY_LABELS, TRACK_LABELS } from '../../lib/data/labels.ts';

const base = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap';

const SEVERITY_CLASSES: Record<Severity, string> = {
  high: 'bg-red-100 text-red-800 ring-1 ring-red-200 dark:bg-red-950 dark:text-red-200 dark:ring-red-900',
  medium: 'bg-orange-100 text-orange-800 ring-1 ring-orange-200 dark:bg-orange-950 dark:text-orange-200 dark:ring-orange-900',
  low: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700',
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <span class={`${base} ${SEVERITY_CLASSES[severity]}`}>{SEVERITY_LABELS[severity]}</span>;
}

const TRACK_CLASSES: Record<TrackOrBoth, string> = {
  ai: 'bg-ai-100 text-ai-800 dark:bg-ai-900 dark:text-ai-100',
  software: 'bg-software-100 text-software-700 dark:bg-software-800 dark:text-software-100',
  both: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
};

export function TrackBadge({ track }: { track: TrackOrBoth }) {
  return <span class={`${base} ${TRACK_CLASSES[track]}`}>{TRACK_LABELS[track]}</span>;
}

export function TypeBadge({ type }: { type: ChangeType }) {
  return (
    <span class={`${base} bg-white text-slate-700 ring-1 ring-slate-300 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700`}>
      {CHANGE_TYPE_LABELS[type]}
    </span>
  );
}

export function VerificationBadge({ show = true }: { show?: boolean }) {
  if (!show) return null;
  return (
    <span
      class={`${base} bg-amber-100 text-amber-900 ring-1 ring-amber-300 dark:bg-amber-950 dark:text-amber-200 dark:ring-amber-800`}
      title="This entry has not been verified against its sources yet."
    >
      <span aria-hidden="true">⚠</span> Needs verification
    </span>
  );
}

export function UpcomingBadge({ show = true }: { show?: boolean }) {
  if (!show) return null;
  return (
    <span class={`${base} bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:ring-emerald-900`}>
      Upcoming
    </span>
  );
}
