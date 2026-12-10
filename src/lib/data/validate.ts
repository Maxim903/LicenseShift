/**
 * Dataset validation (SPEC §4.6).
 *
 * `validateDataset` is pure: it takes raw parsed YAML (one record per file) and
 * returns errors and warnings. It applies the per-entry Zod schemas, then the
 * rules that need the whole dataset:
 * - `id` matches the file name and is unique within its collection;
 * - every reference (vendor, offers, metric, related_metrics, related_terms,
 *   generic_equivalent, metric_change, history, pricing_rules.offer) points to an existing id;
 * - every list price uses a metric declared by its offer;
 * - in STRICT mode, no entry may have `needs_verification: true`.
 *
 * File loading lives in ./load.ts so this module stays free of Node APIs.
 */
import type { z } from 'astro/zod';
import { COLLECTIONS, type CollectionName } from './enums.ts';
import {
  SCHEMAS,
  type Change,
  type GlossaryTerm,
  type Metric,
  type Offer,
  type PricingRule,
  type Vendor,
} from './schemas.ts';

export interface RawEntry {
  /** Path used in messages, e.g. `src/content/offers/microsoft-365-copilot.yaml`. */
  file: string;
  /** File name without extension; must equal the entry's `id`. */
  basename: string;
  /** Parsed YAML, or `undefined` if parsing failed (see `parseError`). */
  data: unknown;
  parseError?: string;
}

export type RawDataset = Record<CollectionName, RawEntry[]>;

export interface Issue {
  collection: CollectionName;
  file: string;
  path: string;
  message: string;
}

export interface ValidationResult {
  errors: Issue[];
  warnings: Issue[];
  counts: Record<CollectionName, number>;
}

export interface ValidateOptions {
  /** STRICT=1: entries with `needs_verification: true` are rejected. */
  strict?: boolean;
}

interface Parsed {
  vendors: Map<string, { file: string; data: Vendor }>;
  metrics: Map<string, { file: string; data: Metric }>;
  offers: Map<string, { file: string; data: Offer }>;
  changes: Map<string, { file: string; data: Change }>;
  glossary: Map<string, { file: string; data: GlossaryTerm }>;
  pricing_rules: Map<string, { file: string; data: PricingRule }>;
}

export function emptyDataset(): RawDataset {
  return Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as RawDataset;
}

function formatPath(path: ReadonlyArray<PropertyKey>): string {
  return path
    .map((p, i) => (typeof p === 'number' ? `[${p}]` : `${i === 0 ? '' : '.'}${String(p)}`))
    .join('');
}

/** Paths of string values that still contain a template placeholder. */
function findTodos(value: unknown, path: string[] = []): string[] {
  if (typeof value === 'string') return /\bTODO\b/.test(value) ? [path.join('.').replace(/\.\[/g, '[')] : [];
  if (Array.isArray(value)) return value.flatMap((v, i) => findTodos(v, [...path, `[${i}]`]));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => findTodos(v, [...path, k]));
  }
  return [];
}

export function validateDataset(raw: RawDataset, options: ValidateOptions = {}): ValidationResult {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const parsed = Object.fromEntries(COLLECTIONS.map((c) => [c, new Map()])) as unknown as Parsed;
  // Ids of entries that failed their schema: still "known", to avoid cascading reference errors.
  const invalidIds = Object.fromEntries(COLLECTIONS.map((c) => [c, new Set<string>()])) as Record<
    CollectionName,
    Set<string>
  >;

  // 1. Per-entry schema validation, id/file name match, uniqueness.
  for (const collection of COLLECTIONS) {
    const schema = SCHEMAS[collection] as z.ZodType;
    const map = parsed[collection] as Map<string, { file: string; data: unknown }>;
    for (const entry of raw[collection] ?? []) {
      const err = (path: string, message: string) =>
        errors.push({ collection, file: entry.file, path, message });

      if (entry.parseError) {
        err('', `YAML parse error: ${entry.parseError}`);
        continue;
      }
      const result = schema.safeParse(entry.data);
      if (!result.success) {
        for (const issue of result.error.issues) err(formatPath(issue.path), issue.message);
        const rawId = (entry.data as { id?: unknown } | null)?.id;
        if (typeof rawId === 'string') invalidIds[collection].add(rawId);
        continue;
      }
      const data = result.data as { id: string };
      if (data.id !== entry.basename) {
        err('id', `id "${data.id}" must match the file name "${entry.basename}"`);
        continue;
      }
      if (map.has(data.id)) {
        err('id', `duplicate id "${data.id}" (also in ${map.get(data.id)!.file})`);
        continue;
      }
      map.set(data.id, { file: entry.file, data });
    }
  }

  // 1b. Placeholders left from a template ("TODO") are never published.
  for (const collection of COLLECTIONS) {
    for (const { file, data } of (parsed[collection] as Map<string, { file: string; data: unknown }>).values()) {
      for (const path of findTodos(data)) {
        errors.push({ collection, file, path, message: 'contains a TODO placeholder' });
      }
    }
  }

  // 2. Cross-collection references.
  const ref = (
    collection: CollectionName,
    file: string,
    path: string,
    target: CollectionName,
    id: string | null | undefined,
  ) => {
    if (id == null) return;
    if (!parsed[target].has(id) && !invalidIds[target].has(id)) {
      errors.push({ collection, file, path, message: `unknown ${target} id "${id}"` });
    }
  };

  for (const { file, data: m } of parsed.metrics.values()) {
    ref('metrics', file, 'vendor', 'vendors', m.vendor);
    ref('metrics', file, 'generic_equivalent', 'metrics', m.generic_equivalent);
    if (m.generic_equivalent) {
      const generic = parsed.metrics.get(m.generic_equivalent);
      if (generic && generic.data.vendor !== null) {
        warnings.push({
          collection: 'metrics',
          file,
          path: 'generic_equivalent',
          message: `"${m.generic_equivalent}" is vendor-specific; generic_equivalent should point to a generic metric (vendor: null)`,
        });
      }
    }
    m.related_metrics.forEach((id, i) => {
      ref('metrics', file, `related_metrics[${i}]`, 'metrics', id);
      if (id === m.id) {
        warnings.push({ collection: 'metrics', file, path: `related_metrics[${i}]`, message: 'a metric should not list itself' });
      }
    });
    m.history.forEach((h, i) => ref('metrics', file, `history[${i}].change`, 'changes', h.change));
  }

  for (const { file, data: o } of parsed.offers.values()) {
    ref('offers', file, 'vendor', 'vendors', o.vendor);
    const vendor = parsed.vendors.get(o.vendor)?.data;
    if (vendor && !vendor.tracks.includes(o.track)) {
      errors.push({
        collection: 'offers',
        file,
        path: 'track',
        message: `track "${o.track}" is not listed in vendor "${o.vendor}" tracks [${vendor.tracks.join(', ')}]`,
      });
    }
    const declared = new Set(o.metrics.map((m) => m.metric));
    o.metrics.forEach((m, i) => ref('offers', file, `metrics[${i}].metric`, 'metrics', m.metric));
    o.list_prices.forEach((p, i) => {
      ref('offers', file, `list_prices[${i}].metric`, 'metrics', p.metric);
      if (!declared.has(p.metric)) {
        errors.push({
          collection: 'offers',
          file,
          path: `list_prices[${i}].metric`,
          message: `metric "${p.metric}" is not declared in this offer's metrics`,
        });
      }
    });
    const seriesIds = new Set<string>();
    o.price_history.forEach((h, i) => {
      ref('offers', file, `price_history[${i}].metric`, 'metrics', h.metric);
      if (!declared.has(h.metric)) {
        errors.push({ collection: 'offers', file, path: `price_history[${i}].metric`, message: `metric "${h.metric}" is not declared in this offer's metrics` });
      }
      if (seriesIds.has(h.id)) {
        errors.push({ collection: 'offers', file, path: `price_history[${i}].id`, message: `duplicate price history id "${h.id}"` });
      }
      seriesIds.add(h.id);
    });
  }

  for (const { file, data: c } of parsed.changes.values()) {
    ref('changes', file, 'vendor', 'vendors', c.vendor);
    c.offers.forEach((id, i) => {
      ref('changes', file, `offers[${i}]`, 'offers', id);
      const offer = parsed.offers.get(id)?.data;
      if (offer && offer.vendor !== c.vendor) {
        warnings.push({
          collection: 'changes',
          file,
          path: `offers[${i}]`,
          message: `offer "${id}" belongs to vendor "${offer.vendor}", not "${c.vendor}"`,
        });
      }
    });
    c.metric_change?.from.forEach((id, i) => ref('changes', file, `metric_change.from[${i}]`, 'metrics', id));
    c.metric_change?.to.forEach((id, i) => ref('changes', file, `metric_change.to[${i}]`, 'metrics', id));
  }

  for (const { file, data: g } of parsed.glossary.values()) {
    ref('glossary', file, 'vendor', 'vendors', g.vendor);
    g.related_metrics.forEach((id, i) => ref('glossary', file, `related_metrics[${i}]`, 'metrics', id));
    g.related_terms.forEach((id, i) => ref('glossary', file, `related_terms[${i}]`, 'glossary', id));
  }

  for (const { file, data: r } of parsed.pricing_rules.values()) {
    ref('pricing_rules', file, 'offer', 'offers', r.offer);
    const offer = parsed.offers.get(r.offer)?.data;
    if (offer && offer.track !== r.track) {
      errors.push({
        collection: 'pricing_rules',
        file,
        path: 'track',
        message: `track "${r.track}" differs from offer "${r.offer}" track "${offer.track}"`,
      });
    }
    r.parameters.forEach((p, i) => ref('pricing_rules', file, `parameters[${i}].metric`, 'metrics', p.metric));
  }

  // 3. STRICT mode: unverified entries cannot be published.
  if (options.strict) {
    for (const collection of COLLECTIONS) {
      for (const { file, data } of (parsed[collection] as Map<string, { file: string; data: { needs_verification?: boolean } }>).values()) {
        if (data.needs_verification === true) {
          errors.push({
            collection,
            file,
            path: 'needs_verification',
            message: 'STRICT mode: entries with needs_verification: true cannot be built',
          });
        }
      }
    }
  }

  const counts = Object.fromEntries(
    COLLECTIONS.map((c) => [c, parsed[c].size]),
  ) as Record<CollectionName, number>;
  return { errors, warnings, counts };
}
