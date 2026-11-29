/**
 * Human-readable labels for the controlled vocabularies (src/lib/data/enums.ts).
 * Used by pages, filters and exports. Keep in sync with enums.ts (type-checked).
 */
import type {
  Category,
  ChangeType,
  LicensingModel,
  MetricFamily,
  OfferMetricRole,
  Severity,
  Track,
  TrackOrBoth,
} from './enums.ts';

export const TRACK_LABELS: Record<TrackOrBoth, string> = {
  ai: 'AI',
  software: 'Software',
  both: 'AI & Software',
};

export const CATEGORY_LABELS: Record<Category, string> = {
  'ai-assistant': 'AI assistant',
  'ai-agents': 'AI agents',
  'ai-platform': 'AI platform',
  'ai-model-api': 'AI model API',
  'productivity-suite': 'Productivity suite',
  database: 'Database',
  erp: 'ERP',
  crm: 'CRM',
  itsm: 'ITSM',
  virtualization: 'Virtualization',
  middleware: 'Middleware',
  runtime: 'Runtime',
  'os-server': 'Server OS',
  creative: 'Creative',
  other: 'Other',
};

export const MODEL_LABELS: Record<LicensingModel, string> = {
  'per-user': 'Per user',
  'per-device': 'Per device',
  'per-core': 'Per core',
  'per-processor': 'Per processor',
  'per-employee': 'Per employee',
  consumption: 'Consumption',
  credits: 'Credits',
  tokens: 'Tokens',
  subscription: 'Subscription',
  perpetual: 'Perpetual',
  'enterprise-agreement': 'Enterprise agreement',
  hybrid: 'Hybrid',
};

export const FAMILY_LABELS: Record<MetricFamily, string> = {
  user: 'User',
  device: 'Device',
  capacity: 'Capacity',
  organization: 'Organization',
  instance: 'Instance',
  consumption: 'Consumption',
  'ai-consumption': 'AI consumption',
  other: 'Other',
};

export const CHANGE_TYPE_LABELS: Record<ChangeType, string> = {
  'price-increase': 'Price increase',
  'price-decrease': 'Price decrease',
  'new-metric': 'New metric',
  'billing-model-change': 'Billing model change',
  'new-offer': 'New offer',
  'bundling-change': 'Bundling change',
  'end-of-sale': 'End of sale',
  'end-of-support': 'End of support',
  'audit-policy': 'Audit policy',
  'contract-terms': 'Contract terms',
  'agent-access-policy': 'Agent access policy',
  other: 'Other',
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  high: 'High impact',
  medium: 'Medium impact',
  low: 'Low impact',
};

export const ROLE_LABELS: Record<OfferMetricRole, string> = {
  primary: 'Primary',
  secondary: 'Secondary',
  consumption: 'Consumption',
  minimum: 'Minimum',
};

export const trackLabel = (t: Track | TrackOrBoth) => TRACK_LABELS[t];
