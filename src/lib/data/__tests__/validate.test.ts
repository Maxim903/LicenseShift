import { describe, expect, it } from 'vitest';
import { emptyDataset, validateDataset, type RawDataset } from '../validate.ts';
import type { CollectionName } from '../enums.ts';

/** Minimal, fully valid dataset (fictitious ids; not published data). */
function validDataset(): RawDataset {
  const ds = emptyDataset();
  const add = (collection: CollectionName, data: Record<string, unknown>) =>
    ds[collection].push({
      file: `src/content/${collection}/${data.id}.yaml`,
      basename: String(data.id),
      data,
    });

  add('vendors', {
    id: 'acme',
    name: 'Acme',
    website: 'https://acme.example',
    tracks: ['ai', 'software'],
    summary: 'Test vendor.',
  });
  add('metrics', {
    id: 'credit',
    name: 'Credit',
    vendor: null,
    track: 'both',
    family: 'ai-consumption',
    generic_equivalent: null,
    definition: 'A prepaid consumption unit.',
    what_is_counted: 'Units consumed.',
    virtualization_rules: null,
    multiplexing_indirect_access: null,
    ai_and_agents: null,
    measurement: null,
    sources: ['https://acme.example/credit'],
    verified_on: '2026-11-29',
    needs_verification: false,
  });
  add('metrics', {
    id: 'acme-credit',
    name: 'Acme Credit',
    vendor: 'acme',
    track: 'ai',
    family: 'ai-consumption',
    generic_equivalent: 'credit',
    definition: 'Acme consumption unit.',
    what_is_counted: 'Agent actions.',
    counting_rules: [{ rule: 'Each action consumes credits.', source: 'https://acme.example/rules' }],
    minimums: [{ rule: 'Minimum purchase.', value: 1000, unit: 'credits', source: 'https://acme.example/min' }],
    virtualization_rules: null,
    multiplexing_indirect_access: null,
    ai_and_agents: 'Agents consume credits per action.',
    measurement: null,
    related_metrics: ['credit'],
    history: [{ change: '2026-01-01-acme-credits' }],
    sources: ['https://acme.example/credit'],
    verified_on: new Date('2026-11-29T00:00:00Z'), // YAML parsers produce Date objects
    needs_verification: false,
  });
  add('offers', {
    id: 'acme-agents',
    vendor: 'acme',
    name: 'Acme Agents',
    track: 'ai',
    category: 'ai-agents',
    licensing_models: ['credits'],
    metrics: [{ metric: 'acme-credit', role: 'consumption' }],
    list_prices: [
      {
        label: 'Per 1,000 credits',
        metric: 'acme-credit',
        amount: 10,
        currency: 'USD',
        as_of: '2026-11-01',
        source: 'https://acme.example/pricing',
      },
      { label: 'Enterprise pack', metric: 'acme-credit', amount: null, note: 'Not public.' },
    ],
    sources: ['https://acme.example/pricing'],
    verified_on: '2026-11-29',
    needs_verification: false,
  });
  add('changes', {
    id: '2026-01-01-acme-credits',
    title: 'Acme moves to credits',
    vendor: 'acme',
    offers: ['acme-agents'],
    track: 'ai',
    type: 'new-metric',
    severity: 'high',
    announced_on: null,
    effective_on: '2026-01-01',
    metric_change: { from: ['credit'], to: ['acme-credit'] },
    summary: 'Summary.',
    buyer_impact: 'Impact.',
    sources: ['https://acme.example/news'],
    verified_on: '2026-11-29',
    needs_verification: false,
  });
  add('glossary', {
    id: 'overage',
    term: 'Overage',
    vendor: null,
    track: 'ai',
    definition: 'Usage above the purchased amount.',
    why_it_matters: 'Often billed at a higher rate.',
    related_metrics: ['credit'],
    related_terms: [],
    sources: ['https://acme.example/glossary'],
    verified_on: '2026-11-29',
    needs_verification: false,
  });
  add('pricing_rules', {
    id: 'acme-agents',
    offer: 'acme-agents',
    track: 'ai',
    simulator: 'ai',
    currency: 'USD',
    parameters: [
      {
        key: 'price_per_1k_credits',
        label: 'Price per 1,000 credits',
        value: 10,
        unit: 'USD per 1,000 credits',
        as_of: '2026-11-01',
        source: 'https://acme.example/pricing',
        metric: 'acme-credit',
      },
      {
        key: 'enterprise_price',
        label: 'Enterprise price',
        value: null,
        unit: 'USD',
        as_of: null,
        source: null,
        note: 'Enter the price from your own quote.',
      },
    ],
    needs_verification: false,
    verified_on: '2026-11-29',
  });
  return ds;
}

/** Returns a copy of the dataset with one entry modified. */
function mutate(
  collection: CollectionName,
  id: string,
  fn: (data: Record<string, any>) => void,
): RawDataset {
  const ds = structuredClone(validDataset());
  const entry = ds[collection].find((e) => e.basename === id);
  if (!entry) throw new Error(`fixture ${collection}/${id} not found`);
  fn(entry.data as Record<string, any>);
  return ds;
}

const messages = (ds: RawDataset, strict = false) =>
  validateDataset(ds, { strict }).errors.map((e) => `${e.collection}/${e.path}: ${e.message}`);

describe('validateDataset', () => {
  it('accepts a valid dataset and normalises YAML dates', () => {
    const result = validateDataset(validDataset());
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.counts).toMatchObject({ vendors: 1, metrics: 2, offers: 1, changes: 1, glossary: 1, pricing_rules: 1 });
  });

  // --- Phase 1 acceptance criteria -------------------------------------------------

  it.each([
    ['changes', '2026-01-01-acme-credits'],
    ['offers', 'acme-agents'],
    ['glossary', 'overage'],
    ['metrics', 'acme-credit'],
  ] as const)('rejects a %s entry without sources', (collection, id) => {
    const errs = messages(mutate(collection, id, (d) => (d.sources = [])));
    expect(errs).toContainEqual(expect.stringContaining('at least one https:// source'));
  });

  it('rejects an entry whose sources key is missing', () => {
    const errs = messages(mutate('changes', '2026-01-01-acme-credits', (d) => delete d.sources));
    expect(errs.some((e) => e.startsWith('changes/sources'))).toBe(true);
  });

  it('rejects an unknown vendor id', () => {
    const errs = messages(mutate('offers', 'acme-agents', (d) => (d.vendor = 'globex')));
    expect(errs).toContain('offers/vendor: unknown vendors id "globex"');
  });

  it('rejects an unknown metric id (offer metrics, list prices, related_metrics)', () => {
    expect(messages(mutate('offers', 'acme-agents', (d) => (d.metrics[0].metric = 'nope')))).toContain(
      'offers/metrics[0].metric: unknown metrics id "nope"',
    );
    expect(messages(mutate('glossary', 'overage', (d) => (d.related_metrics = ['nope'])))).toContain(
      'glossary/related_metrics[0]: unknown metrics id "nope"',
    );
    expect(
      messages(mutate('changes', '2026-01-01-acme-credits', (d) => (d.metric_change.to = ['nope']))),
    ).toContain('changes/metric_change.to[0]: unknown metrics id "nope"');
  });

  it('rejects a new-metric change without metric_change', () => {
    const errs = messages(mutate('changes', '2026-01-01-acme-credits', (d) => delete d.metric_change));
    expect(errs).toContainEqual(expect.stringContaining('new-metric must have a metric_change'));
  });

  // --- Other SPEC §4.6 rules --------------------------------------------------------

  it('rejects a non-https source', () => {
    const errs = messages(mutate('glossary', 'overage', (d) => (d.sources = ['http://acme.example'])));
    expect(errs).toContainEqual(expect.stringContaining('must start with https://'));
  });

  it('rejects a list price without a metric', () => {
    const errs = messages(mutate('offers', 'acme-agents', (d) => delete d.list_prices[0].metric));
    expect(errs.some((e) => e.startsWith('offers/list_prices[0].metric'))).toBe(true);
  });

  it('rejects a list price whose metric is not declared by the offer', () => {
    const ds = mutate('offers', 'acme-agents', (d) => (d.list_prices[0].metric = 'credit'));
    expect(messages(ds)).toContain(
      `offers/list_prices[0].metric: metric "credit" is not declared in this offer's metrics`,
    );
  });

  it.each(['currency', 'as_of', 'source'])('rejects a list price amount without %s', (field) => {
    const errs = messages(mutate('offers', 'acme-agents', (d) => delete d.list_prices[0][field]));
    expect(errs).toContain(`offers/list_prices[0].${field}: a list price with an amount must have a ${field}`);
  });

  it('rejects a quantified metric rule with a value but no source', () => {
    const errs = messages(mutate('metrics', 'acme-credit', (d) => (d.minimums[0].source = null)));
    expect(errs).toContain('metrics/minimums[0].source: a quantified rule with a value must have an https:// source');
  });

  it('accepts a quantified metric rule with value null and no source', () => {
    const ds = mutate('metrics', 'acme-credit', (d) => (d.minimums[0] = { rule: 'Unknown', value: null, source: null }));
    expect(messages(ds)).toEqual([]);
  });

  it.each(['unit', 'as_of', 'source'])('rejects a pricing parameter value without %s', (field) => {
    const errs = messages(mutate('pricing_rules', 'acme-agents', (d) => (d.parameters[0][field] = null)));
    expect(errs).toContain(`pricing_rules/parameters[0].${field}: a parameter with a value must have a ${field}`);
  });

  it('rejects a null pricing parameter without a note', () => {
    const errs = messages(mutate('pricing_rules', 'acme-agents', (d) => delete d.parameters[1].note));
    expect(errs).toContainEqual(expect.stringContaining('value: null must have a note'));
  });

  it.each([
    ['missing', undefined],
    ['badly formatted', '29/11/2026'],
    ['not a calendar date', '2026-02-30'],
  ])('rejects a %s effective_on', (_label, value) => {
    const errs = messages(mutate('changes', '2026-01-01-acme-credits', (d) => (d.effective_on = value)));
    expect(errs.some((e) => e.startsWith('changes/effective_on'))).toBe(true);
  });

  it('rejects a missing verified_on', () => {
    const errs = messages(mutate('offers', 'acme-agents', (d) => delete d.verified_on));
    expect(errs.some((e) => e.startsWith('offers/verified_on'))).toBe(true);
  });

  it('rejects needs_verification: true only in STRICT mode', () => {
    const ds = mutate('offers', 'acme-agents', (d) => (d.needs_verification = true));
    expect(messages(ds)).toEqual([]);
    expect(messages(ds, true)).toContainEqual(expect.stringContaining('STRICT mode'));
  });

  it('rejects an id that does not match the file name', () => {
    const ds = validDataset();
    ds.glossary[0].basename = 'other-name';
    expect(messages(ds)).toContainEqual(expect.stringContaining('must match the file name'));
  });

  it('rejects a change id that does not start with effective_on and vendor', () => {
    const ds = mutate('changes', '2026-01-01-acme-credits', (d) => (d.effective_on = '2026-02-01'));
    expect(messages(ds)).toContainEqual(expect.stringContaining('i.e. "2026-02-01-acme-"'));
  });

  it('rejects unknown keys (typos)', () => {
    const errs = messages(mutate('glossary', 'overage', (d) => (d.soruces = ['https://x.example'])));
    expect(errs.length).toBeGreaterThan(0);
  });

  it('rejects values outside the controlled lists', () => {
    expect(messages(mutate('changes', '2026-01-01-acme-credits', (d) => (d.severity = 'critical')))).not.toEqual([]);
    expect(messages(mutate('offers', 'acme-agents', (d) => (d.category = 'gaming')))).not.toEqual([]);
    expect(messages(mutate('metrics', 'credit', (d) => (d.family = 'tokens')))).not.toEqual([]);
  });

  it('rejects a TODO placeholder left from a template', () => {
    const errs = messages(mutate('changes', '2026-01-01-acme-credits', (d) => (d.summary = 'TODO: 2-3 sentences')));
    expect(errs).toContain('changes/summary: contains a TODO placeholder');
  });

  it('accepts price_change_pct on a price increase, rejects it elsewhere or with the wrong sign', () => {
    const inc = mutate('changes', '2026-01-01-acme-credits', (d) => { d.type = 'price-increase'; d.metric_change = null; d.price_change_pct = 0.06; });
    expect(messages(inc)).toEqual([]);
    const wrongType = mutate('changes', '2026-01-01-acme-credits', (d) => (d.price_change_pct = 0.06));
    expect(messages(wrongType)).toContainEqual(expect.stringContaining('only allowed on price-increase'));
    const wrongSign = mutate('changes', '2026-01-01-acme-credits', (d) => { d.type = 'price-increase'; d.price_change_pct = -0.1; });
    expect(messages(wrongSign)).toContainEqual(expect.stringContaining('must be positive'));
  });

  it('reports a YAML parse error', () => {
    const ds = validDataset();
    ds.vendors.push({ file: 'broken.yaml', basename: 'broken', data: undefined, parseError: 'bad indent' });
    expect(messages(ds)).toContain('vendors/: YAML parse error: bad indent');
  });
});
