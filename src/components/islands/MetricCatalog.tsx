/**
 * Metric catalogue (filters: family, vendor, track; AI metrics first) and
 * side-by-side comparator for 2 to 4 metrics. State is reflected in the URL:
 * /metrics?family=ai-consumption&compare=microsoft-copilot-credit,salesforce-flex-credit
 */
import type { MetricItem } from '../../lib/data/site.ts';
import { FAMILY_LABELS, TRACK_LABELS } from '../../lib/data/labels.ts';
import { METRIC_FAMILIES, TRACKS_OR_BOTH } from '../../lib/data/enums.ts';
import { TrackBadge, VerificationBadge } from '../ui/Badges.tsx';
import { FilterSelect } from './FilterSelect.tsx';
import { useUrlParams } from './url-state.ts';

const KEYS = ['family', 'vendor', 'track', 'compare'] as const;
const MAX_COMPARE = 4;
const TRACK_ORDER = { ai: 0, both: 1, software: 2 } as const;

interface Props {
  items: MetricItem[];
  fields: { key: string; label: string }[];
}

export default function MetricCatalog({ items, fields }: Props) {
  const { params, set } = useUrlParams(KEYS);

  const selected = (params.compare ?? '').split(',').filter((id) => items.some((i) => i.id === id));
  const toggle = (id: string) => {
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id].slice(0, MAX_COMPARE);
    set('compare', next.join(','));
  };

  const vendors = [...new Map(items.map((i) => [i.vendor ?? 'generic', i.vendorName])).entries()].sort((a, b) =>
    a[0] === 'generic' ? -1 : b[0] === 'generic' ? 1 : a[1].localeCompare(b[1]),
  );
  const families = METRIC_FAMILIES.filter((f) => items.some((i) => i.family === f));

  const list = items
    .filter(
      (i) =>
        (!params.family || i.family === params.family) &&
        (!params.vendor || (i.vendor ?? 'generic') === params.vendor) &&
        (!params.track || i.track === params.track),
    )
    .sort(
      (a, b) =>
        TRACK_ORDER[a.track] - TRACK_ORDER[b.track] ||
        Number(b.generic) - Number(a.generic) ||
        a.name.localeCompare(b.name),
    );

  const compared = selected.map((id) => items.find((i) => i.id === id)!);

  return (
    <div>
      {/* Comparator */}
      <section aria-labelledby="compare-title" class="rounded-xl border border-ai-200 bg-ai-50 p-4 dark:border-ai-800 dark:bg-ai-950">
        <h2 id="compare-title" class="text-lg font-semibold">Compare metrics</h2>
        {compared.length < 2 ? (
          <p class="mt-1 text-sm text-slate-700 dark:text-slate-300">
            Select 2 to {MAX_COMPARE} metrics below with “Compare” to see them side by side.
            {compared.length === 1 && <> Selected: <strong>{compared[0].name}</strong>.</>}
          </p>
        ) : (
          <div class="relative mt-3 overflow-x-auto">
            <table class="w-full min-w-[40rem] table-fixed border-collapse text-left text-sm">
              <caption class="sr-only">Selected metrics side by side</caption>
              <thead>
                <tr>
                  <th scope="col" class="w-36 p-2 text-xs uppercase text-slate-600 dark:text-slate-400">Field</th>
                  {compared.map((m) => (
                    <th scope="col" class="p-2 align-top">
                      <a href={m.url} class="font-semibold text-ai-800 hover:underline dark:text-ai-200">{m.name}</a>
                      <span class="block text-xs font-normal text-slate-600 dark:text-slate-400">{m.vendorName}</span>
                      <button type="button" onClick={() => toggle(m.id)} class="mt-1 text-xs underline">
                        Remove<span class="sr-only"> {m.name}</span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fields.map((f) => (
                  <tr class="border-t border-ai-200 dark:border-ai-800">
                    <th scope="row" class="p-2 align-top text-xs font-semibold uppercase text-slate-600 dark:text-slate-400">{f.label}</th>
                    {compared.map((m) => (
                      <td class="whitespace-pre-line p-2 align-top">
                        {m.compare[f.key] ?? <span class="text-slate-500 dark:text-slate-400">Not documented</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Filters */}
      <div class="mt-6 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900">
        <FilterSelect id="m-family" label="Family" value={params.family ?? ''} onChange={(v) => set('family', v)}
          options={families.map((f) => ({ value: f, label: FAMILY_LABELS[f] }))} />
        <FilterSelect id="m-vendor" label="Vendor" value={params.vendor ?? ''} onChange={(v) => set('vendor', v)}
          options={vendors.map(([id, name]) => ({ value: id, label: name }))} />
        <FilterSelect id="m-track" label="Track" value={params.track ?? ''} onChange={(v) => set('track', v)}
          options={TRACKS_OR_BOTH.map((t) => ({ value: t, label: TRACK_LABELS[t] }))} />
      </div>

      <p class="mt-3 text-sm text-slate-600 dark:text-slate-400" aria-live="polite">
        {list.length} of {items.length} metric{items.length === 1 ? '' : 's'}
      </p>

      <ul class="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((m) => {
          const checked = selected.includes(m.id);
          const disabled = !checked && selected.length >= MAX_COMPARE;
          return (
            <li class="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <TrackBadge track={m.track} />
                <span class="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {FAMILY_LABELS[m.family]}
                </span>
                <VerificationBadge show={m.needs_verification} />
              </div>
              <h3 class="font-semibold">
                <a href={m.url} class="hover:underline">{m.name}</a>
              </h3>
              <p class="text-xs font-medium text-slate-600 dark:text-slate-400">{m.generic ? 'Generic metric' : m.vendorName}</p>
              <p class="line-clamp-3 text-sm text-slate-700 dark:text-slate-300">{m.definition}</p>
              <label class="mt-auto inline-flex items-center gap-2 pt-1 text-sm">
                <input type="checkbox" checked={checked} disabled={disabled} onChange={() => toggle(m.id)}
                  class="h-4 w-4 accent-ai-600" />
                Compare<span class="sr-only"> {m.name}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
