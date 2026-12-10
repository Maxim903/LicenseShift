/**
 * Build-time data access for pages. Loads every collection once and exposes
 * lookups and the light "view models" passed to Preact islands.
 */
import { getCollection } from 'astro:content';
import type { Change, GlossaryTerm, Metric, Offer, Post, PricingRule, Vendor } from './schemas.ts';
import type { ChangeType, Severity, Track, TrackOrBoth, MetricFamily } from './enums.ts';
import { href } from '../url.ts';
import { AI_VENDORS } from '../simulator/ai-vendors.ts';
import { buildSoftwarePresets, type SoftwarePresets } from '../simulator/software-presets.ts';
import { simulationForChange, type SoftwarePresetRef } from '../simulator/from-change.ts';
import type { PriceSeries } from '../simulator/price-history.ts';

export interface SiteData {
  vendors: Map<string, Vendor>;
  metrics: Map<string, Metric>;
  offers: Map<string, Offer>;
  /** Most recent effective date first. */
  changes: Change[];
  glossary: GlossaryTerm[];
  pricingRules: Map<string, PricingRule>;
}

let cache: Promise<SiteData> | undefined;

async function load(): Promise<SiteData> {
  const [vendors, metrics, offers, changes, glossary, pricingRules] = await Promise.all([
    getCollection('vendors'),
    getCollection('metrics'),
    getCollection('offers'),
    getCollection('changes'),
    getCollection('glossary'),
    getCollection('pricing_rules'),
  ]);
  const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name);
  return {
    vendors: new Map(vendors.map((e) => e.data).sort(byName).map((v) => [v.id, v])),
    metrics: new Map(metrics.map((e) => e.data).sort(byName).map((m) => [m.id, m])),
    offers: new Map(offers.map((e) => e.data).sort(byName).map((o) => [o.id, o])),
    changes: changes
      .map((e) => e.data)
      .sort((a, b) => b.effective_on.localeCompare(a.effective_on) || a.title.localeCompare(b.title)),
    glossary: glossary.map((e) => e.data).sort((a, b) => a.term.localeCompare(b.term)),
    pricingRules: new Map(pricingRules.map((e) => [e.data.id, e.data])),
  };
}

export function getSiteData(): Promise<SiteData> {
  cache ??= load();
  return cache;
}

export const vendorName = (site: SiteData, id: string | null) =>
  id ? (site.vendors.get(id)?.name ?? id) : 'Generic';

// --- URLs -------------------------------------------------------------------

export const changeUrl = (id: string) => href(`changes/${id}`);
export const vendorUrl = (id: string) => href(`vendors/${id}`);
export const offerUrl = (id: string) => href(`offers/${id}`);
export const metricUrl = (id: string) => href(`metrics/${id}`);
export const glossaryUrl = (id: string) => href(`glossary#${id}`);

// --- View models for islands --------------------------------------------------

export interface ChangeItem {
  id: string;
  title: string;
  vendor: string;
  vendorName: string;
  track: Track;
  type: ChangeType;
  severity: Severity;
  effective_on: string;
  announced_on: string | null;
  needs_verification: boolean;
  url: string;
}

export function toChangeItem(site: SiteData, c: Change): ChangeItem {
  return {
    id: c.id,
    title: c.title,
    vendor: c.vendor,
    vendorName: vendorName(site, c.vendor),
    track: c.track,
    type: c.type,
    severity: c.severity,
    effective_on: c.effective_on,
    announced_on: c.announced_on,
    needs_verification: c.needs_verification,
    url: changeUrl(c.id),
  };
}

export interface OfferItem {
  id: string;
  name: string;
  vendor: string;
  vendorName: string;
  category: Offer['category'];
  licensing_models: Offer['licensing_models'];
  /** Name of the primary (or first) metric, i.e. the billing unit. */
  unit: string;
  unitUrl: string | null;
  /** Main list price, already formatted, or null when no price is listed. */
  price: { amount: number | null; currency: string | null; label: string } | null;
  verified_on: string;
  needs_verification: boolean;
  url: string;
}

export function toOfferItem(site: SiteData, o: Offer): OfferItem {
  const main = o.metrics.find((m) => m.role === 'primary') ?? o.metrics[0];
  const metric = site.metrics.get(main.metric);
  const p = o.list_prices[0];
  return {
    id: o.id,
    name: o.name,
    vendor: o.vendor,
    vendorName: vendorName(site, o.vendor),
    category: o.category,
    licensing_models: o.licensing_models,
    unit: metric?.name ?? main.metric,
    unitUrl: metric ? metricUrl(metric.id) : null,
    price: p ? { amount: p.amount, currency: p.currency ?? null, label: p.label } : null,
    verified_on: o.verified_on,
    needs_verification: o.needs_verification,
    url: offerUrl(o.id),
  };
}

export interface MetricItem {
  id: string;
  name: string;
  vendor: string | null;
  vendorName: string;
  track: TrackOrBoth;
  family: MetricFamily;
  generic: boolean;
  definition: string;
  needs_verification: boolean;
  url: string;
  /** Fields shown in the side-by-side comparator. */
  compare: Record<string, string | null>;
}

export const METRIC_COMPARE_FIELDS: { key: string; label: string }[] = [
  { key: 'definition', label: 'Definition' },
  { key: 'what_is_counted', label: 'What is counted' },
  { key: 'counting_rules', label: 'Counting rules' },
  { key: 'minimums', label: 'Minimums' },
  { key: 'virtualization_rules', label: 'Virtualization' },
  { key: 'multiplexing_indirect_access', label: 'Indirect access' },
  { key: 'ai_and_agents', label: 'AI agents' },
  { key: 'measurement', label: 'Measurement' },
  { key: 'audit_risks', label: 'Audit risks' },
];

export function toMetricItem(site: SiteData, m: Metric): MetricItem {
  const list = (xs: string[]) => (xs.length ? xs.map((x) => `• ${x}`).join('\n') : null);
  return {
    id: m.id,
    name: m.name,
    vendor: m.vendor,
    vendorName: vendorName(site, m.vendor),
    track: m.track,
    family: m.family,
    generic: m.vendor === null,
    definition: m.definition,
    needs_verification: m.needs_verification,
    url: metricUrl(m.id),
    compare: {
      definition: m.definition,
      what_is_counted: m.what_is_counted,
      counting_rules: list(m.counting_rules.map((r) => r.rule)),
      minimums: list(
        m.minimums.map((r) => (r.value === null ? r.rule : `${r.rule} (${r.value}${r.unit ? ` ${r.unit}` : ''})`)),
      ),
      virtualization_rules: m.virtualization_rules,
      multiplexing_indirect_access: m.multiplexing_indirect_access,
      ai_and_agents: m.ai_and_agents,
      measurement: m.measurement,
      audit_risks: list(m.audit_risks),
    },
  };
}

/** Changes that reference a metric, either in its history or in a metric_change. */
export function changesForMetric(site: SiteData, metricId: string): Change[] {
  const metric = site.metrics.get(metricId);
  const fromHistory = new Set(metric?.history.map((h) => h.change).filter(Boolean));
  return site.changes.filter(
    (c) =>
      fromHistory.has(c.id) ||
      c.metric_change?.from.includes(metricId) ||
      c.metric_change?.to.includes(metricId),
  );
}

export function offersForMetric(site: SiteData, metricId: string): Offer[] {
  return [...site.offers.values()].filter((o) => o.metrics.some((m) => m.metric === metricId));
}

/** First public list price attached to a metric across all offers (or null). */
export function priceForMetric(site: SiteData, metricId: string) {
  for (const o of site.offers.values()) {
    for (const p of o.list_prices) {
      if (p.metric === metricId && p.amount !== null) {
        return { amount: p.amount, currency: p.currency ?? null, label: p.label, source: p.source ?? null, offer: o };
      }
    }
  }
  return null;
}

/** Vendor-specific AI consumption units (credits, tokens, assists, AI units…). */
export function aiUnits(site: SiteData): Metric[] {
  return [...site.metrics.values()]
    .filter((m) => m.family === 'ai-consumption' && m.vendor !== null)
    .sort((a, b) => vendorName(site, a.vendor).localeCompare(vendorName(site, b.vendor)) || a.name.localeCompare(b.name));
}

// --- Price history (home page and /prices/) ----------------------------------------

/** Every documented price history, ordered by vendor then label. The order also fixes each line's colour. */
export function priceSeries(site: SiteData): PriceSeries[] {
  const out: PriceSeries[] = [];
  for (const o of site.offers.values()) {
    for (const h of o.price_history) {
      out.push({
        key: `${o.id}/${h.id}`,
        label: h.label,
        vendorName: vendorName(site, o.vendor),
        offerName: o.name,
        offerUrl: offerUrl(o.id),
        currency: h.currency,
        points: h.points.map((p) => ({ date: p.date, amount: p.amount, source: p.source, note: p.note ?? null })),
        stillCurrent: h.still_current,
        note: h.note ?? null,
      });
    }
  }
  return out.sort((a, b) => a.vendorName.localeCompare(b.vendorName) || a.label.localeCompare(b.label));
}

export interface CurrentPriceItem {
  offerName: string;
  offerUrl: string;
  vendorName: string;
  label: string;
  amount: number;
  currency: string;
  asOf: string;
}

/** Public list prices of offers that have no documented history yet (a single known price). */
export function currentOnlyPrices(site: SiteData): CurrentPriceItem[] {
  const out: CurrentPriceItem[] = [];
  for (const o of site.offers.values()) {
    if (o.price_history.length > 0) continue;
    for (const p of o.list_prices) {
      if (p.amount === null || !p.currency || !p.as_of) continue;
      out.push({ offerName: o.name, offerUrl: offerUrl(o.id), vendorName: vendorName(site, o.vendor), label: p.label, amount: p.amount, currency: p.currency, asOf: p.as_of });
    }
  }
  return out.sort((a, b) => a.vendorName.localeCompare(b.vendorName) || a.offerName.localeCompare(b.offerName));
}

// --- Simulator links (change and offer pages) ------------------------------------------


let presetsCache: SoftwarePresets | undefined;
function softwarePresetRefs(site: SiteData): SoftwarePresetRef[] {
  presetsCache ??= buildSoftwarePresets(new Map([...site.pricingRules.values()].map((r) => [r.id, r.parameters])));
  return (Object.entries(presetsCache) as [SoftwarePresetRef['module'], { id: string; offers: string[] }[]][]).flatMap(([module, list]) =>
    list.map((p) => ({ module, id: p.id, offers: p.offers })),
  );
}

/** "Simulate the impact" link for a change, or null when no simulator applies. */
export function simulationLink(site: SiteData, change: Change): { href: string; simulator: 'ai' | 'software' } | null {
  const link = simulationForChange(change, AI_VENDORS, softwarePresetRefs(site));
  return link ? { href: href(link.path), simulator: link.simulator } : null;
}

/** "Estimate the cost" link for an offer that has a simulator preset. */
export function offerSimulationLink(site: SiteData, offerId: string): string | null {
  const vendor = AI_VENDORS.find((v) => v.offer === offerId);
  if (vendor) return href(`simulators/ai?vendor=${vendor.id}`);
  const preset = softwarePresetRefs(site).find((p) => p.offers.includes(offerId));
  return preset ? href(`simulators/software?preset=${preset.id}#${preset.module}`) : null;
}

// --- Blog -------------------------------------------------------------------------------


export interface PostEntry {
  id: string;
  data: Post;
  body: string;
  readingMinutes: number;
  url: string;
}

/** Published posts, most recent first. Throws if a post links to an unknown tracker entry. */
export async function getPublishedPosts(): Promise<PostEntry[]> {
  const site = await getSiteData();
  const entries = await getCollection('posts', (p) => !p.data.draft);
  for (const p of entries) {
    const check = (kind: string, ids: string[], exists: (id: string) => boolean) => {
      for (const id of ids) if (!exists(id)) throw new Error(`Post "${p.id}" links to unknown ${kind} "${id}"`);
    };
    check('change', p.data.related.changes, (id) => site.changes.some((c) => c.id === id));
    check('offer', p.data.related.offers, (id) => site.offers.has(id));
    check('metric', p.data.related.metrics, (id) => site.metrics.has(id));
  }
  return entries
    .map((p) => {
      const words = (p.body ?? '').split(/\s+/).filter(Boolean).length;
      return { id: p.id, data: p.data, body: p.body ?? '', readingMinutes: Math.max(1, Math.round(words / 230)), url: href(`blog/${p.id}/`) };
    })
    .sort((a, b) => b.data.pubDate.localeCompare(a.data.pubDate) || a.data.title.localeCompare(b.data.title));
}
