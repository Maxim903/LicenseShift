/**
 * Harvesting & right-sizing (SPEC §5.10.3, module 4). Pure functions.
 *
 * - unassigned licences      = max(0, owned − assigned)              (fully recoverable)
 * - inactive users            = the count entered, or floor(assigned × %), never above assigned
 * - recoverable inactive      = floor(inactive × recoverable share)
 * - recoverable licences      = unassigned + recoverable inactive
 * - annual saving             = recoverable × unit price per year
 * - saving at next renewal    = annual saving (by reducing the quantity renewed)
 * - first-year saving         = unassigned × price + recoverable inactive × price × (12 − delay) / 12
 * - cost of inaction (3 years) = Σ annual saving × (1 + price increase)^y, y = 0..2
 */
import { missingKeys, n, sum, type Maybe, type Result } from '../common.ts';

export interface HarvestingInputs {
  owned: number;
  assigned: number;
  inactive: { type: 'count'; value: number } | { type: 'percent'; value: number };
  /** Inactivity threshold shown in the assumptions (30, 60 or 90 days). */
  inactiveThresholdDays: 30 | 60 | 90;
  /** Price per licence per year. */
  unitPrice: Maybe;
  /** Share of inactive licences that can actually be reclaimed (0–1). */
  recoverableShare: number;
  /** Months before a reclaimed licence can be reassigned or removed. */
  reassignmentDelayMonths: number;
  annualPriceIncrease: number;
}

export type HarvestingResult = Result<{
  unassigned: number;
  inactiveUsers: number;
  recoverableInactive: number;
  recoverable: number;
  annualSaving: number;
  savingAtNextRenewal: number;
  firstYearSaving: number;
  costOfInaction3Years: number;
  /** recoverable / owned (null when owned is 0). */
  recoverableShareOfOwned: number | null;
}>;

export function simulateHarvesting(input: HarvestingInputs): HarvestingResult {
  const missing = missingKeys({ unitPrice: input.unitPrice });
  if (missing.length) return { status: 'missing', missing };
  const price = n(input.unitPrice);
  const owned = Math.max(0, input.owned);
  const assigned = Math.max(0, Math.min(input.assigned, owned));
  const unassigned = owned - assigned;
  const inactiveUsers = Math.min(
    assigned,
    Math.max(0, input.inactive.type === 'count' ? input.inactive.value : Math.floor(assigned * input.inactive.value + 1e-9)),
  );
  const recoverableInactive = Math.floor(inactiveUsers * Math.min(1, Math.max(0, input.recoverableShare)) + 1e-9);
  const recoverable = unassigned + recoverableInactive;
  const annualSaving = recoverable * price;
  const delayShare = Math.max(0, 12 - Math.max(0, input.reassignmentDelayMonths)) / 12;
  return {
    status: 'ok',
    unassigned,
    inactiveUsers,
    recoverableInactive,
    recoverable,
    annualSaving,
    savingAtNextRenewal: annualSaving,
    firstYearSaving: unassigned * price + recoverableInactive * price * delayShare,
    costOfInaction3Years: sum([0, 1, 2].map((y) => annualSaving * (1 + input.annualPriceIncrease) ** y)),
    recoverableShareOfOwned: owned > 0 ? recoverable / owned : null,
  };
}
