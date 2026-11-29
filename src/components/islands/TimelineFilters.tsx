/**
 * Timeline with filters (track, vendor, type, severity, year) reflected in the URL.
 * Example: /timeline?track=ai&vendor=microsoft
 */
import { useMemo } from 'preact/hooks';
import type { ChangeItem } from '../../lib/data/site.ts';
import { CHANGE_TYPE_LABELS, SEVERITY_LABELS, TRACK_LABELS } from '../../lib/data/labels.ts';
import { CHANGE_TYPES, SEVERITIES, TRACKS } from '../../lib/data/enums.ts';
import { ChangeCard } from '../ui/ChangeCard.tsx';
import { FilterSelect } from './FilterSelect.tsx';
import { useUrlParams } from './url-state.ts';

const KEYS = ['track', 'vendor', 'type', 'severity', 'year'] as const;

interface Props {
  items: ChangeItem[];
  vendors: { id: string; name: string }[];
  today: string;
}

export default function TimelineFilters({ items, vendors, today }: Props) {
  const { params, set, reset } = useUrlParams(KEYS);

  const years = useMemo(
    () => [...new Set(items.map((i) => i.effective_on.slice(0, 4)))].sort().reverse(),
    [items],
  );
  const usedTypes = new Set(items.map((i) => i.type));

  const filtered = items.filter(
    (i) =>
      (!params.track || i.track === params.track) &&
      (!params.vendor || i.vendor === params.vendor) &&
      (!params.type || i.type === params.type) &&
      (!params.severity || i.severity === params.severity) &&
      (!params.year || i.effective_on.startsWith(params.year)),
  );

  const byYear = new Map<string, ChangeItem[]>();
  for (const i of filtered) {
    const y = i.effective_on.slice(0, 4);
    byYear.set(y, [...(byYear.get(y) ?? []), i]);
  }
  const active = KEYS.some((k) => params[k]);

  return (
    <div>
      <form
        role="search"
        aria-label="Filter changes"
        class="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3 lg:grid-cols-6 dark:border-slate-800 dark:bg-slate-900"
        onSubmit={(e) => e.preventDefault()}
      >
        <FilterSelect id="f-track" label="Track" value={params.track ?? ''} onChange={(v) => set('track', v)}
          options={TRACKS.map((t) => ({ value: t, label: TRACK_LABELS[t] }))} />
        <FilterSelect id="f-vendor" label="Vendor" value={params.vendor ?? ''} onChange={(v) => set('vendor', v)}
          options={vendors.map((v) => ({ value: v.id, label: v.name }))} />
        <FilterSelect id="f-type" label="Type" value={params.type ?? ''} onChange={(v) => set('type', v)}
          options={CHANGE_TYPES.filter((t) => usedTypes.has(t)).map((t) => ({ value: t, label: CHANGE_TYPE_LABELS[t] }))} />
        <FilterSelect id="f-severity" label="Severity" value={params.severity ?? ''} onChange={(v) => set('severity', v)}
          options={SEVERITIES.map((s) => ({ value: s, label: SEVERITY_LABELS[s] }))} />
        <FilterSelect id="f-year" label="Year" value={params.year ?? ''} onChange={(v) => set('year', v)}
          options={years.map((y) => ({ value: y, label: y }))} />
        <div class="flex items-end">
          <button
            type="button"
            onClick={reset}
            disabled={!active}
            class="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-white disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Reset filters
          </button>
        </div>
      </form>

      <p class="mt-4 text-sm text-slate-600 dark:text-slate-400" aria-live="polite">
        {filtered.length} of {items.length} change{items.length === 1 ? '' : 's'}
      </p>

      {filtered.length === 0 ? (
        <p class="mt-6 rounded-lg border border-dashed border-slate-300 p-6 text-center text-slate-600 dark:border-slate-700 dark:text-slate-400">
          No change matches these filters.
        </p>
      ) : (
        [...byYear.entries()].map(([year, list]) => (
          <section class="mt-6" aria-labelledby={`y-${year}`}>
            <h2 id={`y-${year}`} class="mb-3 text-xl font-bold">{year}</h2>
            <ol class="grid gap-3 md:grid-cols-2">
              {list.map((item) => (
                <li>
                  <ChangeCard item={item} today={today} />
                </li>
              ))}
            </ol>
          </section>
        ))
      )}
    </div>
  );
}
