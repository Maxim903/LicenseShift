import { describe, expect, it } from 'vitest';
import { simulationForChange } from '../from-change.ts';

const ai = [
  { id: 'microsoft-365-copilot', offer: 'microsoft-365-copilot' },
  { id: 'salesforce-agentforce', offer: 'salesforce-agentforce' },
  { id: 'custom', offer: null },
];
const sw = [
  { module: 'renewal' as const, id: 'm365-e3', offers: ['microsoft-365-e3', 'microsoft-365-e5'] },
  { module: 'renewal' as const, id: 'generic-8pct', offers: [] },
  { module: 'metric-change' as const, id: 'java-employee', offers: ['oracle-java-se-universal-subscription'] },
  { module: 'metric-change' as const, id: 'metric-generic', offers: [] },
  { module: 'metric-change' as const, id: 'perpetual-generic', offers: [] },
  { module: 'harvesting' as const, id: 'm365-e5', offers: ['microsoft-365-e5'] },
];

describe('simulationForChange', () => {
  it('AI billing change on a known offer opens the AI simulator with that vendor', () => {
    expect(simulationForChange({ track: 'ai', type: 'billing-model-change', offers: ['microsoft-365-copilot'] }, ai, sw))
      .toEqual({ path: 'simulators/ai?vendor=microsoft-365-copilot', simulator: 'ai', presetId: 'microsoft-365-copilot' });
  });

  it('AI change on an offer without vendor preset opens the custom vendor', () => {
    expect(simulationForChange({ track: 'ai', type: 'new-metric', offers: ['adobe-creative-cloud'] }, ai, sw)?.path).toBe('simulators/ai?vendor=custom');
  });

  it('software price increase on Microsoft 365 opens the renewal preset (renewal module only)', () => {
    expect(simulationForChange({ track: 'software', type: 'price-increase', offers: ['microsoft-365-e5'] }, ai, sw)?.path)
      .toBe('simulators/software?preset=m365-e3#renewal');
  });

  it('software price increase on another offer falls back to the generic renewal preset', () => {
    expect(simulationForChange({ track: 'software', type: 'price-increase', offers: ['salesforce-sales-cloud'] }, ai, sw)?.path)
      .toBe('simulators/software?preset=generic-8pct#renewal');
  });

  it('a stated increase is passed to the generic renewal preset (6% → increase=0.06)', () => {
    expect(simulationForChange({ track: 'software', type: 'price-increase', offers: ['salesforce-sales-cloud'], price_change_pct: 0.06 }, ai, sw)?.path)
      .toBe('simulators/software?preset=generic-8pct&increase=0.06#renewal');
    // but not to a vendor preset, which already holds sourced prices
    expect(simulationForChange({ track: 'software', type: 'price-increase', offers: ['microsoft-365-e3'], price_change_pct: 0.08 }, ai, sw)?.path)
      .toBe('simulators/software?preset=m365-e3#renewal');
  });

  it('billing-model change without a matching preset opens the generic perpetual vs subscription preset', () => {
    expect(simulationForChange({ track: 'software', type: 'billing-model-change', offers: ['vmware-cloud-foundation'] }, ai, sw)?.path)
      .toBe('simulators/software?preset=perpetual-generic#metric-change');
  });

  it('other change types have no simulation link', () => {
    expect(simulationForChange({ track: 'software', type: 'end-of-support', offers: [] }, ai, sw)).toBeNull();
    expect(simulationForChange({ track: 'ai', type: 'new-offer', offers: ['microsoft-365-copilot'] }, ai, sw)).toBeNull();
  });
});
