/** The engine runs on the real, sourced pricing_rules data (no hard-coded figures). */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseYaml } from '../../data/load.ts';
import { pricingRuleSchema } from '../../data/schemas.ts';
import { defaultsFromPricingRule } from '../common.ts';
import { simulateCores } from '../software/cores.ts';
import { simulateAi } from '../ai.ts';

const rule = (id: string) =>
  pricingRuleSchema.parse(parseYaml(readFileSync(`src/content/pricing_rules/${id}.yaml`, 'utf8')));

describe('defaults from src/content/pricing_rules', () => {
  it('Windows Server 2025 Standard from data: 1 host × 2 × 6 cores, 2 VMs → 16 licences, 1 pack, 1,176', () => {
    const d = defaultsFromPricingRule(rule('windows-server-2025').parameters);
    const r = simulateCores({
      hosts: 1, processorsPerHost: 2, coresPerProcessor: 6, vmsPerHost: 2, vcpusPerVm: 2,
      rules: {
        minCoresPerProcessor: d.min_cores_per_processor.value,
        minCoresPerServer: d.min_cores_per_server.value,
        packSize: d.core_pack_size.value,
        pricePerPack: d.standard_price_per_16_cores.value,
        minCoresPerVm: null,
        vmsPerHostLicence: d.standard_vms_per_licensed_server.value,
      },
      options: ['host'],
    });
    expect(r.host).toMatchObject({ status: 'ok', licences: 16, packs: 1, cost: 1176 });
  });

  it('SAP AI Units: the unit price is not public, so consumption models stay "missing"', () => {
    const d = defaultsFromPricingRule(rule('sap-business-ai').parameters);
    expect(d.price_per_ai_unit.value).toBeNull();
    const r = simulateAi({
      eligibleUsers: 100, adoptionRate: 1, ramp: { type: 'immediate' },
      profiles: [{ id: 'all', label: 'All', share: 1, actionsPerMonth: 10 }],
      agents: { count: 0, runsPerMonth: 0, actionsPerRun: 0 },
      unitsPerAction: d.ai_units_per_action.value, unitPrice: d.price_per_ai_unit.value, pricePerUserMonth: null,
      discount: 0, paygMarkup: 0, prepaidUnitsPerYear: null, creditsExpire: true, monthlyCap: null,
      durationMonths: 12, annualPriceIncrease: 0, models: ['payg', 'prepaid'],
    });
    expect(r.models.payg).toEqual({ status: 'missing', missing: ['unitPrice', 'unitsPerAction'] });
    expect(r.models.prepaid?.status).toBe('missing');
  });
});
