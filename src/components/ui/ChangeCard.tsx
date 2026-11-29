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
  return (
    <article class="group relative flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-400 focus-within:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-600">
      <p class="flex flex-wrap items-baseline gap-x-2 text-sm">
        <span class="font-semibold text-slate-900 dark:text-slate-100">{item.vendorName}</span>
        <time dateTime={item.effective_on} class="text-slate-500 dark:text-slate-400">
          {formatDate(item.effective_on)}
        </time>
      </p>
      <Heading class="mb-4 mt-2 font-serif text-[1.15rem] font-semibold leading-snug">
        <a
          href={item.url}
          class="decoration-slate-400 decoration-1 underline-offset-4 after:absolute after:inset-0 group-hover:underline focus:outline-none"
        >
          {item.title}
        </a>
      </Heading>
      <p class="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 dark:border-slate-800">
        <SeverityBadge severity={item.severity} />
        <TypeBadge type={item.type} />
        {showTrack && <TrackBadge track={item.track} />}
        <UpcomingBadge show={item.effective_on > today} />
        <VerificationBadge show={item.needs_verification} />
      </p>
    </article>
  );
}
