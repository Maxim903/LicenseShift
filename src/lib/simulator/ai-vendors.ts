/**
 * Maps each AI vendor preset to the keys of its pricing_rules entry (SPEC §4.7).
 * No figure lives here: values, sources and dates are read from src/content/pricing_rules.
 */
import type { ModelId } from './ai.ts';
import type { PricingParameter } from './common.ts';

export type VendorField = 'pricePerUserMonth' | 'unitPrice' | 'unitsPerAction';

export interface AiVendorMapping {
  id: string;
  label: string;
  /** pricing_rules id; null for the custom vendor. */
  pricingRule: string | null;
  offer: string | null;
  unitName: string;
  unitMetric: string | null;
  /** pricing_rules parameter key per engine field, or a structural constant with its reason. */
  fields: Partial<Record<VendorField, string | { fixed: number; note: string }>>;
  models: ModelId[];
  creditsExpire: boolean;
  perUserLabel: string;
}

export const AI_VENDORS: AiVendorMapping[] = [
  {
    id: 'microsoft-365-copilot', label: 'Microsoft 365 Copilot', pricingRule: 'microsoft-365-copilot', offer: 'microsoft-365-copilot',
    unitName: 'Copilot Credit', unitMetric: 'microsoft-copilot-credit',
    fields: { pricePerUserMonth: 'price_per_user_month', unitPrice: 'credit_price_payg', unitsPerAction: 'credits_per_advanced_task' },
    models: ['per-user', 'payg', 'prepaid', 'hybrid'], creditsExpire: true, perUserLabel: 'Copilot licence per user per month',
  },
  {
    id: 'salesforce-agentforce', label: 'Salesforce Agentforce', pricingRule: 'salesforce-agentforce', offer: 'salesforce-agentforce',
    unitName: 'Agent action (Flex Credits)', unitMetric: 'salesforce-flex-credit',
    fields: {
      pricePerUserMonth: 'agentforce_add_on_per_month',
      unitPrice: 'price_per_action',
      unitsPerAction: { fixed: 1, note: 'Flex Credits are priced per action, so one action counts as one unit.' },
    },
    models: ['per-user', 'payg', 'prepaid', 'hybrid'], creditsExpire: true, perUserLabel: 'Agentforce add-on per user per month',
  },
  {
    id: 'servicenow', label: 'ServiceNow AI (assists)', pricingRule: 'servicenow-ai-native-tiers', offer: 'servicenow-ai-native-tiers',
    unitName: 'Assist', unitMetric: 'servicenow-assist',
    fields: { unitPrice: 'price_per_assist', unitsPerAction: 'assists_per_action' },
    models: ['prepaid', 'payg'], creditsExpire: true, perUserLabel: 'Price per user per month',
  },
  {
    id: 'sap-ai-units', label: 'SAP AI Units', pricingRule: 'sap-business-ai', offer: 'sap-business-ai',
    unitName: 'AI Unit', unitMetric: 'sap-ai-unit',
    fields: { unitPrice: 'price_per_ai_unit', unitsPerAction: 'ai_units_per_action' },
    models: ['prepaid', 'payg'], creditsExpire: true, perUserLabel: 'Price per user per month',
  },
  {
    id: 'google-gemini-enterprise', label: 'Google Gemini Enterprise', pricingRule: 'google-gemini-enterprise', offer: 'google-gemini-enterprise',
    unitName: 'Unit', unitMetric: null,
    fields: { pricePerUserMonth: 'price_per_seat_month' },
    models: ['per-user'], creditsExpire: true, perUserLabel: 'Price per seat per month',
  },
  {
    id: 'custom', label: 'Custom (your own unit and prices)', pricingRule: null, offer: null,
    unitName: 'Unit', unitMetric: null, fields: {},
    models: ['per-user', 'payg', 'prepaid', 'hybrid'], creditsExpire: true, perUserLabel: 'Price per user per month',
  },
];

export interface FieldDefault {
  value: number | null;
  label: string | null;
  unit: string | null;
  source: string | null;
  as_of: string | null;
  note: string | null;
}

export interface ResolvedVendor {
  id: string;
  label: string;
  offer: string | null;
  unitName: string;
  unitMetric: string | null;
  models: ModelId[];
  creditsExpire: boolean;
  perUserLabel: string;
  defaults: Record<VendorField, FieldDefault>;
}

const NOT_PUBLISHED: FieldDefault = {
  value: null, label: null, unit: null, source: null, as_of: null,
  note: 'No public value for this offer. Enter your own value if it applies.',
};

/** Resolves a vendor mapping against the parameters of its pricing_rules entry. */
export function resolveVendor(mapping: AiVendorMapping, parameters: PricingParameter[] | null): ResolvedVendor {
  const byKey = new Map((parameters ?? []).map((p) => [p.key, p]));
  const field = (f: VendorField): FieldDefault => {
    const m = mapping.fields[f];
    if (m === undefined) return mapping.id === 'custom' ? { ...NOT_PUBLISHED, note: 'Enter your own value.' } : NOT_PUBLISHED;
    if (typeof m === 'object') return { value: m.fixed, label: null, unit: null, source: null, as_of: null, note: m.note };
    const p = byKey.get(m);
    if (!p) throw new Error(`pricing_rules "${mapping.pricingRule}" has no parameter "${m}"`);
    return { value: p.value, label: p.label, unit: p.unit, source: p.source, as_of: p.as_of, note: p.note ?? null };
  };
  return {
    id: mapping.id,
    label: mapping.label,
    offer: mapping.offer,
    unitName: mapping.unitName,
    unitMetric: mapping.unitMetric,
    models: mapping.models,
    creditsExpire: mapping.creditsExpire,
    perUserLabel: mapping.perUserLabel,
    defaults: { pricePerUserMonth: field('pricePerUserMonth'), unitPrice: field('unitPrice'), unitsPerAction: field('unitsPerAction') },
  };
}
