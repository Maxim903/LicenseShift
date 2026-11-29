/**
 * Monthly cost per purchase model: SVG line chart with legend, direct end labels,
 * crosshair + tooltip on hover/focus, and a table view. No chart library needed.
 */
import { useMemo, useRef, useState } from 'preact/hooks';

export interface Series {
  id: string;
  label: string;
  /** CSS colour (a --series-N variable). */
  color: string;
  values: number[];
}

interface Props {
  series: Series[];
  format: (v: number) => string;
  title: string;
  /** Axis unit: months (default) or years. */
  period?: 'month' | 'year';
}

const W = 640;
const H = 280;
const M = { top: 16, right: 120, bottom: 32, left: 64 };

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((k) => k * p).find((x) => x >= v) ?? 10 * p;
}

export default function CostChart({ series, format, title, period = 'month' }: Props) {
  const prefix = period === 'year' ? 'Y' : 'M';
  const periodName = period === 'year' ? 'Year' : 'Month';
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const months = series[0]?.values.length ?? 0;
  const max = useMemo(() => niceMax(Math.max(0, ...series.flatMap((s) => s.values))), [series]);
  const iw = W - M.left - M.right;
  const ih = H - M.top - M.bottom;
  const x = (i: number) => M.left + (months <= 1 ? iw / 2 : (i * iw) / (months - 1));
  const y = (v: number) => M.top + ih - (v / max) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((k) => k * max);
  const xTicks = Array.from({ length: months }, (_, i) => i).filter((i) => period === 'year' || i === 0 || (i + 1) % (months > 12 ? 6 : 3) === 0);

  // Direct labels at the end of each line, spread to avoid collisions (min 14px apart).
  const labels = useMemo(() => {
    const ls = series.map((s) => ({ id: s.id, label: s.label, color: s.color, y: y(s.values[months - 1] ?? 0) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ls.length; i++) if (ls[i].y - ls[i - 1].y < 14) ls[i].y = ls[i - 1].y + 14;
    return ls;
  }, [series, max]);

  const onMove = (e: PointerEvent) => {
    const svg = svgRef.current;
    if (!svg || months === 0) return;
    const rect = svg.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((px - M.left) / iw) * (months - 1));
    setHover(Math.min(months - 1, Math.max(0, i)));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') setHover((h) => Math.min(months - 1, (h ?? -1) + 1));
    if (e.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? months) - 1));
    if (e.key === 'Escape') setHover(null);
  };

  if (!series.length) return null;
  return (
    <figure class="viz-root print-break-avoid">
      <figcaption class="mb-2 text-sm font-semibold">{title}</figcaption>
      <ul class="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Legend">
        {series.map((s) => (
          <li class="inline-flex items-center gap-1.5">
            <span class="inline-block h-0.5 w-4 rounded" style={{ background: s.color, height: '3px' }} aria-hidden="true" />
            {s.label}
          </li>
        ))}
      </ul>
      <div class="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          class="h-auto w-full touch-none select-none"
          role="img"
          aria-label={`${title}. Use the table below for exact values. Arrow keys move the crosshair.`}
          tabIndex={0}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g>
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} stroke="var(--viz-grid)" stroke-width="1" />
              <text x={M.left - 8} y={y(t)} text-anchor="end" dominant-baseline="middle" font-size="11" fill="var(--viz-text-2)">{format(t)}</text>
            </g>
          ))}
          {xTicks.map((i) => (
            <text x={x(i)} y={H - 10} text-anchor="middle" font-size="11" fill="var(--viz-text-2)">{prefix}{i + 1}</text>
          ))}
          {series.map((s) => (
            <polyline
              fill="none"
              stroke={s.color}
              stroke-width="2"
              stroke-linejoin="round"
              stroke-linecap="round"
              points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
            />
          ))}
          {labels.map((l) => (
            <text x={W - M.right + 8} y={l.y} dominant-baseline="middle" font-size="11" fill="var(--viz-text)">
              <tspan fill={l.color} aria-hidden="true">● </tspan>{l.label}
            </text>
          ))}
          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + ih} stroke="var(--viz-text-2)" stroke-width="1" stroke-dasharray="3 3" />
              {series.map((s) => (
                <circle cx={x(hover)} cy={y(s.values[hover])} r="4.5" fill={s.color} stroke="var(--viz-surface)" stroke-width="2" />
              ))}
            </g>
          )}
        </svg>
        {hover !== null && (
          <div
            class="pointer-events-none absolute top-2 z-10 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900"
            style={{ left: `${(x(hover) / W) * 100}%`, transform: x(hover) > W / 2 ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)' }}
            role="status"
          >
            <p class="mb-1 font-semibold">{periodName} {hover + 1}</p>
            {series.map((s) => (
              <p class="flex items-center justify-between gap-4">
                <span class="inline-flex items-center gap-1.5"><span class="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />{s.label}</span>
                <span class="tabular-nums">{format(s.values[hover])}</span>
              </p>
            ))}
          </div>
        )}
      </div>
      <details class="mt-2 text-sm no-print">
        <summary class="cursor-pointer text-slate-600 dark:text-slate-400">Show data table</summary>
        <div class="mt-2 max-h-72 overflow-auto">
          <table class="w-full text-right text-xs tabular-nums">
            <thead>
              <tr>
                <th scope="col" class="p-1 text-left">{periodName}</th>
                {series.map((s) => <th scope="col" class="p-1">{s.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: months }, (_, i) => (
                <tr class="border-t border-slate-200 dark:border-slate-800">
                  <th scope="row" class="p-1 text-left font-normal">{i + 1}</th>
                  {series.map((s) => <td class="p-1">{format(s.values[i])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
