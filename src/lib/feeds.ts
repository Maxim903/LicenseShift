/** RSS feeds of licensing changes (SPEC §5.11): all changes and AI-only. */
import rss from '@astrojs/rss';
import { getSiteData, changeUrl, vendorName } from './data/site.ts';
import { CHANGE_TYPE_LABELS, SEVERITY_LABELS, TRACK_LABELS } from './data/labels.ts';
import { SITE } from '../config.ts';

export async function changesFeed(site: URL, track: 'ai' | null) {
  const data = await getSiteData();
  // Feed date = when the change became public: the announcement date, else the earlier of the
  // effective date and the date it was verified (so future changes are not dated in the future).
  const items = data.changes
    .filter((c) => track === null || c.track === track)
    .map((c) => ({ c, date: c.announced_on ?? [c.effective_on, c.verified_on].sort()[0] }))
    .sort((a, b) => b.date.localeCompare(a.date));
  return rss({
    title: track === 'ai' ? `${SITE.name} — AI licensing changes` : `${SITE.name} — licensing changes`,
    description: SITE.promise,
    site: new URL(import.meta.env.BASE_URL, site).toString(),
    customData: '<language>en-us</language>',
    items: items.map(({ c, date }) => ({
      title: `${vendorName(data, c.vendor)}: ${c.title}`,
      link: changeUrl(c.id),
      pubDate: new Date(`${date}T00:00:00Z`),
      description: `${c.summary.trim()} Effective ${c.effective_on}. Buyer impact: ${c.buyer_impact.trim()}`,
      categories: [TRACK_LABELS[c.track], CHANGE_TYPE_LABELS[c.type], SEVERITY_LABELS[c.severity], vendorName(data, c.vendor)],
    })),
  });
}
