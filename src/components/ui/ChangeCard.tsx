/** A change in a list: date, vendor, title, badges. Used statically and inside the timeline island. */
import type { ChangeItem } from '../../lib/data/site.ts';
import { formatDate } from '../../lib/format.ts';
import { SeverityBadge, TrackBadge, TypeBadge, UpcomingBadge, VerificationBadge } from './Badges.tsx';

interface Props {
  item: ChangeItem;
  today: string;
  /** Hide the track badge when the list is already single-track. */
  showTrack?: boolean;
  headingLevel?: 'h2' | 'h3';
}

export function ChangeCard({ item, today, showTrack = true, headingLevel = 'h3' }: Props) {
  const Heading = headingLevel;
  const accent =
    item.track === 'ai'
      ? 'border-l-ai-500 dark:border-l-ai-400'
      : 'border-l-software-400 dark:border-l-software-500';
  return (
    <article
      class={`relative flex h-full flex-col gap-2 rounded-2xl border border-l-[3px] border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgb(28_25_23/0.04)] transition hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-12px_rgb(28_25_23/0.18)] focus-within:ring-2 focus-within:ring-ai-500 dark:border-slate-800 dark:bg-slate-900 ${accent}`}
    >
      <p class="flex flex-wrap items-center gap-x-2 text-sm text-slate-600 dark:text-slate-400">
        <time dateTime={item.effective_on}>{formatDate(item.effective_on)}</time>
        <span aria-hidden="true">·</span>
        <span class="font-medium text-slate-800 dark:text-slate-200">{item.vendorName}</span>
      </p>
      <Heading class="font-serif text-lg font-semibold leading-snug">
        <a href={item.url} class="after:absolute after:inset-0 hover:underline focus:outline-none">
          {item.title}
        </a>
      </Heading>
      <p class="mt-auto flex flex-wrap gap-1.5 pt-1">
        <SeverityBadge severity={item.severity} />
        <TypeBadge type={item.type} />
        {showTrack && <TrackBadge track={item.track} />}
        <UpcomingBadge show={item.effective_on > today} />
        <VerificationBadge show={item.needs_verification} />
      </p>
    </article>
  );
}
