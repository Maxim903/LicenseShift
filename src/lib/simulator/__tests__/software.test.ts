/** Hand-computed cases for the four Software Cost Simulator modules. */
import { describe, expect, it } from 'vitest';
import { simulateRenewal, type RenewalInputs } from '../software/renewal.ts';
import { perpetualVsSubscription, simulateMetricChange } from '../software/metric-change.ts';
import { simulateCores, type CoreInputs } from '../software/cores.ts';
import { simulateHarvesting, type HarvestingInputs } from '../software/harvesting.ts';

const okOf = <T extends { status: string }>(r: T) => {
  if (r.status !== 'ok') throw new Error(`expected ok, got ${JSON.stringify(r)}`);
  return r as Extract<T, { status: 'ok' }>;
};

// -----------------------------------------------------------------------------------------
describe('renewal & price increase', () => {
  // 1,000 licences at 432/year (36 × 12), new list price 468/year (39 × 12), 3 years, 3% indexation.
  const BASE: RenewalInputs = {
    quantity: 1000, currentUnitPrice: 432, increase: { type: 'newPrice', value: 468 },
    volumeChange: -0.1, discount: 0, termYears: 3, annualIndexation: 0.03, increaseCap: 0.02,
  };
  const r = okOf(simulateRenewal(BASE));

  it('current cost 432,000; as-is 468,000 / 482,040 / 496,501.20 = 1,446,541.20', () => {
    expect(r.currentAnnualCost).toBe(432_000);
    expect(r.renewAsIs.years.map((y) => y.cost)).toEqual([468_000, 482_040, expect.closeTo(496_501.2, 6)]);
    expect(r.renewAsIs.total).toBeCloseTo(1_446_541.2);
    expect(r.unitPriceChange).toBeCloseTo(36 / 432);
  });

  it('extra cost over the term: 1,446,541.20 − 3 × 432,000 = 150,541.20', () => {
    expect(r.extraCostOverTerm).toBeCloseTo(150_541.2);
  });

  it('right-size first (−10% → 900 licences): 1,301,887.08, saving 144,654.12', () => {
    expect(r.rightSizedQuantity).toBe(900);
    expect(r.rightSizeFirst.total).toBeCloseTo(1_301_887.08);
    expect(r.rightSizingSaving).toBeCloseTo(144_654.12);
  });

  it('multi-year cap at 2%: 468,000 + 477,360 + 486,907.20 = 1,432,267.20, saving 14,274', () => {
    expect(r.withCap?.total).toBeCloseTo(1_432_267.2);
    expect(r.withCap?.saving).toBeCloseTo(14_274);
  });

  it('percent increase of 10% on 100 with a 5% discount → net 104.50', () => {
    const p = okOf(simulateRenewal({ ...BASE, currentUnitPrice: 100, increase: { type: 'percent', value: 0.1 }, discount: 0.05, increaseCap: null }));
    expect(p.newListUnitPrice).toBeCloseTo(110);
    expect(p.netNewUnitPrice).toBeCloseTo(104.5);
    expect(p.withCap).toBeNull();
  });

  it('missing prices return status "missing"', () => {
    expect(simulateRenewal({ ...BASE, currentUnitPrice: null })).toEqual({ status: 'missing', missing: ['currentUnitPrice'] });
    expect(simulateRenewal({ ...BASE, increase: { type: 'newPrice', value: null } })).toEqual({ status: 'missing', missing: ['newUnitPrice'] });
  });

  it('zero volume: every cost is 0', () => {
    const z = okOf(simulateRenewal({ ...BASE, quantity: 0 }));
    expect(z.renewAsIs.total).toBe(0);
    expect(z.rightSizedQuantity).toBe(0);
  });
});

// -----------------------------------------------------------------------------------------
describe('metric change impact', () => {
  // 500 named users at 300/year → 3,000 employees at 10.50 × 12 = 126/year.
  const r = okOf(simulateMetricChange({
    before: { quantity: 500, unitPrice: 300 },
    after: { quantity: 3000, unitPrice: 126 },
  }));

  it('annual 150,000 → 378,000: +228,000 (+152%)', () => {
    expect(r.before.annualCost).toBe(150_000);
    expect(r.after.annualCost).toBe(378_000);
    expect(r.annualDifference).toBe(228_000);
    expect(r.annualDifferencePct).toBeCloseTo(1.52);
  });

  it('cumulative 3 and 5 years without increases: 684,000 and 1,140,000 more', () => {
    expect(r.cumulativeDifference3).toBe(684_000);
    expect(r.cumulativeDifference5).toBe(1_140_000);
  });

  it('applies a contractual minimum (10 users, minimum 25 → 25 billed)', () => {
    const m = okOf(simulateMetricChange({ before: { quantity: 10, minimumQuantity: 25, unitPrice: 100 }, after: { quantity: 10, unitPrice: 100 } }));
    expect(m.before.billedQuantity).toBe(25);
    expect(m.annualDifference).toBe(-1500);
  });

  it('cumulative with a 5% yearly increase: 100 + 105 + 110.25 = 315.25', () => {
    const m = okOf(simulateMetricChange({ before: { quantity: 1, unitPrice: 100, annualIncrease: 0.05 }, after: { quantity: 1, unitPrice: 100 } }));
    expect(m.before.cumulative3).toBeCloseTo(315.25);
  });

  it('a null price on either side returns status "missing"; a 0 before-cost gives a null %', () => {
    expect(simulateMetricChange({ before: { quantity: 1, unitPrice: null }, after: { quantity: 1, unitPrice: null } }))
      .toEqual({ status: 'missing', missing: ['beforeUnitPrice', 'afterUnitPrice'] });
    const z = okOf(simulateMetricChange({ before: { quantity: 0, unitPrice: 10 }, after: { quantity: 5, unitPrice: 10 } }));
    expect(z.annualDifferencePct).toBeNull();
  });

  it('perpetual (100,000 + 22,000/year) vs subscription 40,000/year: crossover in year 6', () => {
    const p = okOf(perpetualVsSubscription({ licenceCost: 100_000, annualMaintenance: 22_000, maintenanceIncrease: 0, annualSubscription: 40_000, subscriptionIncrease: 0, horizonYears: 10 }));
    expect(p.years[4]).toEqual({ year: 5, perpetualCumulative: 210_000, subscriptionCumulative: 200_000 });
    expect(p.crossoverYear).toBe(6);
  });

  it('licences already owned (licence cost 0): subscription is more expensive from year 1', () => {
    const p = okOf(perpetualVsSubscription({ licenceCost: 0, annualMaintenance: 22_000, maintenanceIncrease: 0, annualSubscription: 40_000, subscriptionIncrease: 0, horizonYears: 3 }));
    expect(p.crossoverYear).toBe(1);
    expect(p.differenceAtHorizon).toBe(54_000);
  });

  it('no crossover within the horizon returns null', () => {
    const p = okOf(perpetualVsSubscription({ licenceCost: 100_000, annualMaintenance: 22_000, maintenanceIncrease: 0, annualSubscription: 40_000, subscriptionIncrease: 0, horizonYears: 5 }));
    expect(p.crossoverYear).toBeNull();
  });
});

// -----------------------------------------------------------------------------------------
describe('core-based licensing', () => {
  // Windows Server Standard: 2 hosts × 2 processors × 6 cores, 5 VMs per host,
  // min 8 per processor, 16 per server, 16-core packs at 1,176, 2 VMs per licensed host.
  const WS: CoreInputs = {
    hosts: 2, processorsPerHost: 2, coresPerProcessor: 6, vmsPerHost: 5, vcpusPerVm: 2,
    rules: { minCoresPerProcessor: 8, minCoresPerServer: 16, packSize: 16, pricePerPack: 1176, minCoresPerVm: null, vmsPerHostLicence: 2 },
    options: ['host'],
  };

  it('Standard: 16 licences per host stacked × ceil(5/2) = 3 → 6 packs → 7,056', () => {
    const r = simulateCores(WS);
    const host = okOf(r.host!);
    expect(host.packsPerHost).toBe(3);
    expect(host.packs).toBe(6);
    expect(host.cost).toBe(7056);
  });

  it('Datacenter (unlimited VMs): 1 pack per host × 2 hosts × 6,771 = 13,542', () => {
    const r = simulateCores({ ...WS, rules: { ...WS.rules, pricePerPack: 6771, vmsPerHostLicence: null } });
    expect(okOf(r.host!).cost).toBe(13_542);
  });

  it('SQL Server: host 2 × 2 × 12 cores = 24 packs (94,680) vs 10 VMs × 2 vCPU at min 4 = 20 packs (78,900) → VM is cheaper', () => {
    const r = simulateCores({
      hosts: 2, processorsPerHost: 2, coresPerProcessor: 12, vmsPerHost: 5, vcpusPerVm: 2,
      rules: { minCoresPerProcessor: 4, minCoresPerServer: 0, packSize: 2, pricePerPack: 3945, minCoresPerVm: 4, vmsPerHostLicence: null },
      options: ['host', 'vm'],
    });
    expect(okOf(r.host!).cost).toBe(94_680);
    expect(okOf(r.vm!).cost).toBe(78_900);
    expect(okOf(r.vm!).licencesPerVm).toBe(4);
    expect(r.cheapest).toBe('vm');
  });

  it('core factor: 6 cores × 0.25 = 1.5 → 2 licences (Oracle example)', () => {
    const r = simulateCores({
      hosts: 1, processorsPerHost: 1, coresPerProcessor: 6, vmsPerHost: 0, vcpusPerVm: 0,
      rules: { minCoresPerProcessor: 0, minCoresPerServer: 0, packSize: 1, pricePerPack: 47_500, coreFactor: 0.25, minCoresPerVm: null, vmsPerHostLicence: null },
      options: ['host'],
    });
    expect(okOf(r.host!).licences).toBe(2);
    expect(okOf(r.host!).cost).toBe(95_000);
  });

  it('a rule or price not confirmed (null) returns status "missing" and no cheapest option', () => {
    const r = simulateCores({ ...WS, rules: { ...WS.rules, pricePerPack: null }, options: ['host', 'vm'] });
    expect(r.host).toEqual({ status: 'missing', missing: ['pricePerPack'] });
    expect(r.vm).toEqual({ status: 'missing', missing: ['minCoresPerVm', 'pricePerPack'] });
    expect(r.cheapest).toBeNull();
  });

  it('zero hosts: no licences and no cost', () => {
    const r = simulateCores({ ...WS, hosts: 0 });
    expect(okOf(r.host!).cost).toBe(0);
  });
});

// -----------------------------------------------------------------------------------------
describe('harvesting & right-sizing', () => {
  // 1,200 owned, 1,100 assigned, 10% inactive (110), 80% recoverable (88), 720 per licence per year.
  const BASE: HarvestingInputs = {
    owned: 1200, assigned: 1100, inactive: { type: 'percent', value: 0.1 }, inactiveThresholdDays: 90,
    unitPrice: 720, recoverableShare: 0.8, reassignmentDelayMonths: 1, annualPriceIncrease: 0,
  };
  const r = okOf(simulateHarvesting(BASE));

  it('100 unassigned + 88 recoverable inactive = 188 licences, 135,360 per year', () => {
    expect(r.unassigned).toBe(100);
    expect(r.inactiveUsers).toBe(110);
    expect(r.recoverableInactive).toBe(88);
    expect(r.recoverable).toBe(188);
    expect(r.annualSaving).toBe(135_360);
    expect(r.savingAtNextRenewal).toBe(135_360);
  });

  it('first year with a 1-month delay: 72,000 + 88 × 720 × 11/12 = 130,080', () => {
    expect(r.firstYearSaving).toBeCloseTo(130_080);
  });

  it('cost of inaction over 3 years: 406,080 flat, 426,722.40 with 5% yearly increases', () => {
    expect(r.costOfInaction3Years).toBe(406_080);
    const inc = okOf(simulateHarvesting({ ...BASE, annualPriceIncrease: 0.05 }));
    expect(inc.costOfInaction3Years).toBeCloseTo(426_722.4);
  });

  it('inactive count is capped at the number of assigned licences; owned < assigned gives 0 unassigned', () => {
    const c = okOf(simulateHarvesting({ ...BASE, owned: 100, assigned: 150, inactive: { type: 'count', value: 500 }, recoverableShare: 1 }));
    expect(c.unassigned).toBe(0);
    expect(c.inactiveUsers).toBe(100);
    expect(c.recoverable).toBe(100);
  });

  it('a null price returns status "missing"; zero licences give zero savings', () => {
    expect(simulateHarvesting({ ...BASE, unitPrice: null })).toEqual({ status: 'missing', missing: ['unitPrice'] });
    const z = okOf(simulateHarvesting({ ...BASE, owned: 0, assigned: 0 }));
    expect(z.annualSaving).toBe(0);
    expect(z.recoverableShareOfOwned).toBeNull();
  });
});
