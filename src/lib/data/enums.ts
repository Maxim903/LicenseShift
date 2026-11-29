/**
 * Controlled vocabularies (SPEC §4.5).
 * Every list is exported as a readonly tuple so it can feed Zod enums,
 * UI filters and the `new:change` script from a single place.
 */

export const TRACKS = ['ai', 'software'] as const;
export type Track = (typeof TRACKS)[number];

/** Metrics and glossary terms may apply to both tracks. */
export const TRACKS_OR_BOTH = ['ai', 'software', 'both'] as const;
export type TrackOrBoth = (typeof TRACKS_OR_BOTH)[number];

export const CATEGORIES = [
  'ai-assistant',
  'ai-agents',
  'ai-platform',
  'ai-model-api',
  'productivity-suite',
  'database',
  'erp',
  'crm',
  'itsm',
  'virtualization',
  'middleware',
  'runtime',
  'os-server',
  'creative',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const LICENSING_MODELS = [
  'per-user',
  'per-device',
  'per-core',
  'per-processor',
  'per-employee',
  'consumption',
  'credits',
  'tokens',
  'subscription',
  'perpetual',
  'enterprise-agreement',
  'hybrid',
] as const;
export type LicensingModel = (typeof LICENSING_MODELS)[number];

export const METRIC_FAMILIES = [
  'user',
  'device',
  'capacity',
  'organization',
  'instance',
  'consumption',
  'ai-consumption',
  'other',
] as const;
export type MetricFamily = (typeof METRIC_FAMILIES)[number];

export const CHANGE_TYPES = [
  'price-increase',
  'price-decrease',
  'new-metric',
  'billing-model-change',
  'new-offer',
  'bundling-change',
  'end-of-sale',
  'end-of-support',
  'audit-policy',
  'contract-terms',
  'agent-access-policy',
  'other',
] as const;
export type ChangeType = (typeof CHANGE_TYPES)[number];

export const SEVERITIES = ['low', 'medium', 'high'] as const;
export type Severity = (typeof SEVERITIES)[number];

/** Role of a metric within an offer (SPEC §4.2). */
export const OFFER_METRIC_ROLES = ['primary', 'secondary', 'consumption', 'minimum'] as const;
export type OfferMetricRole = (typeof OFFER_METRIC_ROLES)[number];

export const SIMULATORS = ['ai', 'software'] as const;
export type Simulator = (typeof SIMULATORS)[number];

/** Content collections, in the order references are resolved. */
export const COLLECTIONS = [
  'vendors',
  'metrics',
  'offers',
  'changes',
  'glossary',
  'pricing_rules',
] as const;
export type CollectionName = (typeof COLLECTIONS)[number];
