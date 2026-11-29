import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseYaml } from '../../data/load.ts';
import { pricingRuleSchema } from '../../data/schemas.ts';
import { bandParam, buildSoftwarePresets, yearlyFromMonthly } from '../software-presets.ts';
import { simulateRenewal } from '../software/renewal.ts';
import { simulateCores } from '../software/cores.ts';
import { simulateHarvesting } from '../software/harvesting.ts';
import { coresCsv, harvestingSummary, renewalCsv, renewalSummary } from '../export-software.ts';

const rules = new Map(
  readdirSync('src/content/pricing_rules').map((f) => {
    const r = pricingRuleSchema.parse(parseYaml(readFileSync(`src/content/pricing_rules/${f}`, 'utf8')));
    return [r.id, r.parameters];
  }),
);
const presets = buildSoftwarePresets(rules);

describe('software presets from pricing_rules', () => {
  it('converts monthly list prices to yearly (36 × 12 = 432) and keeps the source', () => {
    const d = yearlyFromMonthly({ key: 'k', label: 'L', value: 36, unit: 'USD per user per month', as_of: '2025-12-04', source: 'https://x.example' });
    expect(d.value).toBe(432);
    expect(d.unit).toBe('USD per user per year');
    expect(d.source).toBe('https://x.example');
  });

  it('picks the Java SE band for 3,000 employees (3,000–9,999) and none for 50,000', () => {
    const java = rules.get('oracle-java-se-universal-subscription')!;
    expect(bandParam(java, 'price_per_employee_month', 3000)?.key).toBe('price_per_employee_month_3000_9999');
    expect(bandParam(java, 'price_per_employee_month', 50000)).toBeNull();
  });

  it('every module has at least one preset and at least 3 presets overall', () => {
    const all = Object.values(presets).flat();
    expect(all.length).toBeGreaterThanOrEqual(3);
    for (const list of Object.values(presets)) expect(list.length).toBeGreaterThan(0);
  });

  it('M365 E3 preset: 1,000 × 468 = 468,000 in year 1 (data-driven)', () => {
    const r = simulateRenewal(presets.renewal[0].input);
    expect(r.status === 'ok' && r.renewAsIs.years[0].cost).toBe(468_000);
  });

  it('Windows Server Standard preset: 2 hosts × 16 licences × ceil(6/2) = 3 packs each → 6 × 1,176 = 7,056', () => {
    const r = simulateCores(presets.cores[0].input);
    expect(r.host).toMatchObject({ status: 'ok', packs: 6, cost: 7056 });
  });

  it('SQL Server preset: host 24 packs vs VMs 10 × 4 vCPU = 20 packs → VM option is cheaper', () => {
    const r = simulateCores(presets.cores[2].input);
    expect(r.cheapest).toBe('vm');
    expect(r.vm).toMatchObject({ status: 'ok', packs: 20, cost: 20 * 15123 });
  });

  it('M365 E5 preset: 188 × 720 = 135,360 per year', () => {
    const r = simulateHarvesting(presets.harvesting[0].input);
    expect(r.status === 'ok' && r.annualSaving).toBe(135_360);
  });
});

describe('software exports', () => {
  it('renewal summary and CSV', () => {
    const r = simulateRenewal(presets.renewal[0].input);
    expect(renewalSummary(presets.renewal[0].input, r, 'USD')).toContain('Current annual cost: $432,000');
    expect(renewalCsv(r).split('\n')[0]).toBe('year,as_is_unit_price,as_is_cost,right_sized_cost,capped_cost');
  });

  it('summary of a scenario with a missing price says what to enter', () => {
    const p = presets.renewal[1];
    expect(renewalSummary(p.input, simulateRenewal(p.input), 'USD')).toContain('enter currentUnitPrice');
  });

  it('cores CSV and harvesting summary', () => {
    expect(coresCsv(simulateCores(presets.cores[2].input))).toContain('vm,40,20,302460');
    const h = presets.harvesting[0].input;
    expect(harvestingSummary(h, simulateHarvesting(h), 'USD')).toContain('Recoverable licences: 188');
  });
});
