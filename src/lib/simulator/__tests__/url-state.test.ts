import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from '../url-state.ts';
import { defaultsFromPricingRule } from '../common.ts';

describe('url state', () => {
  it('round-trips a scenario exactly', async () => {
    const state = { sim: 'ai', users: 2000, adoption: 0.3, profiles: [{ id: 'light', share: 0.5, actions: 10 }], cap: null, note: 'é ✓' };
    const encoded = await encodeState(state);
    expect(encoded.startsWith('v1.')).toBe(true);
    expect(encoded).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(await decodeState(encoded)).toEqual(state);
  });

  it('returns null for invalid or foreign strings', async () => {
    expect(await decodeState(null)).toBeNull();
    expect(await decodeState('garbage')).toBeNull();
    expect(await decodeState('v1.!!!')).toBeNull();
  });
});

describe('defaults from pricing_rules', () => {
  it('keeps value, source and date, and null values', () => {
    const d = defaultsFromPricingRule([
      { key: 'price', label: 'Price', value: 30, unit: 'USD', as_of: '2026-11-29', source: 'https://example.com' },
      { key: 'secret', label: 'Secret', value: null, unit: 'USD', as_of: null, source: null, note: 'Enter your price' },
    ]);
    expect(d.price).toMatchObject({ value: 30, source: 'https://example.com', as_of: '2026-11-29' });
    expect(d.secret).toMatchObject({ value: null, note: 'Enter your price' });
  });
});
