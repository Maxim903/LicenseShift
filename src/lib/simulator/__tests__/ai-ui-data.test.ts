import { describe, expect, it } from 'vitest';
import { AI_VENDORS, resolveVendor } from '../ai-vendors.ts';
import { AI_PRESETS } from '../presets.ts';
import { simulateAi } from '../ai.ts';
import { aiCsv, aiSummaryText, cheapestModel, formatAmount } from '../export.ts';

const params = [
  { key: 'price_per_action', label: 'Price per action', value: 0.1, unit: 'USD per action', as_of: '2026-11-29', source: 'https://x.example' },
  { key: 'agentforce_add_on_per_month', label: 'Add-on', value: 125, unit: 'USD', as_of: '2025-06-17', source: 'https://y.example' },
];

describe('vendor mapping', () => {
  it('reads values, sources and structural constants', () => {
    const v = resolveVendor(AI_VENDORS.find((x) => x.id === 'salesforce-agentforce')!, params);
    expect(v.defaults.unitPrice).toMatchObject({ value: 0.1, source: 'https://x.example' });
    expect(v.defaults.unitsPerAction.value).toBe(1);
    expect(v.defaults.pricePerUserMonth.value).toBe(125);
  });

  it('fails loudly when a mapped key is missing from pricing_rules', () => {
    expect(() => resolveVendor(AI_VENDORS.find((x) => x.id === 'salesforce-agentforce')!, [])).toThrow();
  });

  it('every preset points to a known vendor', () => {
    for (const p of AI_PRESETS) expect(AI_VENDORS.some((v) => v.id === p.vendor)).toBe(true);
  });
});

describe('exports', () => {
  const input = {
    eligibleUsers: 10, adoptionRate: 1, ramp: { type: 'immediate' as const },
    profiles: [{ id: 'a', label: 'A', share: 1, actionsPerMonth: 10 }],
    agents: { count: 0, runsPerMonth: 0, actionsPerRun: 0 },
    unitsPerAction: 1, unitPrice: 0.1, pricePerUserMonth: 5, discount: 0, paygMarkup: 0,
    prepaidUnitsPerYear: null, creditsExpire: true, monthlyCap: null, durationMonths: 12 as const,
    annualPriceIncrease: 0, models: ['per-user', 'payg', 'prepaid'] as ('per-user' | 'payg' | 'prepaid')[],
  };
  const result = simulateAi(input);

  it('picks the cheapest computed model (PAYG 10 × 10 × 0.1 = 10/month < per-user 50/month)', () => {
    expect(cheapestModel(result)).toBe('payg');
  });

  it('builds a summary with totals, missing inputs and the disclaimer', () => {
    const s = aiSummaryText(input, result, { vendorLabel: 'Test', unitName: 'credit', currency: 'USD' });
    expect(s).toContain('Pay-as-you-go: $120');
    expect(s).toContain('Per-user licences: $600');
    expect(s).toContain('missing prepaidUnitsPerYear');
    expect(s).toContain('Not a quote');
  });

  it('builds a CSV with one row per month and a total row', () => {
    const lines = aiCsv(input, result, 'USD').trim().split('\n');
    expect(lines[0]).toBe('month,active_users,units,per-user_cost_USD,payg_cost_USD');
    expect(lines[1]).toBe('1,10,100,50,10');
    expect(lines).toHaveLength(14);
    expect(lines[13]).toBe('total,,,600,120');
  });

  it('formats amounts with decimals only below 100', () => {
    expect(formatAmount(0.01, 'USD')).toBe('$0.01');
    expect(formatAmount(1234.56, 'EUR')).toBe('€1,235');
  });
});
