/** Plain-text summaries and CSV exports for the Software Cost Simulator modules. Pure functions. */
import type { RenewalInputs, RenewalResult } from './software/renewal.ts';
import type { MetricChangeResult, PerpetualVsSubscriptionResult } from './software/metric-change.ts';
import type { CoreInputs, CoreResult } from './software/cores.ts';
import type { HarvestingInputs, HarvestingResult } from './software/harvesting.ts';
import { SIMULATOR_DISCLAIMER, formatAmount, formatNumber } from './export.ts';

const pct = (x: number | null) => (x === null ? 'n/a' : `${formatNumber(x * 100, 1)}%`);
const csvCell = (v: string | number) => {
  const s = typeof v === 'number' ? String(Math.round(v * 100) / 100) : v;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCsv = (rows: (string | number)[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\n') + '\n';

const footer = (url?: string) => [...(url ? ['', `Scenario: ${url}`] : []), '', SIMULATOR_DISCLAIMER];
const missingLine = (missing: string[]) => [`Not computed: enter ${missing.join(', ')}.`];

export function renewalSummary(input: RenewalInputs, r: RenewalResult, currency: string, url?: string): string {
  const m = (v: number) => formatAmount(v, currency);
  const head = [`Renewal estimate — ${formatNumber(input.quantity)} licences, ${input.termYears}-year term`, ''];
  if (r.status === 'missing') return [...head, ...missingLine(r.missing), ...footer(url)].join('\n');
  return [
    ...head,
    `Current annual cost: ${m(r.currentAnnualCost)}`,
    `New net unit price: ${m(r.netNewUnitPrice)} per year (${pct(r.unitPriceChange)} vs current)`,
    `Renew as is: ${m(r.renewAsIs.total)} over the term (${m(r.extraCostOverTerm)} more than today)`,
    `Right-size first (${formatNumber(r.rightSizedQuantity)} licences): ${m(r.rightSizeFirst.total)} (saves ${m(r.rightSizingSaving)})`,
    ...(r.withCap ? [`Multi-year commitment with capped increases: ${m(r.withCap.total)} (saves ${m(r.withCap.saving)})`] : []),
    ...footer(url),
  ].join('\n');
}

export function renewalCsv(r: RenewalResult): string {
  if (r.status === 'missing') return toCsv([['missing', ...r.missing]]);
  return toCsv([
    ['year', 'as_is_unit_price', 'as_is_cost', 'right_sized_cost', 'capped_cost'],
    ...r.renewAsIs.years.map((y, i) => [y.year, y.unitPrice, y.cost, r.rightSizeFirst.years[i].cost, r.withCap ? r.withCap.years[i].cost : '']),
    ['total', '', r.renewAsIs.total, r.rightSizeFirst.total, r.withCap ? r.withCap.total : ''],
  ]);
}

export function metricSummary(r: MetricChangeResult, labels: { before: string; after: string }, currency: string, url?: string): string {
  const m = (v: number) => formatAmount(v, currency);
  const head = [`Metric change — ${labels.before} → ${labels.after}`, ''];
  if (r.status === 'missing') return [...head, ...missingLine(r.missing), ...footer(url)].join('\n');
  return [
    ...head,
    `Annual cost before: ${m(r.before.annualCost)} (${formatNumber(r.before.billedQuantity)} billed)`,
    `Annual cost after: ${m(r.after.annualCost)} (${formatNumber(r.after.billedQuantity)} billed)`,
    `Difference: ${m(r.annualDifference)} per year (${pct(r.annualDifferencePct)})`,
    `Cumulative difference: ${m(r.cumulativeDifference3)} over 3 years, ${m(r.cumulativeDifference5)} over 5 years`,
    ...footer(url),
  ].join('\n');
}

export function metricCsv(r: MetricChangeResult): string {
  if (r.status === 'missing') return toCsv([['missing', ...r.missing]]);
  return toCsv([
    ['side', 'billed_quantity', 'annual_cost', 'cumulative_3_years', 'cumulative_5_years'],
    ['before', r.before.billedQuantity, r.before.annualCost, r.before.cumulative3, r.before.cumulative5],
    ['after', r.after.billedQuantity, r.after.annualCost, r.after.cumulative3, r.after.cumulative5],
  ]);
}

export function perpetualSummary(r: PerpetualVsSubscriptionResult, currency: string, url?: string): string {
  const m = (v: number) => formatAmount(v, currency);
  const head = ['Perpetual with maintenance vs subscription', ''];
  if (r.status === 'missing') return [...head, ...missingLine(r.missing), ...footer(url)].join('\n');
  const last = r.years[r.years.length - 1];
  return [
    ...head,
    `After ${last.year} years: perpetual ${m(last.perpetualCumulative)}, subscription ${m(last.subscriptionCumulative)}`,
    r.crossoverYear === null
      ? 'The subscription stays cheaper over the whole horizon.'
      : `The subscription becomes the more expensive option in year ${r.crossoverYear}.`,
    ...footer(url),
  ].join('\n');
}

export function perpetualCsv(r: PerpetualVsSubscriptionResult): string {
  if (r.status === 'missing') return toCsv([['missing', ...r.missing]]);
  return toCsv([['year', 'perpetual_cumulative', 'subscription_cumulative'], ...r.years.map((y) => [y.year, y.perpetualCumulative, y.subscriptionCumulative])]);
}

export function coresSummary(input: CoreInputs, r: CoreResult, currency: string, url?: string): string {
  const m = (v: number) => formatAmount(v, currency);
  const lines = [`Core-based licensing — ${input.hosts} hosts × ${input.processorsPerHost} processors × ${input.coresPerProcessor} cores, ${input.vmsPerHost} VMs per host`, ''];
  if (r.host) lines.push(r.host.status === 'ok' ? `License whole hosts: ${formatNumber(r.host.licences)} core licences, ${formatNumber(r.host.packs)} packs, ${m(r.host.cost)}` : `License whole hosts: not computed, enter ${r.host.missing.join(', ')}`);
  if (r.vm) lines.push(r.vm.status === 'ok' ? `License each VM: ${formatNumber(r.vm.licences)} core licences, ${formatNumber(r.vm.packs)} packs, ${m(r.vm.cost)}` : `License each VM: not computed, enter ${r.vm.missing.join(', ')}`);
  if (r.cheapest) lines.push(`Lowest cost: ${r.cheapest === 'host' ? 'licensing whole hosts' : 'licensing each VM'}`);
  return [...lines, ...footer(url)].join('\n');
}

export function coresCsv(r: CoreResult): string {
  const rows: (string | number)[][] = [['option', 'licences', 'packs', 'cost']];
  for (const [k, o] of [['host', r.host], ['vm', r.vm]] as const) {
    if (o) rows.push(o.status === 'ok' ? [k, o.licences, o.packs, o.cost] : [k, 'missing', o.missing.join(' '), '']);
  }
  return toCsv(rows);
}

export function harvestingSummary(input: HarvestingInputs, r: HarvestingResult, currency: string, url?: string): string {
  const m = (v: number) => formatAmount(v, currency);
  const head = [`Harvesting & right-sizing — ${formatNumber(input.owned)} licences owned, inactive for ${input.inactiveThresholdDays}+ days`, ''];
  if (r.status === 'missing') return [...head, ...missingLine(r.missing), ...footer(url)].join('\n');
  return [
    ...head,
    `Recoverable licences: ${formatNumber(r.recoverable)} (${formatNumber(r.unassigned)} unassigned + ${formatNumber(r.recoverableInactive)} inactive)`,
    `Annual saving: ${m(r.annualSaving)}; first year: ${m(r.firstYearSaving)}`,
    `Saving at next renewal: ${m(r.savingAtNextRenewal)}`,
    `Cost of inaction over 3 years: ${m(r.costOfInaction3Years)}`,
    ...footer(url),
  ].join('\n');
}

export function harvestingCsv(r: HarvestingResult): string {
  if (r.status === 'missing') return toCsv([['missing', ...r.missing]]);
  return toCsv([
    ['item', 'value'],
    ['unassigned', r.unassigned], ['inactive_users', r.inactiveUsers], ['recoverable_inactive', r.recoverableInactive],
    ['recoverable', r.recoverable], ['annual_saving', r.annualSaving], ['first_year_saving', r.firstYearSaving],
    ['saving_at_next_renewal', r.savingAtNextRenewal], ['cost_of_inaction_3_years', r.costOfInaction3Years],
  ]);
}
