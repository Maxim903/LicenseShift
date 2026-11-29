/**
 * Offers table, sortable and filterable by vendor, category and licensing model.
 * Becomes a list of cards on small screens (`.rtable` in global.css).
 */
import { useState } from 'preact/hooks';
import type { OfferItem } from '../../lib/data/site.ts';
import { CATEGORY_LABELS, MODEL_LABELS } from '../../lib/data/labels.ts';
import { CATEGORIES, LICENSING_MODELS } from '../../lib/data/enums.ts';
import { formatDate, formatMoney } from '../../lib/format.ts';
import { VerificationBadge } from '../ui/Badges.tsx';
import { FilterSelect } from './FilterSelect.tsx';
import { useUrlParams } from './url-state.ts';

type SortKey = 'vendor' | 'name' | 'unit' | 'price' | 'verified';

const COLUMNS: { key: SortKey | null; label: string }[] = [
  { key: 'vendor', label: 'Vendor' },
  { key: 'name', label: 'Offer' },
  { key: null, label: 'Licensing models' },
  { key: 'unit', label: 'Billing unit' },
  { key: 'price', label: 'Public list price' },
  { key: 'verified', label: 'Last verified' },
];

const KEYS = ['vendor', 'category', 'model'] as const;

interface Props {
  items: OfferItem[];
  /** Unique prefix for form control ids. */
  idPrefix: string;
  accent?: 'ai' | 'software';
}

export default function OffersTable({ items, idPrefix, accent = 'ai' }: Props) {
  const linkClass =
    accent === 'ai'
      ? 'font-semibold text-ai-700 hover:underline dark:text-ai-300'
      : 'font-semibold text-software-700 hover:underline dark:text-software-200';
  const { params, set, reset } = useUrlParams(KEYS);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'vendor', dir: 1 });

  const vendors = [...new Map(items.map((i) => [i.vendor, i.vendorName])).entries()].sort((a, b) =>
    a[1].localeCompare(b[1]),
  );
  const categories = CATEGORIES.filter((c) => items.some((i) => i.category === c));
  const models = LICENSING_MODELS.filter((m) => items.some((i) => i.licensing_models.includes(m)));

  const value = (i: OfferItem, key: SortKey): string | number => {
    switch (key) {
      case 'vendor': return `${i.vendorName} ${i.name}`;
      case 'name': return i.name;
      case 'unit': return i.unit;
      case 'price': return i.price?.amount ?? Number.POSITIVE_INFINITY;
      case 'verified': return i.verified_on;
    }
  };

  const rows = items
    .filter(
      (i) =>
        (!params.vendor || i.vendor === params.vendor) &&
        (!params.category || i.category === params.category) &&
        (!params.model || i.licensing_models.includes(params.model as OfferItem['licensing_models'][number])),
    )
    .sort((a, b) => {
      const va = value(a, sort.key);
      const vb = value(b, sort.key);
      const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb));
      return cmp * sort.dir;
    });

  const toggle = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: 1 }));

  return (
    <div>
      <div class="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
        <FilterSelect id={`${idPrefix}-vendor`} label="Vendor" value={params.vendor ?? ''} onChange={(v) => set('vendor', v)}
          options={vendors.map(([id, name]) => ({ value: id, label: name }))} />
        <FilterSelect id={`${idPrefix}-category`} label="Category" value={params.category ?? ''} onChange={(v) => set('category', v)}
          options={categories.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))} />
        <FilterSelect id={`${idPrefix}-model`} label="Licensing model" value={params.model ?? ''} onChange={(v) => set('model', v)}
          options={models.map((m) => ({ value: m, label: MODEL_LABELS[m] }))} />
        <div class="flex items-end">
          <button type="button" onClick={reset}
            class="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-white dark:border-slate-700 dark:hover:bg-slate-800">
            Reset
          </button>
        </div>
      </div>

      <p class="mt-3 text-sm text-slate-600 dark:text-slate-400" aria-live="polite">
        {rows.length} of {items.length} offer{items.length === 1 ? '' : 's'}
      </p>

      <div class="relative mt-2 overflow-x-auto">
        <table class="rtable w-full text-left text-sm">
          <caption class="sr-only">Tracked offers. Click a column header to sort.</caption>
          <thead class="border-b border-slate-300 text-xs uppercase tracking-wide text-slate-600 dark:border-slate-700 dark:text-slate-400">
            <tr>
              {COLUMNS.map((c) => (
                <th
                  scope="col"
                  class="px-3 py-2"
                  aria-sort={c.key && sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}
                >
                  {c.key ? (
                    <button type="button" onClick={() => toggle(c.key!)} class="inline-flex items-center gap-1 uppercase hover:underline">
                      {c.label}
                      <span aria-hidden="true">{sort.key === c.key ? (sort.dir === 1 ? '▲' : '▼') : '↕'}</span>
                    </button>
                  ) : (
                    c.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <tr class="border-b border-slate-200 align-top dark:border-slate-800">
                <td data-label="Vendor" class="px-3 py-3">{o.vendorName}</td>
                <td data-label="Offer" class="px-3 py-3">
                  <a href={o.url} class={linkClass}>{o.name}</a>
                  <span class="block text-xs text-slate-500 dark:text-slate-400">{CATEGORY_LABELS[o.category]}</span>
                </td>
                <td data-label="Models" class="px-3 py-3">{o.licensing_models.map((m) => MODEL_LABELS[m]).join(', ')}</td>
                <td data-label="Billing unit" class="px-3 py-3">
                  {o.unitUrl ? <a href={o.unitUrl} class="hover:underline">{o.unit}</a> : o.unit}
                </td>
                <td data-label="List price" class="px-3 py-3">
                  {o.price ? (
                    <>
                      <span class="font-semibold">{formatMoney(o.price.amount, o.price.currency)}</span>
                      <span class="block text-xs text-slate-500 dark:text-slate-400">{o.price.label}</span>
                    </>
                  ) : (
                    '—'
                  )}
                </td>
                <td data-label="Last verified" class="px-3 py-3">
                  <time dateTime={o.verified_on}>{formatDate(o.verified_on)}</time>
                  {o.needs_verification && (
                    <span class="mt-1 block"><VerificationBadge /></span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
