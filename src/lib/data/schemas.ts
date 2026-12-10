/**
 * Zod schemas for every content collection (SPEC §4).
 *
 * These schemas are shared by:
 * - Astro content collections (src/content.config.ts), so the build fails on invalid data;
 * - the standalone validator (`npm run validate`, scripts/validate.ts), which also checks
 *   cross-collection references (see ./validate.ts).
 *
 * Rules enforced here (single entry): SPEC §4.6, except reference checks and STRICT mode,
 * which need the whole dataset and live in ./validate.ts.
 *
 * Objects are strict: an unknown key (typo such as `soruces`) is an error.
 */
import { z } from 'astro/zod';
import {
  CATEGORIES,
  CHANGE_TYPES,
  LICENSING_MODELS,
  METRIC_FAMILIES,
  OFFER_METRIC_ROLES,
  SEVERITIES,
  SIMULATORS,
  TRACKS,
  TRACKS_OR_BOTH,
} from './enums.ts';

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

/** Lowercase kebab-case identifier, e.g. `microsoft-365-copilot`. */
export const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be a lowercase kebab-case id (a-z, 0-9, hyphens)');

/** Public source URL: must be a valid `https://` URL. */
export const httpsUrl = z
  .string()
  .trim()
  .regex(/^https:\/\//, 'must start with https://')
  .pipe(z.url({ message: 'must be a valid URL' }));

/** Non-empty list of https sources. */
export const sourcesSchema = z
  .array(httpsUrl)
  .min(1, 'at least one https:// source is required');

function isRealDate(value: string): boolean {
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/**
 * ISO date `YYYY-MM-DD`. YAML parsers turn unquoted dates into `Date` objects:
 * both forms are accepted and normalised to a `YYYY-MM-DD` string.
 */
export const isoDate = z.preprocess(
  (value) =>
    value instanceof Date && !Number.isNaN(value.getTime())
      ? value.toISOString().slice(0, 10)
      : value,
  z
    .string({ message: 'must be a date in YYYY-MM-DD format' })
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'must be a date in YYYY-MM-DD format')
    .refine(isRealDate, 'is not a valid calendar date'),
);

/** ISO 4217 currency code, e.g. `USD`. */
export const currencySchema = z.string().regex(/^[A-Z]{3}$/, 'must be an ISO 4217 code such as USD or EUR');

const text = z.string().trim().min(1, 'must not be empty');
const nullableText = text.nullable();

/** `needs_verification` is always explicit, so nothing is silently treated as verified. */
const needsVerification = z.boolean({ message: 'needs_verification must be true or false' });

// ---------------------------------------------------------------------------
// vendors/ (SPEC §4.1)
// ---------------------------------------------------------------------------

export const vendorSchema = z.strictObject({
  id: idSchema,
  name: text,
  website: httpsUrl,
  tracks: z.array(z.enum(TRACKS)).min(1, 'a vendor must appear in at least one track'),
  summary: text,
});
export type Vendor = z.infer<typeof vendorSchema>;

// ---------------------------------------------------------------------------
// metrics/ (SPEC §4.8)
// ---------------------------------------------------------------------------

/** A counting rule in plain words. Each rule carries its own source. */
const countingRuleSchema = z.strictObject({
  rule: text,
  source: httpsUrl,
});

/**
 * A quantified rule (minimum, factor, pack size). A number may only be entered
 * when it is confirmed by an official source; otherwise `value: null`.
 */
const quantifiedRuleSchema = z
  .strictObject({
    rule: text,
    value: z.number().nonnegative().nullable(),
    unit: nullableText.optional(),
    source: httpsUrl.nullable(),
  })
  .superRefine((r, ctx) => {
    if (r.value !== null && r.source === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['source'],
        message: 'a quantified rule with a value must have an https:// source',
      });
    }
  });

const metricHistorySchema = z.strictObject({
  change: idSchema.nullable(),
  note: nullableText.optional(),
});

export const metricSchema = z.strictObject({
  id: idSchema,
  name: text,
  vendor: idSchema.nullable(),
  track: z.enum(TRACKS_OR_BOTH),
  family: z.enum(METRIC_FAMILIES),
  generic_equivalent: idSchema.nullable(),
  definition: text,
  what_is_counted: text,
  counting_rules: z.array(countingRuleSchema).default([]),
  minimums: z.array(quantifiedRuleSchema).default([]),
  factors: z.array(quantifiedRuleSchema).default([]),
  pack_sizes: z.array(quantifiedRuleSchema).default([]),
  virtualization_rules: nullableText,
  multiplexing_indirect_access: nullableText,
  ai_and_agents: nullableText,
  measurement: nullableText,
  /** AI consumption units only: does the unit expire, and can it be used across products? */
  expiry: nullableText.optional(),
  fungibility: nullableText.optional(),
  audit_risks: z.array(text).default([]),
  common_pitfalls: z.array(text).default([]),
  optimization_levers: z.array(text).default([]),
  related_metrics: z.array(idSchema).default([]),
  history: z.array(metricHistorySchema).default([]),
  sources: sourcesSchema,
  verified_on: isoDate,
  needs_verification: needsVerification,
});
export type Metric = z.infer<typeof metricSchema>;

// ---------------------------------------------------------------------------
// offers/ (SPEC §4.2)
// ---------------------------------------------------------------------------

const offerMetricSchema = z.strictObject({
  metric: idSchema,
  role: z.enum(OFFER_METRIC_ROLES),
});

/**
 * A public list price, always attached to a metric. `amount: null` means
 * "not publicly disclosed"; a non-null amount needs currency, as_of and source.
 */
const listPriceSchema = z
  .strictObject({
    label: text,
    metric: idSchema,
    amount: z.number().nonnegative().nullable(),
    currency: currencySchema.nullable().optional(),
    as_of: isoDate.nullable().optional(),
    source: httpsUrl.nullable().optional(),
    note: nullableText.optional(),
  })
  .superRefine((p, ctx) => {
    if (p.amount === null) return;
    for (const field of ['currency', 'as_of', 'source'] as const) {
      if (p[field] == null) {
        ctx.addIssue({
          code: 'custom',
          path: [field],
          message: `a list price with an amount must have a ${field}`,
        });
      }
    }
  });

/**
 * Documented list price history of one SKU (SPEC §4.2, price history).
 * Each point is a list price in effect from `date`, with its own public source.
 * Only prices stated by the vendor; never interpolated or derived.
 */
const pricePointSchema = z.strictObject({
  date: isoDate,
  amount: z.number().nonnegative(),
  source: httpsUrl,
  note: nullableText.optional(),
});

const priceSeriesSchema = z
  .strictObject({
    id: idSchema,
    label: text,
    metric: idSchema,
    currency: currencySchema,
    points: z.array(pricePointSchema).min(2, 'a price history needs at least two documented prices'),
    /** false when the last price is no longer the current one (plan renamed, retired…): the line stops at the last point. */
    still_current: z.boolean().default(true),
    note: nullableText.optional(),
  })
  .superRefine((s, ctx) => {
    for (let i = 1; i < s.points.length; i++) {
      if (s.points[i].date <= s.points[i - 1].date) {
        ctx.addIssue({ code: 'custom', path: ['points', i, 'date'], message: 'price points must be in strictly increasing date order' });
      }
    }
  });

export const offerSchema = z.strictObject({
  id: idSchema,
  vendor: idSchema,
  name: text,
  track: z.enum(TRACKS),
  category: z.enum(CATEGORIES),
  licensing_models: z.array(z.enum(LICENSING_MODELS)).min(1),
  metrics: z.array(offerMetricSchema).min(1, 'an offer must list at least one metric'),
  list_prices: z.array(listPriceSchema).default([]),
  price_history: z.array(priceSeriesSchema).default([]),
  key_terms: z.array(text).default([]),
  buyer_risks: z.array(text).default([]),
  sources: sourcesSchema,
  verified_on: isoDate,
  needs_verification: needsVerification,
});
export type Offer = z.infer<typeof offerSchema>;

// ---------------------------------------------------------------------------
// changes/ (SPEC §4.3)
// ---------------------------------------------------------------------------

const metricChangeSchema = z.strictObject({
  from: z.array(idSchema).min(1),
  to: z.array(idSchema).min(1),
});

export const changeSchema = z
  .strictObject({
    id: idSchema,
    title: text,
    vendor: idSchema,
    offers: z.array(idSchema).default([]),
    track: z.enum(TRACKS),
    type: z.enum(CHANGE_TYPES),
    severity: z.enum(SEVERITIES),
    announced_on: isoDate.nullable(),
    effective_on: isoDate,
    metric_change: metricChangeSchema.nullable().optional(),
    /**
     * Single price change stated by the vendor (fraction, 0.06 = +6%). Only when the vendor
     * publishes one figure (e.g. an average); never derived from prices. Price changes only.
     */
    price_change_pct: z.number().min(-1).max(5).nullable().optional(),
    summary: text,
    buyer_impact: text,
    sources: sourcesSchema,
    verified_on: isoDate,
    needs_verification: needsVerification,
  })
  .superRefine((c, ctx) => {
    if (c.type === 'new-metric' && !c.metric_change) {
      ctx.addIssue({
        code: 'custom',
        path: ['metric_change'],
        message: 'a change of type new-metric must have a metric_change (from / to)',
      });
    }
    if (c.price_change_pct != null) {
      if (c.type !== 'price-increase' && c.type !== 'price-decrease') {
        ctx.addIssue({ code: 'custom', path: ['price_change_pct'], message: 'price_change_pct is only allowed on price-increase or price-decrease changes' });
      } else if ((c.type === 'price-increase') !== c.price_change_pct > 0) {
        ctx.addIssue({ code: 'custom', path: ['price_change_pct'], message: 'price_change_pct must be positive for a price-increase and negative for a price-decrease' });
      }
    }
    const prefix = `${c.effective_on}-${c.vendor}-`;
    if (!c.id.startsWith(prefix)) {
      ctx.addIssue({
        code: 'custom',
        path: ['id'],
        message: `id must start with "<effective_on>-<vendor>-", i.e. "${prefix}"`,
      });
    }
  });
export type Change = z.infer<typeof changeSchema>;

// ---------------------------------------------------------------------------
// glossary/ (SPEC §4.4)
// ---------------------------------------------------------------------------

export const glossarySchema = z.strictObject({
  id: idSchema,
  term: text,
  vendor: idSchema.nullable(),
  track: z.enum(TRACKS_OR_BOTH),
  definition: text,
  why_it_matters: text,
  related_metrics: z.array(idSchema).default([]),
  related_terms: z.array(idSchema).default([]),
  sources: sourcesSchema,
  verified_on: isoDate,
  needs_verification: needsVerification,
});
export type GlossaryTerm = z.infer<typeof glossarySchema>;

// ---------------------------------------------------------------------------
// pricing_rules/ (SPEC §4.7)
// ---------------------------------------------------------------------------

/**
 * A simulator parameter. `value: null` is allowed (price not public): the user
 * must then enter their own value, and `note` explains why it is empty.
 */
const pricingParameterSchema = z
  .strictObject({
    key: z.string().regex(/^[a-z][a-z0-9_]*$/, 'must be a snake_case key'),
    label: text,
    value: z.number().nullable(),
    unit: nullableText,
    as_of: isoDate.nullable(),
    source: httpsUrl.nullable(),
    metric: idSchema.nullable().optional(),
    editable: z.boolean().default(true),
    note: nullableText.optional(),
  })
  .superRefine((p, ctx) => {
    if (p.value !== null) {
      for (const field of ['unit', 'as_of', 'source'] as const) {
        if (p[field] === null) {
          ctx.addIssue({
            code: 'custom',
            path: [field],
            message: `a parameter with a value must have a ${field}`,
          });
        }
      }
    } else if (!p.note) {
      ctx.addIssue({
        code: 'custom',
        path: ['note'],
        message: 'a parameter with value: null must have a note telling the user what to enter',
      });
    }
  });

export const pricingRuleSchema = z
  .strictObject({
    id: idSchema,
    offer: idSchema,
    track: z.enum(TRACKS),
    simulator: z.enum(SIMULATORS),
    currency: currencySchema,
    parameters: z.array(pricingParameterSchema).min(1),
    needs_verification: needsVerification,
    verified_on: isoDate,
  })
  .superRefine((r, ctx) => {
    const seen = new Set<string>();
    r.parameters.forEach((p, i) => {
      if (seen.has(p.key)) {
        ctx.addIssue({
          code: 'custom',
          path: ['parameters', i, 'key'],
          message: `duplicate parameter key "${p.key}"`,
        });
      }
      seen.add(p.key);
    });
  });
export type PricingRule = z.infer<typeof pricingRuleSchema>;

// ---------------------------------------------------------------------------

export const SCHEMAS = {
  vendors: vendorSchema,
  metrics: metricSchema,
  offers: offerSchema,
  changes: changeSchema,
  glossary: glossarySchema,
  pricing_rules: pricingRuleSchema,
} as const;

// ---------------------------------------------------------------------------
// posts/ — blog articles (Markdown with frontmatter)
// ---------------------------------------------------------------------------

export const postSchema = z.strictObject({
  title: text,
  /** One or two sentences shown under the title and in listings. */
  description: z.string().trim().min(40).max(260),
  pubDate: isoDate,
  updatedDate: isoDate.nullable().optional(),
  track: z.enum(TRACKS_OR_BOTH),
  tags: z.array(text).default([]),
  /** Tracker entries discussed in the post (checked at build time). */
  related: z
    .strictObject({
      changes: z.array(idSchema).default([]),
      offers: z.array(idSchema).default([]),
      metrics: z.array(idSchema).default([]),
    })
    .default({ changes: [], offers: [], metrics: [] }),
  sources: sourcesSchema,
  draft: z.boolean().default(false),
});
export type Post = z.infer<typeof postSchema>;
