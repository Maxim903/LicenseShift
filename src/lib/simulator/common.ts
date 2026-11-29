/**
 * Shared types and helpers for the simulator engine.
 *
 * Rules (project guidelines, SPEC §5.10.1):
 * - pure functions only, no UI or DOM dependency;
 * - a price that is not public is `null`: the engine never guesses it and returns
 *   `{ status: 'missing' }` listing the inputs the user must enter;
 * - rates are fractions (0.2 = 20%), money amounts are plain numbers in the
 *   scenario currency (no conversion).
 */

/** A value the user may still have to enter (null = not public / unknown). */
export type Maybe = number | null;

export interface Missing {
  status: 'missing';
  /** Keys of the inputs that must be entered before a result can be shown. */
  missing: string[];
}

export type Result<T> = ({ status: 'ok' } & T) | Missing;

/** Returns the keys whose value is null, undefined or not a finite number. */
export function missingKeys(values: Record<string, Maybe | undefined>): string[] {
  return Object.entries(values)
    .filter(([, v]) => v === null || v === undefined || !Number.isFinite(v))
    .map(([k]) => k);
}

/** Narrows a Maybe that `missingKeys` has already checked. */
export function n(value: Maybe | undefined): number {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    throw new Error('Internal error: missing value used after validation');
  }
  return value;
}

export const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

/** Clamps a rate to [0, max]. */
export const clampRate = (r: number, max = 1): number => Math.min(max, Math.max(0, r));

/** Relative difference (after − before) / before, or null when before is 0. */
export function relativeChange(before: number, after: number): number | null {
  return before === 0 ? null : (after - before) / before;
}

/**
 * Price factor for a given 0-based year index with a yearly increase:
 * (1 + increase) ^ yearIndex. Year 0 uses the base price.
 */
export const yearFactor = (annualIncrease: number, yearIndex: number): number =>
  (1 + annualIncrease) ** yearIndex;

// --- Default values from pricing_rules (SPEC §4.7) -----------------------------------

export interface PricingParameter {
  key: string;
  label: string;
  value: number | null;
  unit: string | null;
  as_of: string | null;
  source: string | null;
  metric?: string | null;
  editable?: boolean;
  note?: string | null;
}

export interface DefaultValue {
  value: Maybe;
  label: string;
  unit: string | null;
  as_of: string | null;
  source: string | null;
  note: string | null;
}

/**
 * Turns the parameters of a pricing_rules entry into a map of default values,
 * keeping source and date so the UI can show "source · as of YYYY-MM-DD".
 */
export function defaultsFromPricingRule(parameters: PricingParameter[]): Record<string, DefaultValue> {
  return Object.fromEntries(
    parameters.map((p) => [
      p.key,
      { value: p.value, label: p.label, unit: p.unit, as_of: p.as_of, source: p.source, note: p.note ?? null },
    ]),
  );
}
