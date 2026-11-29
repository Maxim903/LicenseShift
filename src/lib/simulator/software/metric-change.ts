/**
 * Metric change impact (SPEC §5.10.3, module 2). Pure functions.
 *
 * Each side (before / after) has a quantity on its metric, an optional contractual minimum
 * and a unit price per year:
 * - billed quantity = max(quantity, minimum)
 * - annual cost     = billed quantity × unit price
 * - cumulative cost over N years with a yearly increase i: Σ annual × (1 + i)^(y − 1)
 *
 * Perpetual with maintenance vs subscription:
 * - perpetual cumulative after year y = licence cost (0 if already owned) + Σ maintenance × (1 + i_m)^(k − 1)
 * - subscription cumulative after y   = Σ subscription × (1 + i_s)^(k − 1)
 * - crossover year = first year in which the cumulative subscription cost exceeds the cumulative
 *   perpetual cost (null if it does not happen within the horizon).
 */
import { missingKeys, n, relativeChange, sum, type Maybe, type Result } from '../common.ts';

export interface MetricSide {
  /** Optional metric id from src/content/metrics (for display only). */
  metric?: string | null;
  quantity: number;
  minimumQuantity?: number | null;
  /** Price per unit of the metric per year. */
  unitPrice: Maybe;
  /** Yearly price increase used for cumulative costs. */
  annualIncrease?: number;
}

export interface MetricChangeInputs {
  before: MetricSide;
  after: MetricSide;
}

const cumulative = (annual: number, increase: number, years: number) =>
  sum(Array.from({ length: years }, (_, i) => annual * (1 + increase) ** i));

export type MetricChangeResult = Result<{
  before: { billedQuantity: number; annualCost: number; cumulative3: number; cumulative5: number };
  after: { billedQuantity: number; annualCost: number; cumulative3: number; cumulative5: number };
  annualDifference: number;
  /** (after − before) / before, null when the before cost is 0. */
  annualDifferencePct: number | null;
  cumulativeDifference3: number;
  cumulativeDifference5: number;
}>;

export function simulateMetricChange(input: MetricChangeInputs): MetricChangeResult {
  const missing = missingKeys({ beforeUnitPrice: input.before.unitPrice, afterUnitPrice: input.after.unitPrice });
  if (missing.length) return { status: 'missing', missing };
  const side = (s: MetricSide) => {
    const billedQuantity = Math.max(0, s.quantity, s.minimumQuantity ?? 0);
    const annualCost = billedQuantity * n(s.unitPrice);
    const inc = s.annualIncrease ?? 0;
    return { billedQuantity, annualCost, cumulative3: cumulative(annualCost, inc, 3), cumulative5: cumulative(annualCost, inc, 5) };
  };
  const before = side(input.before);
  const after = side(input.after);
  return {
    status: 'ok',
    before,
    after,
    annualDifference: after.annualCost - before.annualCost,
    annualDifferencePct: relativeChange(before.annualCost, after.annualCost),
    cumulativeDifference3: after.cumulative3 - before.cumulative3,
    cumulativeDifference5: after.cumulative5 - before.cumulative5,
  };
}

export interface PerpetualVsSubscriptionInputs {
  /** One-off licence purchase; 0 when the perpetual licences are already owned. */
  licenceCost: Maybe;
  annualMaintenance: Maybe;
  maintenanceIncrease: number;
  annualSubscription: Maybe;
  subscriptionIncrease: number;
  horizonYears: number;
}

export type PerpetualVsSubscriptionResult = Result<{
  years: { year: number; perpetualCumulative: number; subscriptionCumulative: number }[];
  crossoverYear: number | null;
  /** Subscription cumulative − perpetual cumulative at the horizon. */
  differenceAtHorizon: number;
}>;

export function perpetualVsSubscription(input: PerpetualVsSubscriptionInputs): PerpetualVsSubscriptionResult {
  const missing = missingKeys({
    licenceCost: input.licenceCost,
    annualMaintenance: input.annualMaintenance,
    annualSubscription: input.annualSubscription,
  });
  if (missing.length) return { status: 'missing', missing };
  let perp = n(input.licenceCost);
  let sub = 0;
  let crossoverYear: number | null = null;
  const years = [];
  for (let y = 1; y <= Math.max(1, input.horizonYears); y++) {
    perp += n(input.annualMaintenance) * (1 + input.maintenanceIncrease) ** (y - 1);
    sub += n(input.annualSubscription) * (1 + input.subscriptionIncrease) ** (y - 1);
    if (crossoverYear === null && sub > perp + 1e-9) crossoverYear = y;
    years.push({ year: y, perpetualCumulative: perp, subscriptionCumulative: sub });
  }
  return { status: 'ok', years, crossoverYear, differenceAtHorizon: sub - perp };
}
