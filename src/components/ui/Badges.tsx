/**
 * Small inline labels shared by Astro pages (rendered to static HTML) and Preact islands.
 * Written as text with a small marker rather than filled pills: they stay quiet next to the
 * title and wrap naturally when the page is translated into a longer language.
 * Impact: high = brick, medium = ochre, low = stone. Upcoming = moss.
 */
import type { ChangeType, Severity, TrackOrBoth } from '../../lib/data/enums.ts';
import { CHANGE_TYPE_LABELS, SEVERITY_LABELS, TRACK_LABELS } from '../../lib/data/labels.ts';

const base = 'inline-flex items-center gap-1.5 text-[13px] leading-5';

const LEVEL: Record<Severity, number> = { low: 1, medium: 2, high: 3 };
const SEVERITY_TEXT: Record<Severity, string> = {
  high: 'font-semibold text-severity-high dark:text-severity-high-soft',
  medium: 'font-semibold text-severity-medium dark:text-severity-medium-soft',
  low: 'font-medium text-slate-600 dark:text-slate-400',
};

/** Impact, shown as a three-step gauge followed by the label. */
export function SeverityBadge({ severity }: { severity: Severity }) {
  const level = LEVEL[severity];
  return (
    <span class={`${base} ${SEVERITY_TEXT[severity]}`}>
      <span aria-hidden="true" class="inline-flex items-end gap-[2px]">
        {[1, 2, 3].map((i) => (
          <span
            class={`block w-[3px] rounded-[1px] ${i <= level ? 'bg-current' : 'bg-slate-300 dark:bg-slate-700'}`}
            style={{ height: `${4 + i * 3}px` }}
          />
        ))}
      </span>
      {SEVERITY_LABELS[severity]}
    </span>
  );
}

const TRACK_SWATCH: Record<TrackOrBoth, string> = {
  ai: 'bg-ai-600 dark:bg-ai-400',
  software: 'bg-software-500 dark:bg-software-400',
  both: 'bg-slate-400',
};

export function TrackBadge({ track }: { track: TrackOrBoth }) {
  return (
    <span class={`${base} text-slate-700 dark:text-slate-300`}>
      <span aria-hidden="true" class={`block size-2 rounded-[2px] ${TRACK_SWATCH[track]}`} />
      {TRACK_LABELS[track]}
    </span>
  );
}

export function TypeBadge({ type }: { type: ChangeType }) {
  return <span class={`${base} text-slate-600 dark:text-slate-400`}>{CHANGE_TYPE_LABELS[type]}</span>;
}

export function VerificationBadge({ show = true }: { show?: boolean }) {
  if (!show) return null;
  return (
    <span class={`${base} font-medium text-severity-medium dark:text-severity-medium-soft`} title="This entry has not been verified against its sources yet.">
      <span aria-hidden="true">⚠</span> Needs verification
    </span>
  );
}

export function UpcomingBadge({ show = true }: { show?: boolean }) {
  if (!show) return null;
  return (
    <span class={`${base} font-medium italic text-moss dark:text-moss-soft`}>
      <span aria-hidden="true" class="block size-1.5 rounded-full border border-current" />
      Upcoming
    </span>
  );
}
