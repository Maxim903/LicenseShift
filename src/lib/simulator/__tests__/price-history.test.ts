import { describe, expect, it } from 'vitest';
import {
  chartDomain,
  dayNumber,
  formatPct,
  niceStep,
  niceTicks,
  pctChange,
  placeLabels,
  priceAt,
  seriesEnd,
  seriesSegments,
  yearTicks,
  type PriceSeries,
} from '../price-history.ts';

const SRC = 'https://example.com/source';
const e3: PriceSeries = {
  key: 'microsoft-365-e3/e3',
  label: 'E3',
  vendorName: 'Microsoft',
  offerName: 'Microsoft 365 E3',
  offerUrl: '/offers/microsoft-365-e3/',
  currency: 'USD',
  stillCurrent: true,
  points: [
    { date: '2021-08-19', amount: 32, source: SRC },
    { date: '2022-03-01', amount: 36, source: SRC },
    { date: '2026-07-01', amount: 39, source: SRC },
  ],
};
const retired: PriceSeries = {
  ...e3,
  key: 'adobe/all-apps',
  stillCurrent: false,
  points: [
    { date: '2023-09-13', amount: 54.99, source: SRC },
    { date: '2023-11-01', amount: 59.99, source: SRC },
  ],
};
const announced: PriceSeries = {
  ...e3,
  key: 'google/flash',
  points: [
    { date: '2026-11-29', amount: 0.75, source: SRC },
    { date: '2027-01-01', amount: 1.5, source: SRC },
  ],
};
const TODAY = '2026-12-10';

describe('pctChange', () => {
  it('computes the change against the first price', () => {
    // 36 / 32 = 1.125 → +12.5 %; 39 / 32 = 1.21875 → +21.875 %
    expect(pctChange(32, 36)).toBeCloseTo(12.5, 10);
    expect(pctChange(32, 39)).toBeCloseTo(21.875, 10);
    // 1.5 / 0.75 = 2 → +100 %
    expect(pctChange(0.75, 1.5)).toBeCloseTo(100, 10);
    // 20 / 25 = 0.8 → −20 %
    expect(pctChange(25, 20)).toBeCloseTo(-20, 10);
  });
  it('has no meaning for a zero base', () => {
    expect(pctChange(0, 10)).toBeNull();
  });
});

describe('seriesEnd and seriesSegments', () => {
  it('extends a current price to today', () => {
    expect(seriesEnd(e3, TODAY)).toBe('2026-12-10');
    expect(seriesSegments(e3, TODAY)).toEqual([
      { from: '2021-08-19', to: '2022-03-01', amount: 32, pct: 0 },
      { from: '2022-03-01', to: '2026-07-01', amount: 36, pct: 12.5 },
      { from: '2026-07-01', to: '2026-12-10', amount: 39, pct: 21.875 },
    ]);
  });
  it('stops a price that is no longer current at its last point', () => {
    expect(seriesEnd(retired, TODAY)).toBe('2023-11-01');
    const last = seriesSegments(retired, TODAY).at(-1)!;
    expect(last.from).toBe('2023-11-01');
    expect(last.to).toBe('2023-11-01');
    // 59.99 / 54.99 − 1 = 0.090925… → +9.09 %
    expect(last.pct).toBeCloseTo(9.0925623, 6);
  });
  it('keeps an announced future price', () => {
    expect(seriesEnd(announced, TODAY)).toBe('2027-01-01');
  });
});

describe('priceAt', () => {
  it('returns the price in effect on a date', () => {
    expect(priceAt(e3, '2022-02-28', TODAY)?.amount).toBe(32);
    expect(priceAt(e3, '2022-03-01', TODAY)?.amount).toBe(36);
    expect(priceAt(e3, '2026-12-10', TODAY)?.amount).toBe(39);
  });
  it('returns null outside the documented range', () => {
    expect(priceAt(e3, '2021-08-18', TODAY)).toBeNull();
    expect(priceAt(e3, '2026-12-11', TODAY)).toBeNull();
    expect(priceAt(retired, '2024-01-01', TODAY)).toBeNull();
  });
});

describe('ticks', () => {
  it('picks nice steps', () => {
    // 21.875 / 5 = 4.375 → 5
    expect(niceStep(21.875, 5)).toBe(5);
    // 100 / 5 = 20 → 20
    expect(niceStep(100, 5)).toBe(20);
    // 12 / 5 = 2.4 → 2.5
    expect(niceStep(12, 5)).toBe(2.5);
    // 0.7 / 5 = 0.14 → 0.2
    expect(niceStep(0.7, 5)).toBeCloseTo(0.2, 10);
  });
  it('covers the range with nice ticks', () => {
    expect(niceTicks(0, 21.875)).toEqual([0, 5, 10, 15, 20, 25]);
    // range 30: step 30/5 = 6 → 10; from −10 to 20
    expect(niceTicks(-10, 20)).toEqual([-10, 0, 10, 20]);
  });
  it('lists year boundaries inside the range', () => {
    expect(yearTicks('2021-08-19', '2023-11-01')).toEqual(['2022-01-01', '2023-01-01']);
    expect(yearTicks('2026-11-29', '2026-12-10')).toEqual([]);
  });
});

describe('chartDomain', () => {
  it('spans every selected series and today, with 0 % on the axis', () => {
    const d = chartDomain([e3, announced], TODAY)!;
    expect(d.xMin).toBe('2021-08-19');
    expect(d.xMax).toBe('2027-01-01');
    // max change is +100 % (0.75 → 1.5): step 100 / 5 = 20
    expect(d.yTicks).toEqual([0, 20, 40, 60, 80, 100]);
  });
  it('is null without a selection', () => {
    expect(chartDomain([], TODAY)).toBeNull();
  });
});

describe('formatting', () => {
  it('formats signed percentages', () => {
    expect(formatPct(21.875)).toBe('+21.9%');
    expect(formatPct(12.5)).toBe('+12.5%');
    expect(formatPct(100)).toBe('+100%');
    expect(formatPct(-20)).toBe('−20%');
    expect(formatPct(0)).toBe('0%');
  });
  it('counts days in UTC', () => {
    expect(dayNumber('1970-01-02')).toBe(1);
    expect(dayNumber('2022-03-01') - dayNumber('2022-02-28')).toBe(1);
  });
});

describe('placeLabels', () => {
  const bounds = { x0: 0, y0: 0, x1: 200, y1: 100 };
  // charWidth 6, height 10, gap 5: "$36" is 18 px wide.
  const opts = { charWidth: 6, height: 10, gap: 5 };

  it('puts a label above and to the right of its point', () => {
    // box: x 55–73, y 50−5−10 = 35 to 45; baseline 45 − 2 = 43
    expect(placeLabels([{ key: 'a', text: '$36', x: 50, y: 50 }], bounds, opts)).toEqual([
      { key: 'a', text: '$36', x: 55, y: 43, anchor: 'start' },
    ]);
  });

  it('tries below, then the left side, and drops a label that fits nowhere', () => {
    const placed = placeLabels(
      [
        { key: 'a', text: '$36', x: 50, y: 50 }, // right above: x 55–73, y 35–45
        { key: 'b', text: '$39', x: 52, y: 50 }, // right above overlaps a → right below: y 55–65, baseline 63
        { key: 'c', text: '$40', x: 54, y: 50 }, // right taken → left above: x 54−5−18 = 31 to 49, baseline 43
        { key: 'd', text: '$41', x: 53, y: 50 }, // right taken, left above overlaps c → left below: x 30–48, baseline 63
        { key: 'e', text: '$42', x: 52, y: 50 }, // every position taken → dropped
      ],
      bounds,
      opts,
    );
    expect(placed.map((p) => [p.key, p.anchor, p.x, p.y])).toEqual([
      ['a', 'start', 55, 43],
      ['b', 'start', 57, 63],
      ['c', 'end', 49, 43],
      ['d', 'end', 48, 63],
    ]);
  });

  it('flips to the left near the right edge', () => {
    // right: 195 + 5 + 18 = 218 > 200 → anchor end at 190
    const [p] = placeLabels([{ key: 'a', text: '$36', x: 195, y: 50 }], bounds, opts);
    expect(p.anchor).toBe('end');
    expect(p.x).toBe(190);
  });

  it('uses the space below at the top edge', () => {
    // above would start at 2 − 5 − 10 = −13 < 0 → below: 7 to 17, baseline 15
    const [p] = placeLabels([{ key: 'a', text: '$36', x: 50, y: 2 }], bounds, opts);
    expect(p.y).toBe(15);
  });
});
