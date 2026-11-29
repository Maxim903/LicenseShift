/**
 * Exports for simulator results (SPEC §5.10.1): plain-text summary and CSV.
 * Pure functions; the UI only copies or downloads the returned strings.
 */
import type { AiInputs, AiResult, ModelId } from './ai.ts';

export const MODEL_LABELS: Record<ModelId, string> = {
  'per-user': 'Per-user licences',
  prepaid: 'Prepaid pool',
  payg: 'Pay-as-you-go',
  hybrid: 'Hybrid (licences for intensive users)',
};

/** Short labels for charts and table headers. */
export const MODEL_SHORT_LABELS: Record<ModelId, string> = {
  'per-user': 'Per user',
  prepaid: 'Prepaid',
  payg: 'PAYG',
  hybrid: 'Hybrid',
};

export const SIMULATOR_DISCLAIMER =
  'Indicative estimate based on public list prices and your assumptions. Not a quote. Verify with your vendor or reseller.';

/** Currency amount: 2 decimals below 100, none above. */
export function formatAmount(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: Math.abs(amount) < 100 ? 2 : 0,
    minimumFractionDigits: 0,
  }).format(amount);
}

export const formatNumber = (x: number, digits = 0) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(x);

/** Cheapest model among those computed, or null. */
export function cheapestModel(result: AiResult): ModelId | null {
  let best: [ModelId, number] | null = null;
  for (const [id, m] of Object.entries(result.models) as [ModelId, AiResult['models'][ModelId]][]) {
    if (m && m.status === 'ok' && (best === null || m.total < best[1])) best = [id, m.total];
  }
  return best ? best[0] : null;
}

export interface SummaryContext {
  vendorLabel: string;
  unitName: string;
  currency: string;
  url?: string;
}

export function aiSummaryText(input: AiInputs, result: AiResult, ctx: SummaryContext): string {
  const lines: string[] = [];
  lines.push(`AI cost estimate — ${ctx.vendorLabel} (${input.durationMonths} months)`);
  lines.push('');
  lines.push('Estimated total cost by purchase model:');
  const cheapest = cheapestModel(result);
  for (const id of input.models) {
    const m = result.models[id];
    if (!m) continue;
    lines.push(
      m.status === 'ok'
        ? `- ${MODEL_LABELS[id]}: ${formatAmount(m.total, ctx.currency)} (${formatAmount(m.averageMonthly, ctx.currency)} per month on average)${id === cheapest ? ' — lowest' : ''}`
        : `- ${MODEL_LABELS[id]}: not computed, missing ${m.missing.join(', ')}`,
    );
  }
  if (result.breakEven?.vsPayg) {
    lines.push('');
    lines.push(`Break-even: the per-user licence is cheaper above ${formatNumber(result.breakEven.vsPayg, 1)} actions per user per month (vs pay-as-you-go).`);
  }
  if (result.prepaid) {
    lines.push(`Prepaid pool: ${formatNumber(result.prepaid.expiredUnits)} ${ctx.unitName} units expire unused (${formatNumber(result.prepaid.expiredShare * 100, 1)}%), ${formatNumber(result.prepaid.overageUnits)} billed as overage.`);
  }
  if (result.alerts.length) {
    lines.push('');
    lines.push('Alerts:');
    for (const a of result.alerts) lines.push(`- ${a.message}`);
  }
  lines.push('');
  lines.push('Assumptions:');
  for (const a of result.assumptions) lines.push(`- ${a}`);
  if (ctx.url) {
    lines.push('');
    lines.push(`Scenario: ${ctx.url}`);
  }
  lines.push('');
  lines.push(SIMULATOR_DISCLAIMER);
  return lines.join('\n');
}

const csvCell = (v: string | number) => {
  const s = typeof v === 'number' ? String(Math.round(v * 100) / 100) : v;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Monthly CSV: month, active users, units, then one cost column per computed model. */
export function aiCsv(input: AiInputs, result: AiResult, currency: string): string {
  const models = input.models.filter((id) => result.models[id]?.status === 'ok');
  const header = ['month', 'active_users', 'units', ...models.map((id) => `${id}_cost_${currency}`)];
  const rows = result.months.map((m, i) => [
    m.month,
    m.activeUsers,
    m.units,
    ...models.map((id) => {
      const r = result.models[id];
      return r && r.status === 'ok' ? r.monthly[i] : '';
    }),
  ]);
  const totals = ['total', '', '', ...models.map((id) => {
    const r = result.models[id];
    return r && r.status === 'ok' ? r.total : '';
  })];
  return [header, ...rows, totals].map((r) => r.map(csvCell).join(',')).join('\n') + '\n';
}
