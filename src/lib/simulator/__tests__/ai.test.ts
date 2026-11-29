/**
 * Hand-computed cases for the AI simulator.
 *
 * Reference scenario (BASE):
 * - 1,000 eligible users × 30% adoption, immediate → 300 active users
 * - profiles: light 50% × 10, medium 30% × 40, heavy 20% × 100 → 5 + 12 + 20 = 37 actions/user/month
 * - user actions = 300 × 37 = 11,100; agents 2 × 100 runs × 5 actions = 1,000 actions
 * - 20 units per action → user units 222,000, agent units 20,000, total 242,000 units/month
 * - unit price 0.005, no discount, PAYG markup 20% → PAYG 0.006, prepaid 0.005
 * - licence 30 per user per month
 */
import { describe, expect, it } from 'vitest';
import { actionsPerUser, breakEvenActions, monthlyUsage, rampShare, simulateAi, type AiInputs } from '../ai.ts';

const BASE: AiInputs = {
  eligibleUsers: 1000,
  adoptionRate: 0.3,
  ramp: { type: 'immediate' },
  profiles: [
    { id: 'light', label: 'Light', share: 0.5, actionsPerMonth: 10 },
    { id: 'medium', label: 'Medium', share: 0.3, actionsPerMonth: 40 },
    { id: 'heavy', label: 'Heavy', share: 0.2, actionsPerMonth: 100, heavy: true },
  ],
  agents: { count: 2, runsPerMonth: 100, actionsPerRun: 5 },
  unitsPerAction: 20,
  unitPrice: 0.005,
  pricePerUserMonth: 30,
  discount: 0,
  paygMarkup: 0.2,
  prepaidUnitsPerYear: 2_000_000,
  creditsExpire: true,
  monthlyCap: null,
  durationMonths: 12,
  annualPriceIncrease: 0,
  models: ['per-user', 'prepaid', 'payg', 'hybrid'],
};

const ok = (r: ReturnType<typeof simulateAi>, model: keyof ReturnType<typeof simulateAi>['models']) => {
  const m = r.models[model];
  if (!m || m.status !== 'ok') throw new Error(`model ${model} not computed`);
  return m;
};

describe('usage', () => {
  it('weights actions per user by profile shares', () => {
    expect(actionsPerUser(BASE.profiles)).toBeCloseTo(37);
  });

  it('computes monthly units for the reference scenario', () => {
    const [m1] = monthlyUsage(BASE);
    expect(m1.activeUsers).toBe(300);
    expect(m1.userUnits).toBeCloseTo(222_000);
    expect(m1.agentUnits).toBeCloseTo(20_000);
    expect(m1.units).toBeCloseTo(242_000);
  });

  it('ramps users linearly over 3 months (100, 200, 300 users)', () => {
    const months = monthlyUsage({ ...BASE, eligibleUsers: 300, adoptionRate: 1, ramp: { type: 'linear', months: 3 } });
    expect(months.slice(0, 4).map((m) => m.activeUsers)).toEqual([100, 200, 300, 300]);
  });

  it('applies step ramps (0 before the first step)', () => {
    const ramp = { type: 'steps' as const, steps: [{ fromMonth: 3, share: 0.5 }, { fromMonth: 6, share: 1 }] };
    expect([1, 3, 5, 6, 12].map((m) => rampShare(ramp, m))).toEqual([0, 0.5, 0.5, 1, 1]);
  });
});

describe('purchase models — reference scenario, 12 months', () => {
  const r = simulateAi(BASE);

  it('PAYG: 242,000 units × 0.006 = 1,452 per month, 17,424 per year', () => {
    expect(ok(r, 'payg').monthly[0]).toBeCloseTo(1452);
    expect(ok(r, 'payg').total).toBeCloseTo(17_424);
  });

  it('per user: 300 × 30 + 20,000 agent units × 0.006 = 9,120 per month, 109,440 per year', () => {
    expect(ok(r, 'per-user').monthly[0]).toBeCloseTo(9120);
    expect(ok(r, 'per-user').total).toBeCloseTo(109_440);
  });

  it('prepaid: pool 2,000,000 × 0.005 = 10,000 + overage 904,000 × 0.006 = 5,424 → 15,424', () => {
    expect(ok(r, 'prepaid').total).toBeCloseTo(15_424);
    expect(r.prepaid?.overageUnits).toBeCloseTo(904_000);
    expect(r.prepaid?.consumedFromPool).toBeCloseTo(2_000_000);
    expect(r.prepaid?.expiredUnits).toBeCloseTo(0);
  });

  it('hybrid: 60 heavy users licensed (1,800) + (240 × 21.25 + 1,000) × 20 × 0.006 = 732 → 2,532 per month', () => {
    expect(ok(r, 'hybrid').monthly[0]).toBeCloseTo(2532);
    expect(ok(r, 'hybrid').total).toBeCloseTo(30_384);
  });

  it('break-even: 30 / (20 × 0.005 × 1.2) = 250 actions vs PAYG, 300 vs prepaid', () => {
    expect(r.breakEven?.vsPayg).toBeCloseTo(250);
    expect(r.breakEven?.vsPrepaid).toBeCloseTo(300);
  });

  it('alerts that the pool covers only 69% of first-year usage (2,000,000 / 2,904,000)', () => {
    expect(r.prepaid?.firstYearCoverage).toBeCloseTo(2_000_000 / 2_904_000);
    expect(r.alerts.map((a) => a.code)).toContain('pool-undersized');
    expect(r.alerts.find((a) => a.code === 'pool-undersized')?.message).toContain('69%');
  });

  it('sensitivity: adoption −50% → 150 users → PAYG (5,550 + 1,000) × 20 × 0.006 × 12 = 9,432', () => {
    expect(r.sensitivity[0].label).toBe('Adoption −50%');
    expect(r.sensitivity[0].totals.payg).toBeCloseTo(9432);
  });

  it('generates vendor questions, including agents and caps', () => {
    expect(r.questions.some((q) => q.includes('agent runs'))).toBe(true);
    expect(r.questions.some((q) => q.includes('spending limits'))).toBe(true);
  });
});

describe('commercial parameters', () => {
  it('annual increase of 10% over 24 months: PAYG 17,424 + 19,166.40 = 36,590.40', () => {
    const r = simulateAi({ ...BASE, durationMonths: 24, annualPriceIncrease: 0.1, models: ['payg'] });
    expect(ok(r, 'payg').monthly[12]).toBeCloseTo(1597.2);
    expect(ok(r, 'payg').total).toBeCloseTo(36_590.4);
  });

  it('discount of 10% applies to PAYG: 242,000 × 0.005 × 0.9 × 1.2 = 1,306.80 per month', () => {
    const r = simulateAi({ ...BASE, discount: 0.1, models: ['payg'] });
    expect(ok(r, 'payg').monthly[0]).toBeCloseTo(1306.8);
  });

  it('monthly cap of 200,000 units: PAYG 1,200 per month and 504,000 units blocked', () => {
    const r = simulateAi({ ...BASE, monthlyCap: 200_000, models: ['payg'] });
    expect(ok(r, 'payg').monthly[0]).toBeCloseTo(1200);
    expect(r.blockedUnits).toBeCloseTo(504_000);
    expect(r.alerts.map((a) => a.code)).toContain('cap-blocks');
  });
});

describe('prepaid pool and expiry', () => {
  it('oversized pool of 6,000,000 expiring: 3,096,000 units lost (51.6%) and an alert', () => {
    const r = simulateAi({ ...BASE, prepaidUnitsPerYear: 6_000_000, models: ['prepaid'] });
    expect(r.prepaid?.expiredUnits).toBeCloseTo(3_096_000);
    expect(r.prepaid?.expiredShare).toBeCloseTo(0.516);
    expect(ok(r, 'prepaid').total).toBeCloseTo(30_000); // 6,000,000 × 0.005, no overage
    expect(r.alerts.map((a) => a.code)).toContain('credits-expire');
  });

  it('non-expiring pool of 3,000,000 over 24 months: 96,000 carried over each year, 192,000 unused at the end', () => {
    const r = simulateAi({ ...BASE, prepaidUnitsPerYear: 3_000_000, creditsExpire: false, durationMonths: 24, models: ['prepaid'] });
    expect(r.prepaid?.expiredUnits).toBe(0);
    expect(r.prepaid?.unusedAtEnd).toBeCloseTo(192_000);
    expect(r.prepaid?.overageUnits).toBeCloseTo(0);
  });

  it('empty pool (0 units): everything is overage, so prepaid costs the same as PAYG', () => {
    const r = simulateAi({ ...BASE, prepaidUnitsPerYear: 0, models: ['prepaid', 'payg'] });
    expect(ok(r, 'prepaid').total).toBeCloseTo(ok(r, 'payg').total);
    expect(r.prepaid?.firstYearCoverage).toBe(0);
  });
});

describe('edge cases', () => {
  it('adoption 0% and no agents: every model costs 0 and a "no usage" alert is raised', () => {
    const r = simulateAi({ ...BASE, adoptionRate: 0, agents: { count: 0, runsPerMonth: 0, actionsPerRun: 0 } });
    expect(ok(r, 'per-user').total).toBe(0);
    expect(ok(r, 'payg').total).toBe(0);
    expect(r.alerts.map((a) => a.code)).toContain('no-usage');
  });

  it('a null price blocks only the models that need it', () => {
    const r = simulateAi({ ...BASE, pricePerUserMonth: null });
    expect(r.models['per-user']).toEqual({ status: 'missing', missing: ['pricePerUserMonth'] });
    expect(r.models.hybrid?.status).toBe('missing');
    expect(r.models.payg?.status).toBe('ok');
    expect(r.breakEven).toBeNull();
  });

  it('a null unit price blocks consumption models and the per-user model when agents are used', () => {
    const r = simulateAi({ ...BASE, unitPrice: null });
    expect(r.models.payg).toEqual({ status: 'missing', missing: ['unitPrice'] });
    expect(r.models['per-user']).toEqual({ status: 'missing', missing: ['unitPrice'] });
  });

  it('the per-user model does not need a unit price when there are no agents', () => {
    const r = simulateAi({ ...BASE, unitPrice: null, agents: { count: 0, runsPerMonth: 0, actionsPerRun: 0 } });
    expect(ok(r, 'per-user').monthly[0]).toBeCloseTo(9000);
  });

  it('the hybrid model needs at least one heavy profile', () => {
    const r = simulateAi({ ...BASE, profiles: BASE.profiles.map((p) => ({ ...p, heavy: false })) });
    expect(r.models.hybrid).toEqual({ status: 'missing', missing: ['heavyProfile'] });
  });

  it('break-even is null-safe when the unit price is 0', () => {
    expect(breakEvenActions({ ...BASE, unitPrice: 0 })).toEqual({ vsPayg: null, vsPrepaid: null });
  });

  it('rejects durations other than 12, 24 or 36 months', () => {
    expect(() => simulateAi({ ...BASE, durationMonths: 18 as 12 })).toThrow();
  });
});
