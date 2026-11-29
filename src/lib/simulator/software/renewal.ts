/**
 * Renewal & price increase (SPEC §5.10.3, module 1). Pure functions.
 *
 * Unit prices are per licence per year.
 * - current annual cost   = quantity × current unit price
 * - new list unit price   = current × (1 + increase %)  or the announced new price
 * - net new unit price    = new list price × (1 − discount)
 * - right-sized quantity  = ceil(quantity × (1 + volume change)), never below 0
 * - cost in year y (1-based) = quantity × net new price × (1 + indexation)^(y − 1)
 * - with a multi-year cap, the yearly indexation is min(indexation, cap)
 */
import { missingKeys, n, relativeChange, sum, type Maybe, type Result } from '../common.ts';

export interface RenewalInputs {
  quantity: number;
  currentUnitPrice: Maybe;
  increase: { type: 'percent'; value: number } | { type: 'newPrice'; value: Maybe };
  /** Planned change in quantity, e.g. −0.1 for 10% fewer licences. */
  volumeChange: number;
  discount: number;
  termYears: 1 | 2 | 3 | 4 | 5;
  annualIndexation: number;
  /** Cap on the yearly increase negotiated for a multi-year commitment; null = no cap. */
  increaseCap: number | null;
}

export interface YearCost {
  year: number;
  unitPrice: number;
  cost: number;
}

export type RenewalResult = Result<{
  currentAnnualCost: number;
  newListUnitPrice: number;
  netNewUnitPrice: number;
  /** Change of the net unit price compared with the current price (null if current is 0). */
  unitPriceChange: number | null;
  rightSizedQuantity: number;
  renewAsIs: { years: YearCost[]; total: number };
  rightSizeFirst: { years: YearCost[]; total: number };
  /** Total as-is over the term minus the current annual cost × term. */
  extraCostOverTerm: number;
  /** Saving of right-sizing before renewing (as-is total − right-sized total). */
  rightSizingSaving: number;
  /** Multi-year commitment with a cap on yearly increases; null when no cap is given. */
  withCap: { years: YearCost[]; total: number; saving: number } | null;
}>;

function schedule(quantity: number, firstYearPrice: number, indexation: number, termYears: number): { years: YearCost[]; total: number } {
  const years = Array.from({ length: termYears }, (_, i) => {
    const unitPrice = firstYearPrice * (1 + indexation) ** i;
    return { year: i + 1, unitPrice, cost: quantity * unitPrice };
  });
  return { years, total: sum(years.map((y) => y.cost)) };
}

export function simulateRenewal(input: RenewalInputs): RenewalResult {
  const missing = missingKeys({
    currentUnitPrice: input.currentUnitPrice,
    ...(input.increase.type === 'newPrice' ? { newUnitPrice: input.increase.value } : {}),
  });
  if (missing.length) return { status: 'missing', missing };

  const current = n(input.currentUnitPrice);
  const quantity = Math.max(0, input.quantity);
  const newList = input.increase.type === 'percent' ? current * (1 + input.increase.value) : n(input.increase.value);
  const netNew = newList * (1 - input.discount);
  const rightSized = Math.max(0, Math.ceil(quantity * (1 + input.volumeChange) - 1e-9));
  const currentAnnualCost = quantity * current;

  const renewAsIs = schedule(quantity, netNew, input.annualIndexation, input.termYears);
  const rightSizeFirst = schedule(rightSized, netNew, input.annualIndexation, input.termYears);
  const withCap =
    input.increaseCap === null
      ? null
      : (() => {
          const s = schedule(quantity, netNew, Math.min(input.annualIndexation, input.increaseCap), input.termYears);
          return { ...s, saving: renewAsIs.total - s.total };
        })();

  return {
    status: 'ok',
    currentAnnualCost,
    newListUnitPrice: newList,
    netNewUnitPrice: netNew,
    unitPriceChange: relativeChange(current, netNew),
    rightSizedQuantity: rightSized,
    renewAsIs,
    rightSizeFirst,
    extraCostOverTerm: renewAsIs.total - currentAnnualCost * input.termYears,
    rightSizingSaving: renewAsIs.total - rightSizeFirst.total,
    withCap,
  };
}
