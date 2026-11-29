/**
 * Software Cost Simulator island (SPEC §5.10.3): four modules in tabs (#renewal, #metric-change,
 * #cores, #harvesting). Calculations and conversions come from src/lib/simulator; this component
 * holds state, renders inputs and results, and syncs the scenario with the URL.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { simulateRenewal, type RenewalInputs } from '../../lib/simulator/software/renewal.ts';
import { perpetualVsSubscription, simulateMetricChange } from '../../lib/simulator/software/metric-change.ts';
import { simulateCores, type CoreInputs } from '../../lib/simulator/software/cores.ts';
import { simulateHarvesting, type HarvestingInputs } from '../../lib/simulator/software/harvesting.ts';
import type { Defs, MetricModuleInput, SoftwareModule, SoftwarePresets } from '../../lib/simulator/software-presets.ts';
import { SIMULATOR_DISCLAIMER, formatAmount, formatNumber } from '../../lib/simulator/export.ts';
import * as X from '../../lib/simulator/export-software.ts';
import { decodeState, encodeState } from '../../lib/simulator/url-state.ts';
import CostChart from './CostChart.tsx';
import { NumberField, Section, SelectField, Toggle } from './fields.tsx';

export interface MetricOption {
  id: string;
  name: string;
  vendorName: string;
  url: string;
  countingRules: string[];
  minimums: string[];
}

interface Props {
  presets: SoftwarePresets;
  metrics: MetricOption[];
}

type Currency = 'USD' | 'EUR';
interface State {
  tab: SoftwareModule;
  currency: Currency;
  presetIds: Record<SoftwareModule, string>;
  renewal: RenewalInputs;
  metric: MetricModuleInput;
  cores: CoreInputs;
  harvesting: HarvestingInputs;
}

const TABS: { id: SoftwareModule; label: string }[] = [
  { id: 'renewal', label: 'Renewal & price increase' },
  { id: 'metric-change', label: 'Metric change impact' },
  { id: 'cores', label: 'Core-based licensing' },
  { id: 'harvesting', label: 'Harvesting & right-sizing' },
];

const pctText = (x: number | null) => (x === null ? 'n/a' : `${x > 0 ? '+' : ''}${formatNumber(x * 100, 1)}%`);

function initialState(p: SoftwarePresets): State {
  return {
    tab: 'renewal',
    currency: 'USD',
    presetIds: { renewal: p.renewal[0].id, 'metric-change': p['metric-change'][0].id, cores: p.cores[0].id, harvesting: p.harvesting[0].id },
    renewal: p.renewal[0].input,
    metric: p['metric-change'][0].input,
    cores: p.cores[0].input,
    harvesting: p.harvesting[0].input,
  };
}

function Stat({ label, value, sub, highlight }: { label: string; value: string; sub?: string; highlight?: boolean }) {
  return (
    <div class={`rounded-lg border p-3 ${highlight ? 'border-emerald-400 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950' : 'border-slate-200 dark:border-slate-800'}`}>
      <p class="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">{label}</p>
      <p class="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      {sub && <p class="text-xs text-slate-600 dark:text-slate-400">{sub}</p>}
    </div>
  );
}

function Missing({ keys, labels }: { keys: string[]; labels: Record<string, string> }) {
  return (
    <p class="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
      Enter {keys.map((k) => labels[k] ?? k).join(', ')} to see the result. Prices that vendors do not publish must come from your own quote.
    </p>
  );
}

function ResultsPanel({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <div class="space-y-4" aria-live="polite">
      <div class="rounded-xl border-2 border-software-200 p-5 dark:border-software-700">
        <h2 class="text-lg font-semibold">{title}</h2>
        <p class="text-xs text-slate-600 dark:text-slate-400">Your inputs never leave your browser. {SIMULATOR_DISCLAIMER}</p>
        <div class="mt-4 space-y-4">{children}</div>
      </div>
    </div>
  );
}

function PresetPicker<T>({ list, current, onPick }: { list: { id: string; label: string; description: string }[]; current: string; onPick: (id: string) => void }) {
  return (
    <section class="rounded-lg border border-software-200 bg-software-50 p-4 dark:border-software-700 dark:bg-software-900" aria-label="Examples">
      <h2 class="text-sm font-semibold">Start from an example</h2>
      <div class="mt-2 grid gap-2">
        {list.map((p) => (
          <button type="button" onClick={() => onPick(p.id)} aria-pressed={p.id === current}
            class={`rounded-md border bg-white px-3 py-2 text-left text-sm dark:bg-slate-900 ${p.id === current ? 'border-software-500 ring-1 ring-software-400' : 'border-software-200 hover:border-software-400 dark:border-software-700'}`}>
            <span class="font-medium">{p.label}</span>
            <span class="block text-xs text-slate-600 dark:text-slate-400">{p.description}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export default function SoftwareSimulator({ presets, metrics }: Props) {
  const [s, setS] = useState<State>(() => initialState(presets));
  const [loaded, setLoaded] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [flash, setFlash] = useState('');
  const money = (v: number) => formatAmount(v, s.currency);
  const defsOf = (m: SoftwareModule): Defs => (presets[m] as { id: string; defs: Defs }[]).find((p) => p.id === s.presetIds[m])?.defs ?? {};

  useEffect(() => {
    const hash = window.location.hash.slice(1) as SoftwareModule;
    const params = new URLSearchParams(window.location.search);
    decodeState<State>(params.get('s')).then((decoded) => {
      setS((cur) => {
        let base = decoded && decoded.renewal && decoded.cores ? decoded : cur;
        // Links from change pages: ?preset=<id>#<module>
        const presetId = params.get('preset');
        if (!decoded && presetId) {
          for (const m of TABS.map((t) => t.id)) {
            const p = (presets[m] as { id: string; input: unknown }[]).find((x) => x.id === presetId);
            if (p) {
              const key = m === 'metric-change' ? 'metric' : m;
              base = { ...base, tab: m, presetIds: { ...base.presetIds, [m]: p.id }, [key]: p.input };
              const inc = Number(params.get('increase'));
              if (m === 'renewal' && params.has('increase') && Number.isFinite(inc)) {
                base = { ...base, renewal: { ...base.renewal, increase: { type: 'percent', value: inc } } };
              }
              break;
            }
          }
        }
        return TABS.some((t) => t.id === hash) ? { ...base, tab: hash } : base;
      });
      setLoaded(true);
    });
    const onHash = () => {
      const h = window.location.hash.slice(1) as SoftwareModule;
      if (TABS.some((t) => t.id === h)) setS((p) => ({ ...p, tab: h }));
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    encodeState(s).then((enc) => {
      if (cancelled) return;
      const url = new URL(window.location.href);
      url.searchParams.set('s', enc);
      url.hash = s.tab;
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      setShareUrl(url.toString());
    });
    return () => {
      cancelled = true;
    };
  }, [s, loaded]);

  const notify = (msg: string) => {
    setFlash(msg);
    setTimeout(() => setFlash(''), 2500);
  };
  const copy = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(msg);
    } catch {
      notify('Copy failed: your browser blocked clipboard access.');
    }
  };
  const download = (csv: string, name: string) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  // ------------------------------------------------------------------ results (engine)
  const renewal = useMemo(() => simulateRenewal(s.renewal), [s.renewal]);
  const metricRes = useMemo(() => simulateMetricChange(s.metric.change), [s.metric.change]);
  const perpRes = useMemo(() => perpetualVsSubscription(s.metric.perpetual), [s.metric.perpetual]);
  const cores = useMemo(() => simulateCores(s.cores), [s.cores]);
  const harvesting = useMemo(() => simulateHarvesting(s.harvesting), [s.harvesting]);

  const metricName = (id?: string | null) => metrics.find((m) => m.id === id)?.name ?? 'custom metric';
  const exportFor = (): { summary: string; csv: string; name: string } => {
    switch (s.tab) {
      case 'renewal':
        return { summary: X.renewalSummary(s.renewal, renewal, s.currency, shareUrl), csv: X.renewalCsv(renewal), name: 'renewal' };
      case 'metric-change':
        return s.metric.mode === 'metric'
          ? { summary: X.metricSummary(metricRes, { before: metricName(s.metric.change.before.metric), after: metricName(s.metric.change.after.metric) }, s.currency, shareUrl), csv: X.metricCsv(metricRes), name: 'metric-change' }
          : { summary: X.perpetualSummary(perpRes, s.currency, shareUrl), csv: X.perpetualCsv(perpRes), name: 'perpetual-vs-subscription' };
      case 'cores':
        return { summary: X.coresSummary(s.cores, cores, s.currency, shareUrl), csv: X.coresCsv(cores), name: 'core-licensing' };
      case 'harvesting':
        return { summary: X.harvestingSummary(s.harvesting, harvesting, s.currency, shareUrl), csv: X.harvestingCsv(harvesting), name: 'harvesting' };
    }
  };

  const pick = (m: SoftwareModule, id: string) => {
    const p = (presets[m] as { id: string; input: unknown }[]).find((x) => x.id === id);
    if (!p) return;
    const key = m === 'metric-change' ? 'metric' : m;
    setS((cur) => ({ ...cur, presetIds: { ...cur.presetIds, [m]: id }, [key]: p.input }));
  };

  // ------------------------------------------------------------------ module views
  const setR = (patch: Partial<RenewalInputs>) => setS((p) => ({ ...p, renewal: { ...p.renewal, ...patch } }));
  const r = s.renewal;
  const rDefs = defsOf('renewal');
  const renewalView = (
    <>
      <div class="space-y-4 no-print">
        <PresetPicker list={presets.renewal} current={s.presetIds.renewal} onPick={(id) => pick('renewal', id)} />
        <Section title="Current contract">
          <NumberField id="r-qty" label="Quantity (licences)" value={r.quantity} step={1} onChange={(v) => setR({ quantity: v ?? 0 })} />
          <NumberField id="r-price" label="Current unit price per year" value={r.currentUnitPrice} nullable suffix={s.currency}
            def={rDefs.currentUnitPrice} required={renewal.status === 'missing' && renewal.missing.includes('currentUnitPrice')} onChange={(v) => setR({ currentUnitPrice: v })} />
        </Section>
        <Section title="Announced increase">
          <SelectField id="r-inc-type" label="Increase given as" value={r.increase.type}
            onChange={(t) => setR({ increase: t === 'percent' ? { type: 'percent', value: 0 } : { type: 'newPrice', value: (rDefs.newUnitPrice?.value ?? null) } })}
            options={[{ value: 'percent', label: 'Percentage' }, { value: 'newPrice', label: 'New unit price' }]} />
          {r.increase.type === 'percent' ? (
            <NumberField id="r-inc" label="Increase" value={r.increase.value} scale={100} min={-100} suffix="%" onChange={(v) => setR({ increase: { type: 'percent', value: v ?? 0 } })} />
          ) : (
            <NumberField id="r-new" label="New unit price per year" value={r.increase.value} nullable suffix={s.currency} def={rDefs.newUnitPrice}
              required={renewal.status === 'missing' && renewal.missing.includes('newUnitPrice')} onChange={(v) => setR({ increase: { type: 'newPrice', value: v } })} />
          )}
          <NumberField id="r-disc" label="Discount on the new price" value={r.discount} scale={100} max={100} suffix="%" onChange={(v) => setR({ discount: Math.min(1, v ?? 0) })} />
        </Section>
        <Section title="Term and volume">
          <SelectField id="r-term" label="Commitment" value={String(r.termYears) as '1'}
            onChange={(t) => setR({ termYears: Number(t) as RenewalInputs['termYears'] })}
            options={[1, 2, 3, 4, 5].map((y) => ({ value: String(y) as '1', label: `${y} year${y > 1 ? 's' : ''}` }))} />
          <NumberField id="r-idx" label="Yearly indexation" value={r.annualIndexation} scale={100} suffix="%" onChange={(v) => setR({ annualIndexation: v ?? 0 })} />
          <NumberField id="r-vol" label="Planned volume change" value={r.volumeChange} scale={100} min={-100} suffix="%" help="Negative to reduce the quantity before renewing." onChange={(v) => setR({ volumeChange: v ?? 0 })} />
          <NumberField id="r-cap" label="Cap on yearly increases (multi-year)" value={r.increaseCap} nullable scale={100} suffix="%" help="Leave empty if no cap is negotiated." onChange={(v) => setR({ increaseCap: v })} />
        </Section>
      </div>
      <ResultsPanel title="Renewal">
        {renewal.status === 'missing' ? <Missing keys={renewal.missing} labels={{ currentUnitPrice: 'the current unit price', newUnitPrice: 'the new unit price' }} /> : (
          <>
            <div class="grid gap-3 sm:grid-cols-2">
              <Stat label="Current annual cost" value={money(renewal.currentAnnualCost)} />
              <Stat label="Year 1 after renewal" value={money(renewal.renewAsIs.years[0].cost)} sub={`Net unit price ${money(renewal.netNewUnitPrice)} (${pctText(renewal.unitPriceChange)})`} />
              <Stat label={`Renew as is, ${r.termYears} years`} value={money(renewal.renewAsIs.total)} sub={`${money(renewal.extraCostOverTerm)} more than keeping today’s cost`} />
              <Stat label={`Right-size first (${formatNumber(renewal.rightSizedQuantity)})`} value={money(renewal.rightSizeFirst.total)} sub={`Saves ${money(renewal.rightSizingSaving)}`} highlight={renewal.rightSizingSaving > 0} />
              {renewal.withCap && <Stat label="Multi-year with capped increases" value={money(renewal.withCap.total)} sub={`Saves ${money(renewal.withCap.saving)}`} highlight={renewal.withCap.saving > 0} />}
            </div>
            {r.termYears > 1 && (
              <CostChart period="year" format={money} title="Yearly cost by option" series={[
                { id: 'asis', label: 'As is', color: 'var(--series-1)', values: renewal.renewAsIs.years.map((y) => y.cost) },
                { id: 'right', label: 'Right-sized', color: 'var(--series-2)', values: renewal.rightSizeFirst.years.map((y) => y.cost) },
                ...(renewal.withCap ? [{ id: 'cap', label: 'Capped', color: 'var(--series-3)', values: renewal.withCap.years.map((y) => y.cost) }] : []),
              ]} />
            )}
          </>
        )}
      </ResultsPanel>
    </>
  );

  const m = s.metric;
  const mDefs = defsOf('metric-change');
  const setM = (patch: Partial<MetricModuleInput>) => setS((p) => ({ ...p, metric: { ...p.metric, ...patch } }));
  const setSide = (side: 'before' | 'after', patch: Partial<MetricModuleInput['change']['before']>) =>
    setM({ change: { ...m.change, [side]: { ...m.change[side], ...patch } } });
  const setPerp = (patch: Partial<MetricModuleInput['perpetual']>) => setM({ perpetual: { ...m.perpetual, ...patch } });
  const MetricFacts = ({ id }: { id?: string | null }) => {
    const mt = metrics.find((x) => x.id === id);
    if (!mt) return null;
    return (
      <div class="rounded-md bg-slate-50 p-2 text-xs sm:col-span-2 dark:bg-slate-900">
        <a href={mt.url} class="link font-semibold">{mt.name}</a> <span class="text-slate-500">· {mt.vendorName}</span>
        {mt.countingRules.length > 0 && <ul class="mt-1 list-disc pl-4">{mt.countingRules.map((c) => <li>{c}</li>)}</ul>}
        {mt.minimums.length > 0 && <p class="mt-1"><strong>Minimums:</strong> {mt.minimums.join(' ')}</p>}
      </div>
    );
  };
  const metricOptions = [{ value: '', label: 'Custom metric' }, ...metrics.map((x) => ({ value: x.id, label: `${x.name} · ${x.vendorName}` }))];
  const sideFields = (side: 'before' | 'after') => {
    const v = m.change[side];
    const key = side === 'before' ? 'beforeUnitPrice' : 'afterUnitPrice';
    return (
      <Section title={side === 'before' ? 'Before (current metric)' : 'After (new metric)'}>
        <div class="sm:col-span-2">
          <SelectField id={`m-${side}-metric`} label="Metric" value={v.metric ?? ''} options={metricOptions} onChange={(id) => setSide(side, { metric: id || null })} />
        </div>
        <MetricFacts id={v.metric} />
        <NumberField id={`m-${side}-qty`} label="Quantity on this metric" value={v.quantity} onChange={(q) => setSide(side, { quantity: q ?? 0 })} />
        <NumberField id={`m-${side}-min`} label="Contractual minimum (if any)" value={v.minimumQuantity ?? null} nullable onChange={(q) => setSide(side, { minimumQuantity: q })} />
        <NumberField id={`m-${side}-price`} label="Unit price per year" value={v.unitPrice} nullable suffix={s.currency} def={mDefs[key]}
          required={metricRes.status === 'missing' && metricRes.missing.includes(key)} onChange={(p) => setSide(side, { unitPrice: p })} />
        <NumberField id={`m-${side}-inc`} label="Yearly increase" value={v.annualIncrease ?? 0} scale={100} suffix="%" onChange={(p) => setSide(side, { annualIncrease: p ?? 0 })} />
      </Section>
    );
  };
  const metricView = (
    <>
      <div class="space-y-4 no-print">
        <PresetPicker list={presets['metric-change']} current={s.presetIds['metric-change']} onPick={(id) => pick('metric-change', id)} />
        <SelectField id="m-mode" label="Comparison" value={m.mode} onChange={(mode) => setM({ mode })}
          options={[{ value: 'metric', label: 'Change of licensing metric' }, { value: 'perpetual', label: 'Perpetual + maintenance vs subscription' }]} />
        {m.mode === 'metric' ? (
          <>{sideFields('before')}{sideFields('after')}</>
        ) : (
          <Section title="Perpetual vs subscription">
            <NumberField id="p-lic" label="Perpetual licence cost (0 if already owned)" value={m.perpetual.licenceCost} nullable suffix={s.currency} def={mDefs.licenceCost}
              required={perpRes.status === 'missing' && perpRes.missing.includes('licenceCost')} onChange={(v) => setPerp({ licenceCost: v })} />
            <NumberField id="p-maint" label="Annual maintenance / support" value={m.perpetual.annualMaintenance} nullable suffix={s.currency} def={mDefs.annualMaintenance}
              required={perpRes.status === 'missing' && perpRes.missing.includes('annualMaintenance')} onChange={(v) => setPerp({ annualMaintenance: v })} />
            <NumberField id="p-maint-inc" label="Maintenance yearly increase" value={m.perpetual.maintenanceIncrease} scale={100} suffix="%" onChange={(v) => setPerp({ maintenanceIncrease: v ?? 0 })} />
            <NumberField id="p-sub" label="Annual subscription" value={m.perpetual.annualSubscription} nullable suffix={s.currency} def={mDefs.annualSubscription}
              required={perpRes.status === 'missing' && perpRes.missing.includes('annualSubscription')} onChange={(v) => setPerp({ annualSubscription: v })} />
            <NumberField id="p-sub-inc" label="Subscription yearly increase" value={m.perpetual.subscriptionIncrease} scale={100} suffix="%" onChange={(v) => setPerp({ subscriptionIncrease: v ?? 0 })} />
            <NumberField id="p-hz" label="Horizon (years)" value={m.perpetual.horizonYears} step={1} max={20} onChange={(v) => setPerp({ horizonYears: Math.min(20, Math.max(1, Math.round(v ?? 1))) })} />
          </Section>
        )}
      </div>
      <ResultsPanel title={m.mode === 'metric' ? 'Metric change impact' : 'Perpetual vs subscription'}>
        {m.mode === 'metric' ? (
          metricRes.status === 'missing' ? <Missing keys={metricRes.missing} labels={{ beforeUnitPrice: 'the current unit price', afterUnitPrice: 'the new unit price' }} /> : (
            <div class="grid gap-3 sm:grid-cols-2">
              <Stat label="Annual cost before" value={money(metricRes.before.annualCost)} sub={`${formatNumber(metricRes.before.billedQuantity)} × ${metricName(m.change.before.metric)}`} />
              <Stat label="Annual cost after" value={money(metricRes.after.annualCost)} sub={`${formatNumber(metricRes.after.billedQuantity)} × ${metricName(m.change.after.metric)}`} />
              <Stat label="Difference per year" value={money(metricRes.annualDifference)} sub={pctText(metricRes.annualDifferencePct)} highlight={metricRes.annualDifference < 0} />
              <Stat label="Cumulative difference" value={money(metricRes.cumulativeDifference5)} sub={`5 years (${money(metricRes.cumulativeDifference3)} over 3 years)`} />
            </div>
          )
        ) : perpRes.status === 'missing' ? (
          <Missing keys={perpRes.missing} labels={{ licenceCost: 'the licence cost', annualMaintenance: 'the annual maintenance', annualSubscription: 'the annual subscription' }} />
        ) : (
          <>
            <div class="grid gap-3 sm:grid-cols-2">
              <Stat label="Crossover year" value={perpRes.crossoverYear === null ? 'None' : `Year ${perpRes.crossoverYear}`}
                sub={perpRes.crossoverYear === null ? `Subscription stays cheaper over ${m.perpetual.horizonYears} years` : 'First year in which the subscription costs more in total'} />
              <Stat label={`Difference after ${m.perpetual.horizonYears} years`} value={money(perpRes.differenceAtHorizon)} sub="Subscription minus perpetual (cumulative)" />
            </div>
            <CostChart period="year" format={money} title="Cumulative cost" series={[
              { id: 'perp', label: 'Perpetual', color: 'var(--series-1)', values: perpRes.years.map((y) => y.perpetualCumulative) },
              { id: 'sub', label: 'Subscription', color: 'var(--series-2)', values: perpRes.years.map((y) => y.subscriptionCumulative) },
            ]} />
          </>
        )}
      </ResultsPanel>
    </>
  );

  const c = s.cores;
  const cDefs = defsOf('cores');
  const setC = (patch: Partial<CoreInputs>) => setS((p) => ({ ...p, cores: { ...p.cores, ...patch } }));
  const setRule = (patch: Partial<CoreInputs['rules']>) => setC({ rules: { ...c.rules, ...patch } });
  const coreMissing = new Set([...(cores.host?.status === 'missing' ? cores.host.missing : []), ...(cores.vm?.status === 'missing' ? cores.vm.missing : [])]);
  const coreLabels = { minCoresPerProcessor: 'the minimum per processor', minCoresPerServer: 'the minimum per server', packSize: 'the pack size', pricePerPack: 'the price per pack', minCoresPerVm: 'the minimum per VM' };
  const coresView = (
    <>
      <div class="space-y-4 no-print">
        <PresetPicker list={presets.cores} current={s.presetIds.cores} onPick={(id) => pick('cores', id)} />
        <Section title="Infrastructure">
          <NumberField id="c-hosts" label="Hosts / servers" value={c.hosts} step={1} onChange={(v) => setC({ hosts: v ?? 0 })} />
          <NumberField id="c-proc" label="Processors per host" value={c.processorsPerHost} step={1} onChange={(v) => setC({ processorsPerHost: v ?? 0 })} />
          <NumberField id="c-cores" label="Cores per processor" value={c.coresPerProcessor} step={1} onChange={(v) => setC({ coresPerProcessor: v ?? 0 })} />
          <NumberField id="c-vms" label="VMs per host" value={c.vmsPerHost} step={1} onChange={(v) => setC({ vmsPerHost: v ?? 0 })} />
          <NumberField id="c-vcpu" label="vCPUs per VM" value={c.vcpusPerVm} step={1} onChange={(v) => setC({ vcpusPerVm: v ?? 0 })} />
        </Section>
        <Section title="Licensing rules">
          <NumberField id="c-minp" label="Minimum cores per processor" value={c.rules.minCoresPerProcessor} nullable def={cDefs.minCoresPerProcessor} required={coreMissing.has('minCoresPerProcessor')} onChange={(v) => setRule({ minCoresPerProcessor: v })} />
          <NumberField id="c-mins" label="Minimum cores per server" value={c.rules.minCoresPerServer} nullable def={cDefs.minCoresPerServer} required={coreMissing.has('minCoresPerServer')} onChange={(v) => setRule({ minCoresPerServer: v })} />
          <NumberField id="c-pack" label="Cores per pack" value={c.rules.packSize} nullable step={1} def={cDefs.packSize} required={coreMissing.has('packSize')} onChange={(v) => setRule({ packSize: v })} />
          <NumberField id="c-price" label="Price per pack" value={c.rules.pricePerPack} nullable suffix={s.currency} def={cDefs.pricePerPack} required={coreMissing.has('pricePerPack')} onChange={(v) => setRule({ pricePerPack: v })} />
          <NumberField id="c-factor" label="Core factor (if any)" value={c.rules.coreFactor ?? null} nullable step={0.25} help="Leave empty for 1 (no factor)." onChange={(v) => setRule({ coreFactor: v })} />
          <NumberField id="c-vmlic" label="VMs covered per fully licensed host" value={c.rules.vmsPerHostLicence} nullable step={1} def={cDefs.vmsPerHostLicence} help="Empty = unlimited VMs." onChange={(v) => setRule({ vmsPerHostLicence: v })} />
          <NumberField id="c-minvm" label="Minimum cores per VM" value={c.rules.minCoresPerVm} nullable def={cDefs.minCoresPerVm} required={coreMissing.has('minCoresPerVm')} onChange={(v) => setRule({ minCoresPerVm: v })} />
          <div class="space-y-2 sm:col-span-2">
            <Toggle id="c-opt-host" label="Option A: license whole hosts" checked={c.options.includes('host')} onChange={(on) => setC({ options: on ? [...new Set([...c.options, 'host' as const])] : c.options.filter((o) => o !== 'host') })} />
            <Toggle id="c-opt-vm" label="Option B: license each VM" checked={c.options.includes('vm')} onChange={(on) => setC({ options: on ? [...new Set([...c.options, 'vm' as const])] : c.options.filter((o) => o !== 'vm') })} />
          </div>
        </Section>
      </div>
      <ResultsPanel title="Core-based licensing">
        {coreMissing.size > 0 && <Missing keys={[...coreMissing]} labels={coreLabels} />}
        <div class="grid gap-3 sm:grid-cols-2">
          {cores.host?.status === 'ok' && (
            <Stat label="Option A: whole hosts" value={money(cores.host.cost)} highlight={cores.cheapest === 'host'}
              sub={`${formatNumber(cores.host.licences)} core licences, ${formatNumber(cores.host.packs)} packs (${formatNumber(cores.host.packsPerHost)} per host)`} />
          )}
          {cores.vm?.status === 'ok' && (
            <Stat label="Option B: each VM" value={money(cores.vm.cost)} highlight={cores.cheapest === 'vm'}
              sub={`${formatNumber(cores.vm.licences)} core licences, ${formatNumber(cores.vm.packs)} packs (${formatNumber(cores.vm.licencesPerVm)} licences per VM)`} />
          )}
        </div>
        {cores.cheapest && <p class="text-sm"><strong>Lowest cost:</strong> {cores.cheapest === 'host' ? 'license whole hosts' : 'license each VM'}.</p>}
      </ResultsPanel>
    </>
  );

  const h = s.harvesting;
  const hDefs = defsOf('harvesting');
  const setH = (patch: Partial<HarvestingInputs>) => setS((p) => ({ ...p, harvesting: { ...p.harvesting, ...patch } }));
  const harvestingView = (
    <>
      <div class="space-y-4 no-print">
        <PresetPicker list={presets.harvesting} current={s.presetIds.harvesting} onPick={(id) => pick('harvesting', id)} />
        <Section title="Licences">
          <NumberField id="h-owned" label="Licences owned" value={h.owned} step={1} onChange={(v) => setH({ owned: v ?? 0 })} />
          <NumberField id="h-assigned" label="Licences assigned" value={h.assigned} step={1} onChange={(v) => setH({ assigned: v ?? 0 })} />
          <SelectField id="h-days" label="Inactive for at least" value={String(h.inactiveThresholdDays) as '30'}
            onChange={(d) => setH({ inactiveThresholdDays: Number(d) as 30 | 60 | 90 })}
            options={[30, 60, 90].map((d) => ({ value: String(d) as '30', label: `${d} days` }))} />
          <SelectField id="h-in-type" label="Inactive users given as" value={h.inactive.type}
            onChange={(t) => setH({ inactive: t === 'count' ? { type: 'count', value: 0 } : { type: 'percent', value: 0 } })}
            options={[{ value: 'percent', label: '% of assigned' }, { value: 'count', label: 'Number of users' }]} />
          {h.inactive.type === 'percent' ? (
            <NumberField id="h-in" label="Inactive users" value={h.inactive.value} scale={100} max={100} suffix="%" onChange={(v) => setH({ inactive: { type: 'percent', value: Math.min(1, v ?? 0) } })} />
          ) : (
            <NumberField id="h-in" label="Inactive users" value={h.inactive.value} step={1} onChange={(v) => setH({ inactive: { type: 'count', value: v ?? 0 } })} />
          )}
          <NumberField id="h-share" label="Share actually recoverable" value={h.recoverableShare} scale={100} max={100} suffix="%" onChange={(v) => setH({ recoverableShare: Math.min(1, v ?? 0) })} />
        </Section>
        <Section title="Price and timing">
          <NumberField id="h-price" label="Unit price per year" value={h.unitPrice} nullable suffix={s.currency} def={hDefs.unitPrice}
            required={harvesting.status === 'missing'} onChange={(v) => setH({ unitPrice: v })} />
          <NumberField id="h-delay" label="Reassignment delay" value={h.reassignmentDelayMonths} step={1} max={12} suffix="months" onChange={(v) => setH({ reassignmentDelayMonths: v ?? 0 })} />
          <NumberField id="h-inc" label="Yearly price increase" value={h.annualPriceIncrease} scale={100} suffix="%" onChange={(v) => setH({ annualPriceIncrease: v ?? 0 })} />
        </Section>
      </div>
      <ResultsPanel title="Harvesting & right-sizing">
        {harvesting.status === 'missing' ? <Missing keys={harvesting.missing} labels={{ unitPrice: 'the unit price' }} /> : (
          <div class="grid gap-3 sm:grid-cols-2">
            <Stat label="Recoverable licences" value={formatNumber(harvesting.recoverable)}
              sub={`${formatNumber(harvesting.unassigned)} unassigned + ${formatNumber(harvesting.recoverableInactive)} of ${formatNumber(harvesting.inactiveUsers)} inactive`} />
            <Stat label="Annual saving" value={money(harvesting.annualSaving)} sub={`First year: ${money(harvesting.firstYearSaving)}`} highlight />
            <Stat label="Saving at next renewal" value={money(harvesting.savingAtNextRenewal)} />
            <Stat label="Cost of inaction, 3 years" value={money(harvesting.costOfInaction3Years)} />
          </div>
        )}
      </ResultsPanel>
    </>
  );

  const views: Record<SoftwareModule, preact.JSX.Element> = { renewal: renewalView, 'metric-change': metricView, cores: coresView, harvesting: harvestingView };

  return (
    <div>
      <div class="no-print mb-6 flex flex-wrap items-end gap-2 border-b border-slate-200 dark:border-slate-800">
      <div role="tablist" aria-label="Simulator modules" class="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <a
            role="tab"
            id={`tab-${t.id}`}
            href={`#${t.id}`}
            aria-selected={s.tab === t.id}
            aria-controls="sw-panel"
            onClick={(e) => {
              e.preventDefault();
              setS((p) => ({ ...p, tab: t.id }));
            }}
            class={`-mb-px rounded-t-md border-b-2 px-3 py-2 text-sm font-medium ${s.tab === t.id ? 'border-software-600 text-software-700 dark:border-software-300 dark:text-software-100' : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400'}`}
          >
            {t.label}
          </a>
        ))}
      </div>
        <div class="ml-auto pb-2">
          <SelectField id="sw-currency" label="Currency" value={s.currency} onChange={(c) => setS((p) => ({ ...p, currency: c }))}
            options={[{ value: 'USD', label: 'USD' }, { value: 'EUR', label: 'EUR' }]} />
        </div>
      </div>
      <div id="sw-panel" role="tabpanel" aria-labelledby={`tab-${s.tab}`} class="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {views[s.tab]}
      </div>
      <div class="no-print mt-6 flex flex-wrap gap-2">
        <button type="button" class="btn-sim" onClick={() => copy(shareUrl || window.location.href, 'Link copied.')}>Copy link</button>
        <button type="button" class="btn-sim" onClick={() => copy(exportFor().summary, 'Summary copied.')}>Copy summary</button>
        <button type="button" class="btn-sim" onClick={() => { const e = exportFor(); download(e.csv, `software-${e.name}.csv`); }}>Download CSV</button>
        <button type="button" class="btn-sim" onClick={() => window.print()}>Print / PDF</button>
        <span class="self-center text-sm text-emerald-700 dark:text-emerald-300" role="status">{flash}</span>
      </div>
    </div>
  );
}
