/**
 * AI Cost Simulator island (SPEC §5.10.2).
 * All calculations come from src/lib/simulator (simulateAi, exports); this component only
 * holds state, renders inputs and results, and syncs the scenario with the URL.
 * Nothing typed here is sent anywhere: the state lives in the page and in the URL.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { MODEL_IDS, simulateAi, type AiInputs, type ModelId, type Ramp } from '../../lib/simulator/ai.ts';
import type { ResolvedVendor } from '../../lib/simulator/ai-vendors.ts';
import { DEFAULT_SCENARIO, type AiPreset } from '../../lib/simulator/presets.ts';
import { MODEL_LABELS, MODEL_SHORT_LABELS, SIMULATOR_DISCLAIMER, aiCsv, aiSummaryText, cheapestModel, formatAmount, formatNumber } from '../../lib/simulator/export.ts';
import { decodeState, encodeState } from '../../lib/simulator/url-state.ts';
import type { ChangeItem } from '../../lib/data/site.ts';
import { ChangeCard } from '../ui/ChangeCard.tsx';
import CostChart, { type Series } from './CostChart.tsx';
import { NumberField, Section, SelectField, Toggle } from './fields.tsx';

export interface VendorView extends ResolvedVendor {
  offerUrl: string | null;
  unitInfo: { url: string; name: string; whatIsCounted: string; expiry: string | null; fungibility: string | null; agents: string | null } | null;
  changes: ChangeItem[];
}

interface Props {
  vendors: VendorView[];
  presets: AiPreset[];
  today: string;
}

type Currency = 'USD' | 'EUR';
interface Scenario {
  vendor: string;
  unitName: string;
  currency: Currency;
  input: AiInputs;
}

const SERIES_COLORS: Record<ModelId, string> = {
  'per-user': 'var(--series-1)',
  prepaid: 'var(--series-2)',
  payg: 'var(--series-3)',
  hybrid: 'var(--series-4)',
};

const FIELD_LABELS: Record<string, string> = {
  pricePerUserMonth: 'price per user per month',
  unitPrice: 'price per unit',
  unitsPerAction: 'units per action',
  prepaidUnitsPerYear: 'prepaid units per year',
  heavyProfile: 'an intensive profile (for the hybrid model)',
};

function withVendor(v: VendorView, base: Omit<AiInputs, 'unitPrice' | 'pricePerUserMonth' | 'unitsPerAction' | 'models' | 'creditsExpire'>): AiInputs {
  return {
    ...base,
    unitPrice: v.defaults.unitPrice.value,
    pricePerUserMonth: v.defaults.pricePerUserMonth.value,
    unitsPerAction: v.defaults.unitsPerAction.value,
    models: [...v.models],
    creditsExpire: v.creditsExpire,
  };
}

function initialScenario(vendors: VendorView[]): Scenario {
  const v = vendors[0];
  return { vendor: v.id, unitName: v.unitName, currency: 'USD', input: withVendor(v, DEFAULT_SCENARIO) };
}

export default function AiSimulator({ vendors, presets, today }: Props) {
  const [s, setS] = useState<Scenario>(() => initialScenario(vendors));
  const [loaded, setLoaded] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [flash, setFlash] = useState('');
  const resultsRef = useRef<HTMLDivElement>(null);

  const vendor = vendors.find((v) => v.id === s.vendor) ?? vendors[0];
  const input = s.input;
  const result = useMemo(() => simulateAi(input), [input]);
  const cheapest = cheapestModel(result);
  const money = (v: number) => formatAmount(v, s.currency);

  // Load a shared scenario from ?s=…
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    decodeState<Scenario>(params.get('s')).then((decoded) => {
      if (decoded && vendors.some((v) => v.id === decoded.vendor) && decoded.input) {
        setS(decoded);
      } else {
        // Links from change pages: ?vendor=<id> or ?preset=<id>
        const preset = presets.find((p) => p.id === params.get('preset'));
        const v = vendors.find((x) => x.id === params.get('vendor'));
        if (preset) {
          const pv = vendors.find((x) => x.id === preset.vendor) ?? vendors[0];
          setS((p) => ({ ...p, vendor: pv.id, unitName: pv.unitName, input: withVendor(pv, { ...DEFAULT_SCENARIO, ...preset.scenario }) }));
        } else if (v) {
          setS((p) => ({ ...p, vendor: v.id, unitName: v.unitName, input: withVendor(v, p.input) }));
        }
      }
      setLoaded(true);
    });
  }, []);

  // Keep the URL in sync with the scenario.
  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    encodeState(s).then((enc) => {
      if (cancelled) return;
      const url = new URL(window.location.href);
      url.searchParams.set('s', enc);
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      setShareUrl(url.toString());
    });
    return () => {
      cancelled = true;
    };
  }, [s, loaded]);

  const set = (patch: Partial<AiInputs>) => setS((p) => ({ ...p, input: { ...p.input, ...patch } }));
  const missingKeys = new Set(
    Object.values(result.models).flatMap((m) => (m && m.status === 'missing' ? m.missing : [])),
  );

  const chooseVendor = (id: string) => {
    const v = vendors.find((x) => x.id === id);
    if (!v) return;
    setS((p) => ({ ...p, vendor: v.id, unitName: v.unitName, input: withVendor(v, p.input) }));
  };

  const applyPreset = (preset: AiPreset) => {
    const v = vendors.find((x) => x.id === preset.vendor) ?? vendors[0];
    setS((p) => ({ ...p, vendor: v.id, unitName: v.unitName, input: withVendor(v, { ...DEFAULT_SCENARIO, ...preset.scenario }) }));
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleModel = (id: ModelId, on: boolean) =>
    set({ models: MODEL_IDS.filter((m) => (m === id ? on : input.models.includes(m))) });

  const setProfile = (i: number, patch: Partial<AiInputs['profiles'][number]>) =>
    set({ profiles: input.profiles.map((p, j) => (j === i ? { ...p, ...patch } : p)) });

  const setRamp = (type: Ramp['type']) =>
    set({
      ramp:
        type === 'linear' ? { type, months: 6 }
        : type === 'steps' ? { type, steps: [{ fromMonth: 1, share: 0.25 }, { fromMonth: 4, share: 0.5 }, { fromMonth: 7, share: 1 }] }
        : { type: 'immediate' },
    });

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
  const downloadCsv = () => {
    const blob = new Blob([aiCsv(input, result, s.currency)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ai-cost-estimate-${vendor.id}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const series: Series[] = input.models.flatMap((id) => {
    const m = result.models[id];
    return m && m.status === 'ok' ? [{ id, label: MODEL_SHORT_LABELS[id], color: SERIES_COLORS[id], values: m.monthly }] : [];
  });

  // Same use case, each vendor's own prices (SPEC: comparison with explicit assumptions).
  const comparison = useMemo(
    () =>
      vendors
        .filter((v) => v.id !== 'custom')
        .map((v) => ({ v, r: simulateAi({ ...withVendor(v, input), discount: input.discount, paygMarkup: input.paygMarkup }) })),
    [vendors, input],
  );

  const unit = s.unitName || 'unit';

  return (
    <div class="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* ------------------------------------------------------------------ inputs */}
      <div class="space-y-5 no-print">
        <a href="#results" class="block rounded-md bg-ai-600 px-3 py-2 text-center text-sm font-semibold text-white lg:hidden">
          See results{cheapest && result.models[cheapest]?.status === 'ok' ? ` — lowest ${money((result.models[cheapest] as { total: number }).total)}` : ''} ↓
        </a>
        <section aria-labelledby="presets-title" class="rounded-lg border border-ai-200 bg-ai-50 p-4 dark:border-ai-800 dark:bg-ai-950">
          <h2 id="presets-title" class="text-sm font-semibold">Start from an example</h2>
          <div class="mt-2 grid gap-2">
            {presets.map((p) => (
              <button type="button" onClick={() => applyPreset(p)} class="rounded-md border border-ai-200 bg-white px-3 py-2 text-left text-sm hover:border-ai-400 dark:border-ai-800 dark:bg-slate-900">
                <span class="font-medium">{p.label}</span>
                <span class="block text-xs text-slate-600 dark:text-slate-400">{p.description}</span>
              </button>
            ))}
          </div>
        </section>

        <Section title="Offer">
          <SelectField id="vendor" label="Vendor offer" value={s.vendor} onChange={chooseVendor}
            options={vendors.map((v) => ({ value: v.id, label: v.label }))} />
          <div class="min-w-0">
            <label for="unit-name" class="block text-xs font-medium text-slate-700 dark:text-slate-300">Consumption unit name</label>
            <input id="unit-name" type="text" value={s.unitName} maxLength={40}
              onInput={(e) => setS((p) => ({ ...p, unitName: (e.currentTarget as HTMLInputElement).value }))}
              class="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900" />
          </div>
          <SelectField id="currency" label="Currency (no conversion)" value={s.currency}
            onChange={(c) => setS((p) => ({ ...p, currency: c }))}
            options={[{ value: 'USD', label: 'USD' }, { value: 'EUR', label: 'EUR' }]} />
          <SelectField id="duration" label="Duration" value={String(input.durationMonths) as '12' | '24' | '36'}
            onChange={(d) => set({ durationMonths: Number(d) as 12 | 24 | 36 })}
            options={[{ value: '12', label: '12 months' }, { value: '24', label: '24 months' }, { value: '36', label: '36 months' }]} />
        </Section>

        <Section title="Population">
          <NumberField id="users" label="Eligible users" value={input.eligibleUsers} onChange={(v) => set({ eligibleUsers: v ?? 0 })} step={1} />
          <NumberField id="adoption" label="Adoption" value={input.adoptionRate} onChange={(v) => set({ adoptionRate: Math.min(1, v ?? 0) })} scale={100} max={100} suffix="%" />
          <SelectField id="ramp" label="Ramp-up" value={input.ramp.type} onChange={setRamp}
            options={[{ value: 'immediate', label: 'Immediate' }, { value: 'linear', label: 'Linear' }, { value: 'steps', label: 'Steps' }]} />
          {input.ramp.type === 'linear' && (
            <NumberField id="ramp-months" label="Months to full adoption" value={input.ramp.months} step={1}
              onChange={(v) => set({ ramp: { type: 'linear', months: Math.max(0, Math.round(v ?? 0)) } })} />
          )}
          {input.ramp.type === 'steps' && (
            <div class="sm:col-span-2">
              <p class="text-xs font-medium text-slate-700 dark:text-slate-300">Steps (from month, share of target adoption)</p>
              {input.ramp.steps.map((st, i) => (
                <div class="mt-1 grid grid-cols-2 gap-2">
                  <NumberField id={`step-m-${i}`} label={`Step ${i + 1}: from month`} value={st.fromMonth} step={1}
                    onChange={(v) => input.ramp.type === 'steps' && set({ ramp: { type: 'steps', steps: input.ramp.steps.map((x, j) => (j === i ? { ...x, fromMonth: Math.max(1, Math.round(v ?? 1)) } : x)) } })} />
                  <NumberField id={`step-s-${i}`} label="Share" value={st.share} scale={100} max={100} suffix="%"
                    onChange={(v) => input.ramp.type === 'steps' && set({ ramp: { type: 'steps', steps: input.ramp.steps.map((x, j) => (j === i ? { ...x, share: Math.min(1, v ?? 0) } : x)) } })} />
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section title="Usage profiles (actions per active user per month)">
          {input.profiles.map((p, i) => (
            <div class="grid grid-cols-2 gap-2 sm:col-span-2">
              <NumberField id={`pshare-${i}`} label={`${p.label}: share of users`} value={p.share} scale={100} max={100} suffix="%" onChange={(v) => setProfile(i, { share: v ?? 0 })} />
              <NumberField id={`pact-${i}`} label={`${p.label}: actions / month`} value={p.actionsPerMonth} onChange={(v) => setProfile(i, { actionsPerMonth: v ?? 0 })} />
            </div>
          ))}
          <p class="text-xs text-slate-500 dark:text-slate-400 sm:col-span-2">
            Example values; adjust them to your organisation. The {input.profiles.find((p) => p.heavy)?.label ?? 'intensive'} profile gets licences in the hybrid model.
          </p>
        </Section>

        <Section title="Agents">
          <NumberField id="agents" label="Number of agents" value={input.agents.count} step={1} onChange={(v) => set({ agents: { ...input.agents, count: v ?? 0 } })} />
          <NumberField id="runs" label="Runs per agent per month" value={input.agents.runsPerMonth} onChange={(v) => set({ agents: { ...input.agents, runsPerMonth: v ?? 0 } })} />
          <NumberField id="apr" label="Actions per run" value={input.agents.actionsPerRun} onChange={(v) => set({ agents: { ...input.agents, actionsPerRun: v ?? 0 } })} />
        </Section>

        <Section title="Prices">
          <NumberField id="ppu" label={vendor.perUserLabel} value={input.pricePerUserMonth} nullable def={vendor.defaults.pricePerUserMonth}
            required={missingKeys.has('pricePerUserMonth')} suffix={s.currency} onChange={(v) => set({ pricePerUserMonth: v })} />
          <NumberField id="unit-price" label={`Price per ${unit}`} value={input.unitPrice} nullable def={vendor.defaults.unitPrice}
            required={missingKeys.has('unitPrice')} suffix={s.currency} onChange={(v) => set({ unitPrice: v })} />
          <NumberField id="upa" label={`${unit} per action`} value={input.unitsPerAction} nullable def={vendor.defaults.unitsPerAction}
            required={missingKeys.has('unitsPerAction')} onChange={(v) => set({ unitsPerAction: v })} />
          <NumberField id="discount" label="Discount on list prices" value={input.discount} scale={100} max={100} suffix="%" onChange={(v) => set({ discount: Math.min(1, v ?? 0) })} />
          <NumberField id="markup" label="Pay-as-you-go markup" value={input.paygMarkup} scale={100} suffix="%" onChange={(v) => set({ paygMarkup: v ?? 0 })}
            help="Extra charged on pay-as-you-go compared with prepaid, if any." />
          <NumberField id="increase" label="Yearly price increase" value={input.annualPriceIncrease} scale={100} suffix="%" onChange={(v) => set({ annualPriceIncrease: v ?? 0 })} />
        </Section>

        <Section title="Purchase models">
          <div class="space-y-2 sm:col-span-2">
            {MODEL_IDS.map((id) => (
              <Toggle id={`model-${id}`} label={MODEL_LABELS[id]} checked={input.models.includes(id)} onChange={(on) => toggleModel(id, on)} />
            ))}
          </div>
          {input.models.includes('prepaid') && (
            <NumberField id="pool" label={`Prepaid ${unit} per year`} value={input.prepaidUnitsPerYear} nullable step={1}
              required={missingKeys.has('prepaidUnitsPerYear')} onChange={(v) => set({ prepaidUnitsPerYear: v })}
              help="Size of the prepaid pool bought at the start of each year." />
          )}
          <NumberField id="cap" label={`Monthly cap (${unit})`} value={input.monthlyCap} nullable step={1} onChange={(v) => set({ monthlyCap: v })}
            help="Leave empty for no cap." />
          <div class="sm:col-span-2">
            <Toggle id="expire" label="Unused prepaid units expire at the end of each year" checked={input.creditsExpire} onChange={(v) => set({ creditsExpire: v })} />
          </div>
        </Section>
      </div>

      {/* ------------------------------------------------------------------ results */}
      <div ref={resultsRef} id="results" class="scroll-mt-4 space-y-6" aria-live="polite">
        <div class="rounded-xl border-2 border-ai-200 p-5 dark:border-ai-800">
          <h2 class="text-lg font-semibold">Estimated cost over {input.durationMonths} months — {vendor.label}</h2>
          <p class="text-xs text-slate-600 dark:text-slate-400">Your inputs never leave your browser. {SIMULATOR_DISCLAIMER}</p>
          <ul class="mt-4 grid gap-3 sm:grid-cols-2">
            {input.models.map((id) => {
              const m = result.models[id];
              if (!m) return null;
              return (
                <li class={`rounded-lg border p-3 ${id === cheapest ? 'border-emerald-400 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950' : 'border-slate-200 dark:border-slate-800'}`}>
                  <p class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    <span class="inline-block h-2.5 w-2.5 rounded-full" style={{ background: SERIES_COLORS[id] }} aria-hidden="true" />
                    {MODEL_LABELS[id]}
                    {id === cheapest && <span class="rounded-full bg-emerald-800 px-2 py-0.5 text-xs font-semibold normal-case tracking-normal text-white">Lowest</span>}
                  </p>
                  {m.status === 'ok' ? (
                    <>
                      <p class="mt-1 text-2xl font-bold tabular-nums">{money(m.total)}</p>
                      <p class="text-xs text-slate-600 dark:text-slate-400">{money(m.averageMonthly)} per month on average</p>
                    </>
                  ) : (
                    <p class="mt-1 text-sm text-amber-800 dark:text-amber-300">
                      Enter {m.missing.map((k) => FIELD_LABELS[k] ?? k).join(', ')} to see this result.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          {result.breakEven?.vsPayg != null && (
            <p class="mt-4 rounded-md bg-slate-50 p-3 text-sm dark:bg-slate-900">
              <strong>Break-even:</strong> a per-user licence is cheaper than pay-as-you-go above{' '}
              <strong>{formatNumber(result.breakEven.vsPayg, 1)}</strong> actions per user per month
              {result.breakEven.vsPrepaid != null && <> ({formatNumber(result.breakEven.vsPrepaid, 1)} compared with prepaid units)</>}.
            </p>
          )}
        </div>

        {result.alerts.length > 0 && (
          <ul class="space-y-2" aria-label="Alerts">
            {result.alerts.map((a) => (
              <li class="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
                <span aria-hidden="true">⚠ </span>{a.message}
              </li>
            ))}
          </ul>
        )}

        {series.length > 0 && <CostChart series={series} format={money} title="Monthly cost by purchase model" />}

        {result.prepaid && (
          <section class="print-break-avoid rounded-lg border border-slate-200 p-4 text-sm dark:border-slate-800">
            <h3 class="font-semibold">Prepaid pool</h3>
            <dl class="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
              <dt>Bought</dt><dd class="text-right tabular-nums">{formatNumber(result.prepaid.purchasedUnits)} {unit}</dd>
              <dt>Used from the pool</dt><dd class="text-right tabular-nums">{formatNumber(result.prepaid.consumedFromPool)}</dd>
              <dt>Overage at PAYG price</dt><dd class="text-right tabular-nums">{formatNumber(result.prepaid.overageUnits)}</dd>
              <dt>Expired unused</dt><dd class="text-right tabular-nums">{formatNumber(result.prepaid.expiredUnits)} ({formatNumber(result.prepaid.expiredShare * 100, 1)}%)</dd>
              {!input.creditsExpire && <><dt>Left at the end</dt><dd class="text-right tabular-nums">{formatNumber(result.prepaid.unusedAtEnd)}</dd></>}
              {result.prepaid.firstYearCoverage !== null && <><dt>First-year coverage</dt><dd class="text-right tabular-nums">{formatNumber(result.prepaid.firstYearCoverage * 100, 0)}%</dd></>}
            </dl>
          </section>
        )}

        <section class="print-break-avoid text-sm">
          <h3 class="font-semibold">Sensitivity</h3>
          <div class="mt-2 overflow-x-auto">
            <table class="w-full text-right tabular-nums">
              <thead class="text-xs text-slate-600 dark:text-slate-400">
                <tr>
                  <th scope="col" class="p-1 text-left">Scenario</th>
                  {input.models.map((id) => <th scope="col" class="p-1">{MODEL_SHORT_LABELS[id]}</th>)}
                </tr>
              </thead>
              <tbody>
                {result.sensitivity.map((row) => (
                  <tr class="border-t border-slate-200 dark:border-slate-800">
                    <th scope="row" class="p-1 text-left font-normal">{row.label}</th>
                    {input.models.map((id) => <td class="p-1">{row.totals[id] == null ? '—' : money(row.totals[id]!)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {vendor.unitInfo && (
          <section class="print-break-avoid rounded-lg bg-slate-50 p-4 text-sm dark:bg-slate-900">
            <h3 class="font-semibold">About the unit: <a href={vendor.unitInfo.url} class="link">{vendor.unitInfo.name}</a></h3>
            <p class="mt-1"><strong>What consumes it:</strong> {vendor.unitInfo.whatIsCounted}</p>
            {vendor.unitInfo.expiry && <p class="mt-1"><strong>Expiry:</strong> {vendor.unitInfo.expiry}</p>}
            {vendor.unitInfo.fungibility && <p class="mt-1"><strong>Fungibility:</strong> {vendor.unitInfo.fungibility}</p>}
            {vendor.unitInfo.agents && <p class="mt-1"><strong>Agents:</strong> {vendor.unitInfo.agents}</p>}
          </section>
        )}

        <section class="print-break-avoid text-sm">
          <h3 class="font-semibold">Questions to ask the vendor</h3>
          <ul class="mt-2 list-disc space-y-1 pl-5">{result.questions.map((q) => <li>{q}</li>)}</ul>
        </section>

        <details class="text-sm" open>
          <summary class="cursor-pointer font-semibold">Assumptions</summary>
          <ul class="mt-2 list-disc space-y-1 pl-5">{result.assumptions.map((a) => <li>{a}</li>)}</ul>
        </details>

        <details class="text-sm no-print">
          <summary class="cursor-pointer font-semibold">Compare vendors on the same use case</summary>
          <p class="mt-2 rounded-md bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-100">
            Same users, profiles and agents, each vendor’s own public prices. Units are not equivalent across vendors: one credit,
            assist or AI Unit does not buy the same amount of work. Results are missing where a vendor does not publish a price or a rate.
          </p>
          <div class="mt-2 overflow-x-auto">
            <table class="w-full text-right text-xs tabular-nums">
              <thead><tr><th scope="col" class="p-1 text-left">Vendor</th>{MODEL_IDS.map((id) => <th scope="col" class="p-1">{MODEL_SHORT_LABELS[id]}</th>)}</tr></thead>
              <tbody>
                {comparison.map(({ v, r }) => (
                  <tr class="border-t border-slate-200 dark:border-slate-800">
                    <th scope="row" class="p-1 text-left font-normal">{v.label}</th>
                    {MODEL_IDS.map((id) => {
                      const m = r.models[id];
                      return <td class="p-1">{!m ? 'n/a' : m.status === 'ok' ? money(m.total) : '—'}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>

        {vendor.changes.length > 0 && (
          <section class="no-print">
            <h3 class="mb-2 text-sm font-semibold">Recent changes that affect this estimate</h3>
            <ol class="grid gap-2">{vendor.changes.slice(0, 4).map((c) => <li><ChangeCard item={c} today={today} showTrack={false} /></li>)}</ol>
          </section>
        )}

        <div class="no-print flex flex-wrap gap-2">
          <button type="button" class="btn-sim" onClick={() => copy(shareUrl || window.location.href, 'Link copied.')}>Copy link</button>
          <button type="button" class="btn-sim" onClick={() => copy(aiSummaryText(input, result, { vendorLabel: vendor.label, unitName: unit, currency: s.currency, url: shareUrl }), 'Summary copied.')}>Copy summary</button>
          <button type="button" class="btn-sim" onClick={downloadCsv}>Download CSV</button>
          <button type="button" class="btn-sim" onClick={() => window.print()}>Print / PDF</button>
          <span class="self-center text-sm text-emerald-700 dark:text-emerald-300" role="status">{flash}</span>
        </div>
      </div>
    </div>
  );
}
