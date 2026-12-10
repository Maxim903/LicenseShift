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

// --- Price labels on the chart ---------------------------------------------------------

export interface LabelCandidate {
  key: string;
  text: string;
  /** Point position in pixels. */
  x: number;
  y: number;
}

export interface PlacedLabel {
  key: string;
  text: string;
  x: number;
  y: number;
  anchor: 'start' | 'end';
}

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/**
 * Places price labels next to their points without overlaps. Candidates are tried in the
 * given order (put the most useful first); each tries above then below the point, on the
 * right first, then on the left. A label that fits nowhere is dropped:
 * its price stays available in the tooltip and the table.
 * `charWidth` and `height` approximate the label size in pixels; `bounds` is the plot area.
 * `obstacles` are boxes labels must avoid (e.g. the points themselves).
 */
export function placeLabels(
  candidates: LabelCandidate[],
  bounds: Box,
  { charWidth = 6.6, height = 13, gap = 6, obstacles = [] as Box[] } = {},
): PlacedLabel[] {
  const taken: Box[] = [...obstacles];
  const placed: PlacedLabel[] = [];
  for (const c of candidates) {
    const w = c.text.length * charWidth;
    const sides: ('start' | 'end')[] = c.x + gap + w <= bounds.x1 ? ['start', 'end'] : ['end'];
    let done = false;
    for (const anchor of sides) {
      const x0 = anchor === 'start' ? c.x + gap : c.x - gap - w;
      for (const top of [c.y - gap - height, c.y + gap]) {
        // top edge of the box: above the point, then below it
        const box = { x0, y0: top, x1: x0 + w, y1: top + height };
        if (box.x0 < bounds.x0 || box.y0 < bounds.y0 || box.y1 > bounds.y1) continue;
        if (taken.some((t) => overlaps(t, box))) continue;
        taken.push(box);
        // y is the text baseline: bottom of the box, minus a little descent room.
        placed.push({ key: c.key, text: c.text, x: anchor === 'start' ? c.x + gap : c.x - gap, y: top + height - 2, anchor });
        done = true;
        break;
      }
      if (done) break;
    }
  }
  return placed;
}
