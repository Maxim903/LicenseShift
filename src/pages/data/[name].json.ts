/**
 * Open data exports generated at build time (SPEC §5.8):
 * /data/changes.json, /data/offers.json, /data/glossary.json, /data/metrics.json, /data/vendors.json
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { getSiteData } from '../../lib/data/site';
import { DATA_LICENSE, SITE } from '../../config';

const EXPORTS = ['changes', 'offers', 'glossary', 'metrics', 'vendors'] as const;
type ExportName = (typeof EXPORTS)[number];

export const getStaticPaths: GetStaticPaths = () => EXPORTS.map((name) => ({ params: { name } }));

export const GET: APIRoute = async ({ params, site: siteUrl }) => {
  const name = params.name as ExportName;
  const site = await getSiteData();
  const items = {
    changes: site.changes,
    offers: [...site.offers.values()],
    glossary: site.glossary,
    metrics: [...site.metrics.values()],
    vendors: [...site.vendors.values()],
  }[name];
  const body = {
    dataset: `${SITE.name} — ${name}`,
    license: DATA_LICENSE.name,
    license_url: DATA_LICENSE.url,
    attribution: `Source: ${SITE.name} (${new URL(import.meta.env.BASE_URL, siteUrl).toString()}), ${DATA_LICENSE.name}`,
    generated_on: new Date().toISOString().slice(0, 10),
    count: items.length,
    items,
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
