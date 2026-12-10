/**
 * List price history: pure functions behind the price history chart.
 *
 * Prices of different licences are not comparable in absolute terms (per user, per core,
 * per million tokens…), so the chart shows each line as the % change since its first
 * documented price. Each price applies from its date until the next documented price.
 * Nothing is interpolated: between two documented prices the line is flat (a step).
 */

export interface PricePoint {
  /** ISO date from which this list price applies. */
  date: string;
  amount: number;
  source: string;
  note?: string | null;
}

export interface PriceSeries {
  /** Unique key: `<offer id>/<series id>`. */
  key: string;
  label: string;
  vendorName: string;
  offerName: string;
  offerUrl: string;
  currency: string;
  points: PricePoint[];
  /** false: the last price is no longer current, so the line stops at the last point. */
  stillCurrent: boolean;
  note?: string | null;
}

export interface Segment {
  from: string;
  to: string;
  amount: number;
  /** % change against the first documented price of the series. */
  pct: number;
}

const DAY = 86_400_000;

/** Days since 1970-01-01 for an ISO date (UTC, so time zones never shift a date). */
export function dayNumber(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}

/** % change from `base` to `amount`. A base of 0 has no meaningful % change. */
export function pctChange(base: number, amount: number): number | null {
  if (base === 0) return null;
  return (amount / base - 1) * 100;
}

/** Last date drawn for a series: today (or later if a price is already announced), unless the price is no longer current. */
export function seriesEnd(series: PriceSeries, today: string): string {
  const last = series.points[series.points.length - 1].date;
  if (!series.stillCurrent) return last;
  return last > today ? last : today;
}

/** Flat segments of a series, each price lasting until the next one. */
export function seriesSegments(series: PriceSeries, today: string): Segment[] {
  const base = series.points[0].amount;
  const end = seriesEnd(series, today);
  return series.points.map((p, i) => ({
    from: p.date,
    to: i + 1 < series.points.length ? series.points[i + 1].date : end,
    amount: p.amount,
    pct: pctChange(base, p.amount) ?? 0,
  }));
}

/** The documented price in effect on `date`, or null before the first price or after the series ends. */
export function priceAt(series: PriceSeries, date: string, today: string): Segment | null {
  if (date < series.points[0].date || date > seriesEnd(series, today)) return null;
  const segments = seriesSegments(series, today);
  for (let i = segments.length - 1; i >= 0; i--) {
    if (date >= segments[i].from) return segments[i];
  }
  return null;
}

/** A "nice" tick step (1, 2, 2.5 or 5 × 10^k) giving about `count` intervals over `span`. */
export function niceStep(span: number, count = 5): number {
  if (!(span > 0)) return 1;
  const raw = span / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / pow;
  const nice = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10;
  return nice * pow;
}

/** Evenly spaced nice ticks covering [min, max]. */
export function niceTicks(min: number, max: number, count = 5): number[] {
  const step = niceStep(max - min, count);
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 1e6; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

export interface ChartDomain {
  xMin: string;
  xMax: string;
  yTicks: number[];
}

/** Date range and % axis for the selected series. The axis always includes 0 % (the first price). */
export function chartDomain(selected: PriceSeries[], today: string): ChartDomain | null {
  if (selected.length === 0) return null;
  let xMin = selected[0].points[0].date;
  let xMax = today;
  let yMin = 0;
  let yMax = 0;
  for (const s of selected) {
    if (s.points[0].date < xMin) xMin = s.points[0].date;
    const end = seriesEnd(s, today);
    if (end > xMax) xMax = end;
    for (const seg of seriesSegments(s, today)) {
      yMin = Math.min(yMin, seg.pct);
      yMax = Math.max(yMax, seg.pct);
    }
  }
  if (yMax === yMin) yMax = yMin + 10;
  return { xMin, xMax, yTicks: niceTicks(yMin, yMax, 5) };
}

/** Year boundaries (January 1) strictly inside the range, for the time axis. */
export function yearTicks(xMin: string, xMax: string): string[] {
  const first = Number(xMin.slice(0, 4)) + 1;
  const last = Number(xMax.slice(0, 4));
  const ticks: string[] = [];
  for (let y = first; y <= last; y++) ticks.push(`${y}-01-01`);
  return ticks;
}

/** Signed, rounded % for labels: "+21.9%", "−5%", "0%". */
export function formatPct(pct: number): string {
  const r = Math.round(pct * 10) / 10;
  if (r === 0) return '0%';
  const s = Number.isInteger(r) ? String(Math.abs(r)) : Math.abs(r).toFixed(1);
  return `${r > 0 ? '+' : '−'}${s}%`;
}
