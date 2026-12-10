/**
 * List price history chart: pick licenses, see how their list price moved.
 * Lines are indexed to each license's first documented price (0 %), because per-user,
 * per-core and per-token prices cannot share one axis. Prices change in steps, so lines
 * are step lines; a dashed segment is a price announced for a later date.
 * All figures come from src/lib/simulator/price-history.ts; this file only draws them.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  chartDomain,
  dayNumber,
  formatPct,
  placeLabels,
  priceAt,
  seriesEnd,
  seriesSegments,
  yearTicks,
  type PriceSeries,
} from '../../lib/simulator/price-history.ts';
import { formatDate, formatMoney, hostname } from '../../lib/format.ts';

interface Props {
  series: PriceSeries[];
  /** Build date (YYYY-MM-DD): lines of current prices run up to it. */
  today: string;
  defaultKeys: string[];
  /** Home page version: shorter chart, license picker in a drop-down, link to the full page. */
  compact?: boolean;
  /** Full page URL; the current selection is passed in `?licenses=`. */
  fullHref?: string;
  /** Read and write the selection in the page URL (full page). */
  syncUrl?: boolean;
  idPrefix: string;
}

const PARAM = 'licenses';
const PAD = { top: 16, right: 16, bottom: 28, left: 52 };
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const monthYear = (iso: string) => shortDate.format(new Date(`${iso}T00:00:00Z`));

export function PriceHistoryChart({ series, today, defaultKeys, compact = false, fullHref, syncUrl = false, idPrefix }: Props) {
  const [selected, setSelected] = useState<string[]>(defaultKeys);
  const [width, setWidth] = useState(compact ? 520 : 760);
  const [hover, setHover] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const height = compact ? 250 : 360;

  // Colour follows the license (its position in the full list), never the selection order.
  const slot = useMemo(() => new Map(series.map((s, i) => [s.key, (i % 8) + 1])), [series]);
  const byVendor = useMemo(() => {
    const groups = new Map<string, PriceSeries[]>();
    for (const s of series) groups.set(s.vendorName, [...(groups.get(s.vendorName) ?? []), s]);
    return [...groups.entries()];
  }, [series]);

  useEffect(() => {
    if (!syncUrl) return;
    const raw = new URLSearchParams(window.location.search).get(PARAM);
    if (raw !== null) setSelected(raw.split(',').filter((k) => slot.has(k)));
  }, []);

  useEffect(() => {
    if (!syncUrl) return;
    const url = new URL(window.location.href);
    url.searchParams.set(PARAM, selected.join(','));
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  }, [selected]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const shown = series.filter((s) => selected.includes(s.key));
  const domain = chartDomain(shown, today);
  const toggle = (key: string) => setSelected((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));

  const plotW = width - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const d0 = domain ? dayNumber(domain.xMin) : 0;
  const d1 = domain ? Math.max(dayNumber(domain.xMax), d0 + 1) : 1;
  const yLo = domain ? domain.yTicks[0] : 0;
  const yHi = domain ? domain.yTicks[domain.yTicks.length - 1] : 1;
  const x = (iso: string) => PAD.left + ((dayNumber(iso) - d0) / (d1 - d0)) * plotW;
  const y = (pct: number) => PAD.top + (1 - (pct - yLo) / (yHi - yLo || 1)) * plotH;
  const dateAtX = (px: number) => {
    const day = d0 + ((px - PAD.left) / plotW) * (d1 - d0);
    return new Date(Math.round(day) * 86_400_000).toISOString().slice(0, 10);
  };

  /** Step path of a series, split at today into a solid (known) and a dashed (announced) part. */
  const paths = (s: PriceSeries) => {
    const segs = seriesSegments(s, today);
    const solid: string[] = [];
    const dashed: string[] = [];
    segs.forEach((seg, i) => {
      const target = seg.from > today ? dashed : solid;
      const prev = segs[i - 1];
      if (prev) target.push(`M${x(seg.from)},${y(prev.pct)}V${y(seg.pct)}`);
      const splitAt = seg.from <= today && seg.to > today ? today : null;
      if (splitAt) {
        solid.push(`M${x(seg.from)},${y(seg.pct)}H${x(splitAt)}`);
        dashed.push(`M${x(splitAt)},${y(seg.pct)}H${x(seg.to)}`);
      } else {
        target.push(`M${x(seg.from)},${y(seg.pct)}H${x(seg.to)}`);
      }
    });
    return { solid: solid.join(''), dashed: dashed.join('') };
  };

  // Price next to each documented price: the current price of each line first, then the first one, then the rest.
  const labelCandidates = shown.flatMap((s) => {
    const segs = seriesSegments(s, today);
    const order = segs.map((_, i) => i).sort((a, b) => (b === segs.length - 1 ? 1 : 0) - (a === segs.length - 1 ? 1 : 0) || a - b);
    return order.map((i) => ({ key: `${s.key}@${segs[i].from}`, text: formatMoney(segs[i].amount, s.currency), x: x(segs[i].from), y: y(segs[i].pct), rank: i === segs.length - 1 ? 0 : i === 0 ? 1 : 2 }));
  }).sort((a, b) => a.rank - b.rank);
  const pointBoxes = labelCandidates.map((c) => ({ x0: c.x - 5, y0: c.y - 5, x1: c.x + 5, y1: c.y + 5 }));
  const priceLabels = domain
    ? placeLabels(labelCandidates, { x0: PAD.left, y0: 0, x1: width - 2, y1: height - PAD.bottom }, { charWidth: 6.4, height: 13, gap: 6, obstacles: pointBoxes })
    : [];

  const hoverRows = hover
    ? shown.map((s) => ({ s, seg: priceAt(s, hover, today) })).filter((r) => r.seg !== null)
    : [];
  const tipLeft = hover ? x(hover) : 0;

  const linkWithSelection = fullHref ? `${fullHref}?${PARAM}=${encodeURIComponent(selected.join(','))}` : undefined;

  const picker = (
    <fieldset class="min-w-0">
      <legend class="sr-only">Licenses shown on the chart</legend>
      <div class="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <button type="button" class="link" onClick={() => setSelected(series.map((s) => s.key))}>Select all</button>
        <button type="button" class="link" onClick={() => setSelected([])}>Clear</button>
      </div>
      <div class="space-y-3">
        {byVendor.map(([vendor, list]) => (
          <div key={vendor}>
            <p class="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{vendor}</p>
            <ul class="mt-1 space-y-1">
              {list.map((s) => {
                const id = `${idPrefix}-${s.key.replace(/[^a-z0-9]+/gi, '-')}`;
                return (
                  <li key={s.key} class="flex items-start gap-2 text-sm">
                    <input id={id} type="checkbox" class="mt-1 size-4 shrink-0 accent-ai-700" checked={selected.includes(s.key)} onChange={() => toggle(s.key)} />
                    <label for={id} class="flex min-w-0 items-start gap-2">
                      <span aria-hidden="true" class="mt-[9px] block h-[3px] w-4 shrink-0 rounded-full" style={{ background: `var(--series-${slot.get(s.key)})` }} />
                      <span>{s.label}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </fieldset>
  );

  return (
    <div class="viz-root">
      <div class={compact ? '' : 'grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]'}>
        <div class="min-w-0">
          {compact && (
            <details class="relative mb-3">
              <summary class="inline-flex cursor-pointer list-none items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900">
                Choose licenses
                <span class="text-slate-500 dark:text-slate-400">· {selected.length} of {series.length}</span>
                <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" class="opacity-60"><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" stroke-width="1.5" /></svg>
              </summary>
              <div class="absolute left-0 z-30 mt-2 max-h-80 w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                {picker}
              </div>
            </details>
          )}

          <div ref={box} class="relative w-full">
            {domain ? (
              <svg
                width={width}
                height={height}
                viewBox={`0 0 ${width} ${height}`}
                role="img"
                aria-label={`List price change since the first documented price, for ${shown.map((s) => s.label).join('; ')}. The same figures are in the table below the chart.`}
                class="block h-auto max-w-full touch-none select-none"
                onPointerMove={(e) => {
                  const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
                  const px = e.clientX - r.left;
                  setHover(px >= PAD.left && px <= width - PAD.right ? dateAtX(px) : null);
                }}
                onPointerLeave={() => setHover(null)}
              >
                {/* grid and % axis */}
                {domain.yTicks.map((t) => (
                  <g key={t}>
                    <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--viz-text-2)' : 'var(--viz-grid)'} stroke-width={1} />
                    <text x={PAD.left - 8} y={y(t)} dy="0.32em" text-anchor="end" font-size="12" fill="var(--viz-text-2)">{formatPct(t)}</text>
                  </g>
                ))}
                {/* years */}
                {yearTicks(domain.xMin, domain.xMax).map((t) => (
                  <g key={t}>
                    <line x1={x(t)} x2={x(t)} y1={height - PAD.bottom} y2={height - PAD.bottom + 4} stroke="var(--viz-text-2)" />
                    <text x={x(t)} y={height - 8} text-anchor="middle" font-size="12" fill="var(--viz-text-2)">{t.slice(0, 4)}</text>
                  </g>
                ))}
                {/* today */}
                {today < domain.xMax && (
                  <g>
                    <line x1={x(today)} x2={x(today)} y1={PAD.top} y2={height - PAD.bottom} stroke="var(--viz-text-2)" stroke-dasharray="2 3" />
                  </g>
                )}
                {/* lines */}
                {shown.map((s) => {
                  const { solid, dashed } = paths(s);
                  const color = `var(--series-${slot.get(s.key)})`;
                  return (
                    <g key={s.key}>
                      <path d={solid} fill="none" stroke={color} stroke-width={2} stroke-linecap="round" />
                      {dashed && <path d={dashed} fill="none" stroke={color} stroke-width={2} stroke-dasharray="5 4" />}
                      {seriesSegments(s, today).map((seg) => (
                        <circle key={seg.from} cx={x(seg.from)} cy={y(seg.pct)} r={4} fill={color} stroke="var(--viz-surface)" stroke-width={2} />
                      ))}
                      {!s.stillCurrent && <circle cx={x(seriesEnd(s, today))} cy={y(seriesSegments(s, today).at(-1)!.pct)} r={7} fill="none" stroke={color} stroke-width={1} />}
                    </g>
                  );
                })}
                {/* prices */}
                {priceLabels.map((l) => (
                  <text key={l.key} x={l.x} y={l.y} text-anchor={l.anchor} font-size="11" font-weight="600" fill="var(--viz-text)" stroke="var(--viz-surface)" stroke-width={3} paint-order="stroke" class="tabular-nums">
                    {l.text}
                  </text>
                ))}
                {/* crosshair */}
                {hover && hoverRows.length > 0 && (
                  <line x1={tipLeft} x2={tipLeft} y1={PAD.top} y2={height - PAD.bottom} stroke="var(--viz-text)" stroke-width={1} opacity={0.4} />
                )}
              </svg>
            ) : (
              <div class="flex items-center justify-center rounded-lg border border-dashed border-slate-300 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-400" style={{ height: `${height}px` }}>
                Choose at least one license to draw the chart.
              </div>
            )}

            {hover && hoverRows.length > 0 && (
              <div
                class="pointer-events-none absolute top-2 z-10 w-72 max-w-[80%] rounded-lg border border-slate-200 bg-white/95 p-3 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900/95"
                style={tipLeft > width / 2 ? { right: `${width - tipLeft + 12}px` } : { left: `${tipLeft + 12}px` }}
              >
                <p class="font-semibold text-slate-900 dark:text-slate-100">{monthYear(hover)}</p>
                <ul class="mt-1.5 space-y-1">
                  {hoverRows.map(({ s, seg }) => (
                    <li key={s.key} class="flex items-start gap-2">
                      <span aria-hidden="true" class="mt-[6px] block h-[3px] w-3 shrink-0 rounded-full" style={{ background: `var(--series-${slot.get(s.key)})` }} />
                      <span class="min-w-0 flex-1 text-slate-700 dark:text-slate-300">{s.label}</span>
                      <span class="whitespace-nowrap text-right tabular-nums text-slate-900 dark:text-slate-100">
                        {formatMoney(seg!.amount, s.currency)} <span class="text-slate-500 dark:text-slate-400">{formatPct(seg!.pct)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* legend */}
          {shown.length > 0 && (
            <ul class="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm" aria-label="Legend">
              {shown.map((s) => {
                const last = seriesSegments(s, today).at(-1)!;
                return (
                  <li key={s.key} class="flex items-center gap-2">
                    <span aria-hidden="true" class="block h-[3px] w-4 rounded-full" style={{ background: `var(--series-${slot.get(s.key)})` }} />
                    <span class="text-slate-700 dark:text-slate-300">{s.label}</span>
                    <span class="tabular-nums text-slate-500 dark:text-slate-400">
                      {formatMoney(last.amount, s.currency)} · {formatPct(last.pct)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          <p class="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Public list prices in USD, before any discount; the price is shown where it changes. Each line starts at 0% on the license’s earliest documented price and changes only when the vendor published a new price. Dotted vertical line: today. Dashed: announced, not yet in effect. A ring marks a price that is no longer current.
          </p>

          {compact && linkWithSelection && (
            <p class="mt-3 text-sm">
              <a href={linkWithSelection} class="link">Open the full chart with these licenses →</a>
            </p>
          )}

          {!compact && shown.length > 0 && (
            <details class="mt-6">
              <summary class="cursor-pointer text-sm font-medium">Show the data as a table</summary>
              <div class="mt-3 overflow-x-auto">
                <table class="w-full min-w-[36rem] text-left text-sm">
                  <thead class="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <tr>
                      <th class="py-2 pr-4 font-semibold">Licence</th>
                      <th class="py-2 pr-4 font-semibold">From</th>
                      <th class="py-2 pr-4 text-right font-semibold">List price</th>
                      <th class="py-2 pr-4 text-right font-semibold">Change</th>
                      <th class="py-2 font-semibold">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.flatMap((s) =>
                      seriesSegments(s, today).map((seg, i) => (
                        <tr key={`${s.key}-${seg.from}`} class="border-b border-slate-100 align-top dark:border-slate-800">
                          <td class="py-2 pr-4">{i === 0 ? <a href={s.offerUrl} class="link">{s.label}</a> : ''}</td>
                          <td class="py-2 pr-4 whitespace-nowrap">{formatDate(seg.from)}</td>
                          <td class="py-2 pr-4 text-right tabular-nums">{formatMoney(seg.amount, s.currency)}</td>
                          <td class="py-2 pr-4 text-right tabular-nums">{formatPct(seg.pct)}</td>
                          <td class="py-2">
                            <a href={s.points[i].source} class="link" rel="noopener">{hostname(s.points[i].source)}</a>
                            {s.points[i].note && <span class="block text-xs text-slate-500 dark:text-slate-400">{s.points[i].note}</span>}
                          </td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </div>

        {!compact && (
          <aside class="lg:border-l lg:border-slate-200 lg:pl-6 dark:lg:border-slate-800">
            <h2 class="mb-3 text-sm font-semibold">Licenses</h2>
            {picker}
          </aside>
        )}
      </div>
    </div>
  );
}
