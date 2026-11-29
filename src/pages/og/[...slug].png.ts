/** /og/default.png and /og/changes/<id>.png, generated at build time. */
import type { APIRoute, GetStaticPaths } from 'astro';
import { getSiteData, vendorName } from '../../lib/data/site';
import { renderOg, type OgCard } from '../../lib/og';
import { formatDate } from '../../lib/format';
import { SEVERITY_LABELS, CHANGE_TYPE_LABELS } from '../../lib/data/labels';
import { SITE } from '../../config';

export const getStaticPaths: GetStaticPaths = async () => {
  const site = await getSiteData();
  const paths: { params: { slug: string }; props: { card: OgCard } }[] = [
    { params: { slug: 'default' }, props: { card: { eyebrow: 'AI & Software Licensing', title: SITE.promise, meta: 'Dated, sourced, explained for buyers', accent: 'ai' } } },
  ];
  for (const c of site.changes) {
    paths.push({
      params: { slug: `changes/${c.id}` },
      props: {
        card: {
          eyebrow: `${c.track === 'ai' ? 'AI licensing' : 'Software licensing'} · ${CHANGE_TYPE_LABELS[c.type]}`,
          title: c.title,
          meta: `${vendorName(site, c.vendor)} · effective ${formatDate(c.effective_on)}`,
          accent: c.track,
          badge: c.severity === 'high' ? SEVERITY_LABELS.high : undefined,
        },
      },
    });
  }
  return paths;
};

export const GET: APIRoute = async ({ props }) => {
  const png = await renderOg((props as { card: OgCard }).card, SITE.name, SITE.tagline);
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
