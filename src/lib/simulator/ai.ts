/**
 * AI Cost Simulator engine (SPEC §5.10.2). Pure functions, no UI.
 *
 * Vocabulary
 * - action: one unit of work (a prompt, an agent action, a request), as counted in usage profiles;
 * - unit: the vendor consumption unit (credit, assist, AI Unit, token…); `unitsPerAction` converts
 *   actions into units (use 1 when the vendor prices per action directly);
 * - all rates are fractions (0.2 = 20%).
 *
 * Prices (for year index y = 0, 1, 2…, f = (1 + annualPriceIncrease)^y)
 * - licence price   = pricePerUserMonth × (1 − discount) × f
 * - prepaid price   = unitPrice × (1 − discount) × f
 * - PAYG price      = unitPrice × (1 − discount) × (1 + paygMarkup) × f
 *
 * Usage, month m (1-based)
 * - active users  = ceil(eligibleUsers × adoptionRate × rampShare(m))
 * - actions/user  = Σ(profile share × profile actions) / Σ(shares)
 * - user units    = active users × actions/user × unitsPerAction
 * - agent units   = agents × runs/month × actions/run × unitsPerAction
 * - billable      = min(units, monthlyCap) when a cap is set; the rest is blocked (not served)
 *
 * Purchase models (monthly cost)
 * - per-user : active users × licence price + billable agent units × PAYG price
 *              (assumption: the licence covers the users' own usage; agents are metered)
 * - payg     : billable units × PAYG price
 * - prepaid  : the pool (prepaidUnitsPerYear) is bought at the start of each 12-month year at the
 *              prepaid price; usage draws from the pool, overage is billed at the PAYG price.
 *              Monthly figures spread the yearly purchase evenly (purchase / 12).
 *              If credits expire, units left at the end of a year are lost; otherwise they carry over.
 * - hybrid   : users of profiles marked `heavy` get a licence; other users and agents are billed
 *              at the PAYG price.
 */
import { clampRate, missingKeys, n, sum, yearFactor, type Maybe, type Result } from './common.ts';

export type ModelId = 'per-user' | 'prepaid' | 'payg' | 'hybrid';
export const MODEL_IDS: readonly ModelId[] = ['per-user', 'prepaid', 'payg', 'hybrid'];

export type Ramp =
  | { type: 'immediate' }
  | { type: 'linear'; months: number }
  | { type: 'steps'; steps: { fromMonth: number; share: number }[] };

export interface UsageProfile {
  id: string;
  label: string;
  /** Share of active users in this profile (fractions, normalised if they do not sum to 1). */
  share: number;
  actionsPerMonth: number;
  /** Users of this profile get a per-user licence in the hybrid model. */
  heavy?: boolean;
}

export interface AiInputs {
  eligibleUsers: number;
  adoptionRate: number;
  ramp: Ramp;
  profiles: UsageProfile[];
  agents: { count: number; runsPerMonth: number; actionsPerRun: number };
  unitsPerAction: Maybe;
  unitPrice: Maybe;
  pricePerUserMonth: Maybe;
  discount: number;
  paygMarkup: number;
  prepaidUnitsPerYear: Maybe;
  creditsExpire: boolean;
  /** Maximum billable units per month; null = no cap. */
  monthlyCap: number | null;
  durationMonths: 12 | 24 | 36;
  annualPriceIncrease: number;
  models: ModelId[];
}

export interface MonthUsage {
  month: number;
  activeUsers: number;
  userUnits: number;
  agentUnits: number;
  units: number;
}

export type ModelOutcome = Result<{ monthly: number[]; total: number; averageMonthly: number }>;

export interface PrepaidDetail {
  purchasedUnits: number;
  consumedFromPool: number;
  overageUnits: number;
  expiredUnits: number;
  /** Expired units / purchased units. */
  expiredShare: number;
  /** Units still in the pool at the end of the term (only when credits do not expire). */
  unusedAtEnd: number;
  /** Prepaid units per year / billable units in year 1. */
  firstYearCoverage: number | null;
}

export interface Alert {
  code: 'pool-undersized' | 'credits-expire' | 'cap-blocks' | 'no-usage';
  message: string;
}

export interface AiResult {
  months: MonthUsage[];
  models: Partial<Record<ModelId, ModelOutcome>>;
  breakEven: { vsPayg: number | null; vsPrepaid: number | null } | null;
  prepaid: PrepaidDetail | null;
  blockedUnits: number;
  sensitivity: SensitivityRow[];
  alerts: Alert[];
  questions: string[];
  assumptions: string[];
}

export interface SensitivityRow {
  label: string;
  totals: Partial<Record<ModelId, number | null>>;
}

// --- Usage --------------------------------------------------------------------------

export function rampShare(ramp: Ramp, month: number): number {
  switch (ramp.type) {
    case 'immediate':
      return 1;
    case 'linear':
      return ramp.months <= 0 ? 1 : Math.min(1, month / ramp.months);
    case 'steps': {
      const reached = ramp.steps.filter((s) => s.fromMonth <= month).sort((a, b) => a.fromMonth - b.fromMonth);
      return reached.length ? clampRate(reached[reached.length - 1].share) : 0;
    }
  }
}

/** ceil that ignores floating-point noise (300.0000001 → 300). */
const ceilSafe = (x: number) => Math.ceil(x - 1e-9);

/** Weighted average actions per user per month for a set of profiles. */
export function actionsPerUser(profiles: UsageProfile[]): number {
  const shares = sum(profiles.map((p) => Math.max(0, p.share)));
  if (shares === 0) return 0;
  return sum(profiles.map((p) => Math.max(0, p.share) * p.actionsPerMonth)) / shares;
}

export function monthlyUsage(input: AiInputs): MonthUsage[] {
  const upa = input.unitsPerAction ?? 0;
  const perUser = actionsPerUser(input.profiles);
  const agentActions = input.agents.count * input.agents.runsPerMonth * input.agents.actionsPerRun;
  const target = input.eligibleUsers * clampRate(input.adoptionRate);
  return Array.from({ length: input.durationMonths }, (_, i) => {
    const month = i + 1;
    const activeUsers = ceilSafe(target * rampShare(input.ramp, month));
    const userUnits = activeUsers * perUser * upa;
    const agentUnits = agentActions * upa;
    return { month, activeUsers, userUnits, agentUnits, units: userUnits + agentUnits };
  });
}

// --- Prices -------------------------------------------------------------------------

interface Prices {
  licence: (y: number) => number;
  prepaid: (y: number) => number;
  payg: (y: number) => number;
}

function prices(input: AiInputs): Prices {
  const f = (y: number) => yearFactor(input.annualPriceIncrease, y);
  return {
    licence: (y) => (input.pricePerUserMonth ?? 0) * (1 - input.discount) * f(y),
    prepaid: (y) => (input.unitPrice ?? 0) * (1 - input.discount) * f(y),
    payg: (y) => (input.unitPrice ?? 0) * (1 - input.discount) * (1 + input.paygMarkup) * f(y),
  };
}

const yearOf = (month: number) => Math.floor((month - 1) / 12);
const capUnits = (units: number, cap: number | null) => (cap === null ? units : Math.min(units, Math.max(0, cap)));

// --- Models -------------------------------------------------------------------------

function outcome(monthly: number[]): ModelOutcome {
  const total = sum(monthly);
  return { status: 'ok', monthly, total, averageMonthly: monthly.length ? total / monthly.length : 0 };
}

function requiredFor(model: ModelId, input: AiInputs): string[] {
  const agentsUsed = input.agents.count * input.agents.runsPerMonth * input.agents.actionsPerRun > 0;
  const consumption = { unitPrice: input.unitPrice, unitsPerAction: input.unitsPerAction };
  switch (model) {
    case 'per-user':
      return missingKeys({ pricePerUserMonth: input.pricePerUserMonth, ...(agentsUsed ? consumption : {}) });
    case 'payg':
      return missingKeys(consumption);
    case 'prepaid':
      return missingKeys({ ...consumption, prepaidUnitsPerYear: input.prepaidUnitsPerYear });
    case 'hybrid': {
      const keys = missingKeys({ pricePerUserMonth: input.pricePerUserMonth, ...consumption });
      if (!input.profiles.some((p) => p.heavy)) keys.push('heavyProfile');
      return keys;
    }
  }
}

function perUserModel(input: AiInputs, months: MonthUsage[], p: Prices): number[] {
  return months.map((m) => {
    const y = yearOf(m.month);
    return m.activeUsers * p.licence(y) + capUnits(m.agentUnits, input.monthlyCap) * p.payg(y);
  });
}

function paygModel(input: AiInputs, months: MonthUsage[], p: Prices): number[] {
  return months.map((m) => capUnits(m.units, input.monthlyCap) * p.payg(yearOf(m.month)));
}

function prepaidModel(input: AiInputs, months: MonthUsage[], p: Prices): { monthly: number[]; detail: PrepaidDetail } {
  const pool = Math.max(0, n(input.prepaidUnitsPerYear));
  let balance = 0;
  let purchasedUnits = 0;
  let consumedFromPool = 0;
  let overageUnits = 0;
  let expiredUnits = 0;
  const monthly: number[] = [];
  for (const m of months) {
    const y = yearOf(m.month);
    if ((m.month - 1) % 12 === 0) {
      // Start of a 12-month year: expire (or carry over) the remaining balance, then buy the pool.
      if (input.creditsExpire) {
        expiredUnits += balance;
        balance = 0;
      }
      balance += pool;
      purchasedUnits += pool;
    }
    const billable = capUnits(m.units, input.monthlyCap);
    const draw = Math.min(balance, billable);
    balance -= draw;
    consumedFromPool += draw;
    const overage = billable - draw;
    overageUnits += overage;
    monthly.push((pool * p.prepaid(y)) / 12 + overage * p.payg(y));
  }
  // End of term: remaining units expire if credits expire, otherwise they are left unused.
  let unusedAtEnd = 0;
  if (input.creditsExpire) expiredUnits += balance;
  else unusedAtEnd = balance;
  const year1 = sum(months.filter((m) => m.month <= 12).map((m) => capUnits(m.units, input.monthlyCap)));
  return {
    monthly,
    detail: {
      purchasedUnits,
      consumedFromPool,
      overageUnits,
      expiredUnits,
      expiredShare: purchasedUnits > 0 ? expiredUnits / purchasedUnits : 0,
      unusedAtEnd,
      firstYearCoverage: year1 > 0 ? pool / year1 : null,
    },
  };
}

function hybridModel(input: AiInputs, months: MonthUsage[], p: Prices): number[] {
  const heavyShare = sum(input.profiles.filter((x) => x.heavy).map((x) => Math.max(0, x.share)));
  const allShare = sum(input.profiles.map((x) => Math.max(0, x.share)));
  const lightProfiles = input.profiles.filter((x) => !x.heavy);
  const lightActions = actionsPerUser(lightProfiles);
  const upa = n(input.unitsPerAction);
  return months.map((m) => {
    const y = yearOf(m.month);
    const licensed = allShare > 0 ? ceilSafe((m.activeUsers * heavyShare) / allShare) : 0;
    const others = m.activeUsers - licensed;
    const units = others * lightActions * upa + m.agentUnits;
    return licensed * p.licence(y) + capUnits(units, input.monthlyCap) * p.payg(y);
  });
}

/** Totals per model only (used by the sensitivity analysis). */
function computeModels(input: AiInputs): {
  models: Partial<Record<ModelId, ModelOutcome>>;
  prepaid: PrepaidDetail | null;
} {
  const months = monthlyUsage(input);
  const p = prices(input);
  const models: Partial<Record<ModelId, ModelOutcome>> = {};
  let prepaid: PrepaidDetail | null = null;
  for (const model of input.models) {
    const missing = requiredFor(model, input);
    if (missing.length) {
      models[model] = { status: 'missing', missing };
      continue;
    }
    if (model === 'per-user') models[model] = outcome(perUserModel(input, months, p));
    if (model === 'payg') models[model] = outcome(paygModel(input, months, p));
    if (model === 'hybrid') models[model] = outcome(hybridModel(input, months, p));
    if (model === 'prepaid') {
      const r = prepaidModel(input, months, p);
      models[model] = outcome(r.monthly);
      prepaid = r.detail;
    }
  }
  return { models, prepaid };
}

/**
 * Break-even in actions per user per month: above this volume the per-user licence is cheaper
 * than buying the same actions as units. = pricePerUserMonth / (unitsPerAction × unit price),
 * with the PAYG price (unitPrice × (1 + markup)) or the prepaid price (unitPrice). The discount
 * applies to both sides and cancels out.
 */
export function breakEvenActions(input: Pick<AiInputs, 'pricePerUserMonth' | 'unitPrice' | 'unitsPerAction' | 'paygMarkup'>) {
  if (missingKeys({ a: input.pricePerUserMonth, b: input.unitPrice, c: input.unitsPerAction }).length) return null;
  const perAction = n(input.unitsPerAction) * n(input.unitPrice);
  if (perAction <= 0) return { vsPayg: null, vsPrepaid: null };
  return {
    vsPayg: n(input.pricePerUserMonth) / (perAction * (1 + input.paygMarkup)),
    vsPrepaid: n(input.pricePerUserMonth) / perAction,
  };
}

function totalsOf(models: Partial<Record<ModelId, ModelOutcome>>): Partial<Record<ModelId, number | null>> {
  return Object.fromEntries(
    Object.entries(models).map(([k, v]) => [k, v && v.status === 'ok' ? v.total : null]),
  ) as Partial<Record<ModelId, number | null>>;
}

/** Totals when adoption or usage is 50% lower or higher (adoption capped at 100%). */
export function sensitivity(input: AiInputs): SensitivityRow[] {
  const scaleUsage = (k: number): AiInputs => ({
    ...input,
    profiles: input.profiles.map((p) => ({ ...p, actionsPerMonth: p.actionsPerMonth * k })),
    agents: { ...input.agents, runsPerMonth: input.agents.runsPerMonth * k },
  });
  const rows: [string, AiInputs][] = [
    ['Adoption −50%', { ...input, adoptionRate: clampRate(input.adoptionRate * 0.5) }],
    ['Adoption +50%', { ...input, adoptionRate: clampRate(input.adoptionRate * 1.5) }],
    ['Usage −50%', scaleUsage(0.5)],
    ['Usage +50%', scaleUsage(1.5)],
  ];
  return rows.map(([label, scenario]) => ({ label, totals: totalsOf(computeModels(scenario).models) }));
}

function alertsFor(input: AiInputs, months: MonthUsage[], prepaid: PrepaidDetail | null, blocked: number): Alert[] {
  const alerts: Alert[] = [];
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  if (sum(months.map((m) => m.units)) === 0 && sum(months.map((m) => m.activeUsers)) === 0) {
    alerts.push({ code: 'no-usage', message: 'No users or agents are in scope: check adoption, users and agent settings.' });
  }
  if (prepaid && prepaid.firstYearCoverage !== null && prepaid.firstYearCoverage < 1) {
    alerts.push({
      code: 'pool-undersized',
      message: `Your prepaid pool covers only ${pct(prepaid.firstYearCoverage)} of projected first-year usage: expect overage at PAYG rates.`,
    });
  }
  if (prepaid && prepaid.expiredShare > 0.4) {
    alerts.push({ code: 'credits-expire', message: `More than 40% of prepaid credits would expire unused (${pct(prepaid.expiredShare)}).` });
  }
  if (blocked > 0) {
    alerts.push({
      code: 'cap-blocks',
      message: `The monthly cap would block ${Math.round(blocked).toLocaleString('en-US')} units over the term: part of the demand would not be served.`,
    });
  }
  return alerts;
}

function questionsFor(input: AiInputs): string[] {
  const q = ['How is one unit consumed, per feature and per agent action, and can the rates change during the term?'];
  q.push('Which consumption reports are available (by user, agent and feature), and can they be exported or accessed by API?');
  if (input.models.includes('prepaid') || input.creditsExpire) {
    q.push('Do unused prepaid units expire, when, and can rollover to the next period be negotiated?');
  }
  if (input.models.includes('payg') || input.models.includes('prepaid') || input.models.includes('hybrid')) {
    q.push('What is the pay-as-you-go rate compared with prepaid capacity, and is overage billed automatically?');
  }
  if (input.monthlyCap === null) {
    q.push('Can we set hard spending limits per user, group and agent, and what happens when a limit is reached?');
  }
  if (input.agents.count > 0) {
    q.push('How are agent runs metered, and are failed, retried or test executions billed?');
  }
  q.push('Is there a cap on unit and licence price increases at renewal?');
  return q;
}

function assumptionsFor(input: AiInputs): string[] {
  const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
  const a = [
    `${input.eligibleUsers.toLocaleString('en-US')} eligible users, ${pct(input.adoptionRate)} adoption, ramp: ${input.ramp.type === 'linear' ? `linear over ${input.ramp.months} months` : input.ramp.type}.`,
    `${Math.round(actionsPerUser(input.profiles) * 10) / 10} actions per active user per month on average (weighted by profile shares).`,
    `${input.agents.count} agents × ${input.agents.runsPerMonth} runs/month × ${input.agents.actionsPerRun} actions/run.`,
    `Discount ${pct(input.discount)} on list prices; pay-as-you-go markup ${pct(input.paygMarkup)}; prices rise ${pct(input.annualPriceIncrease)} per year.`,
    'Per-user licences cover the licensed users’ own usage; agent usage is billed as consumption.',
    'Prepaid pools are bought at the start of each 12-month year; monthly figures spread that purchase evenly.',
    input.creditsExpire ? 'Unused prepaid units expire at the end of each year.' : 'Unused prepaid units carry over to the next year.',
    input.monthlyCap === null ? 'No monthly consumption cap.' : `Monthly consumption capped at ${input.monthlyCap.toLocaleString('en-US')} units.`,
  ];
  return a;
}

/** Full simulation. Models whose inputs are missing come back with status "missing". */
export function simulateAi(input: AiInputs): AiResult {
  if (![12, 24, 36].includes(input.durationMonths)) {
    throw new Error('durationMonths must be 12, 24 or 36');
  }
  const months = monthlyUsage(input);
  const { models, prepaid } = computeModels(input);
  const blockedUnits =
    input.monthlyCap === null ? 0 : sum(months.map((m) => Math.max(0, m.units - Math.max(0, input.monthlyCap ?? 0))));
  return {
    months,
    models,
    breakEven: breakEvenActions(input),
    prepaid,
    blockedUnits,
    sensitivity: sensitivity(input),
    alerts: alertsFor(input, months, prepaid, blockedUnits),
    questions: questionsFor(input),
    assumptions: assumptionsFor(input),
  };
}
